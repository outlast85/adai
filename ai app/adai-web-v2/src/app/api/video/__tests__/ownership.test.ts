/**
 * Integration tests for video API ownership verification
 *
 * Tests that the status and stream endpoints properly enforce
 * session-based ownership to prevent IDOR vulnerabilities.
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as statusHandler } from '../status/[jobId]/route';
import { jobStorage } from '@/lib/storage/job-storage';
import { COOKIE_NAME } from '@/lib/session';

// Mock the job storage
vi.mock('@/lib/storage/job-storage', () => ({
  jobStorage: {
    get: vi.fn(),
    update: vi.fn(),
  },
}));

// Mock the Kling service to avoid real API calls
vi.mock('@/lib/video/kling-service', () => ({
  getKlingService: () => ({
    checkStatus: vi.fn().mockResolvedValue({
      status: 'processing',
      progress: 50,
    }),
    checkOmniVideoStatus: vi.fn().mockResolvedValue({
      status: 'processing',
      progress: 50,
    }),
  }),
}));

describe('Video API Ownership', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Status endpoint ownership', () => {
    it('returns job data when session matches (own job)', async () => {
      const sessionId = 'user-session-123';
      const jobId = 'job-123';

      // Mock job with matching session
      vi.mocked(jobStorage.get).mockResolvedValue({
        id: jobId,
        sessionId: sessionId,
        klingJobId: 'kling-123',
        prompt: 'test prompt',
        status: 'completed',
        progress: 100,
        result: {
          videoId: 'kling-123',
          playbackUrl: 'https://example.com/video.mp4',
          hlsUrl: 'https://example.com/video.m3u8',
          thumbnailUrl: '',
        },
        createdAt: new Date().toISOString(),
      });

      // Create request with matching session cookie
      const request = new NextRequest(`http://localhost/api/video/status/${jobId}`, {
        headers: {
          cookie: `${COOKIE_NAME}=${sessionId}`,
        },
      });

      const response = await statusHandler(request, {
        params: Promise.resolve({ jobId }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.status).toBe('completed');
      expect(data.result).toBeDefined();
    });

    it('returns 404 when session does not match (other user job)', async () => {
      const ownerSession = 'owner-session-123';
      const attackerSession = 'attacker-session-456';
      const jobId = 'job-123';

      // Mock job owned by different session
      vi.mocked(jobStorage.get).mockResolvedValue({
        id: jobId,
        sessionId: ownerSession,
        klingJobId: 'kling-123',
        prompt: 'test prompt',
        status: 'completed',
        progress: 100,
        createdAt: new Date().toISOString(),
      });

      // Create request with different session cookie (attacker)
      const request = new NextRequest(`http://localhost/api/video/status/${jobId}`, {
        headers: {
          cookie: `${COOKIE_NAME}=${attackerSession}`,
        },
      });

      const response = await statusHandler(request, {
        params: Promise.resolve({ jobId }),
      });

      // Should return 404 (not 403) to avoid information leakage
      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toBe('Job not found');
    });

    it('returns 404 when no session cookie present', async () => {
      const jobId = 'job-123';

      // Mock job with session
      vi.mocked(jobStorage.get).mockResolvedValue({
        id: jobId,
        sessionId: 'owner-session-123',
        klingJobId: 'kling-123',
        prompt: 'test prompt',
        status: 'processing',
        progress: 50,
        createdAt: new Date().toISOString(),
      });

      // Create request without session cookie
      const request = new NextRequest(`http://localhost/api/video/status/${jobId}`);

      const response = await statusHandler(request, {
        params: Promise.resolve({ jobId }),
      });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toBe('Job not found');
    });

    it('returns 404 for non-existent job', async () => {
      const jobId = 'non-existent-job';

      // Mock job not found
      vi.mocked(jobStorage.get).mockResolvedValue(undefined);

      const request = new NextRequest(`http://localhost/api/video/status/${jobId}`, {
        headers: {
          cookie: `${COOKIE_NAME}=any-session`,
        },
      });

      const response = await statusHandler(request, {
        params: Promise.resolve({ jobId }),
      });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toBe('Job not found');
    });

    it('allows access to legacy jobs without sessionId (backward compatibility)', async () => {
      const jobId = 'legacy-job-123';

      // Mock legacy job without sessionId
      vi.mocked(jobStorage.get).mockResolvedValue({
        id: jobId,
        sessionId: undefined, // Legacy job
        klingJobId: 'kling-123',
        prompt: 'test prompt',
        status: 'completed',
        progress: 100,
        result: {
          videoId: 'kling-123',
          playbackUrl: 'https://example.com/video.mp4',
          hlsUrl: 'https://example.com/video.m3u8',
          thumbnailUrl: '',
        },
        createdAt: new Date().toISOString(),
      });

      // Create request with any session
      const request = new NextRequest(`http://localhost/api/video/status/${jobId}`, {
        headers: {
          cookie: `${COOKIE_NAME}=any-session`,
        },
      });

      const response = await statusHandler(request, {
        params: Promise.resolve({ jobId }),
      });

      // Should allow access for backward compatibility
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.status).toBe('completed');
    });
  });

  describe('Rate limiting', () => {
    it('includes rate limit headers in response', async () => {
      const sessionId = 'user-session-123';
      const jobId = 'job-123';

      vi.mocked(jobStorage.get).mockResolvedValue({
        id: jobId,
        sessionId: sessionId,
        klingJobId: 'kling-123',
        prompt: 'test prompt',
        status: 'completed',
        progress: 100,
        createdAt: new Date().toISOString(),
      });

      const request = new NextRequest(`http://localhost/api/video/status/${jobId}`, {
        headers: {
          cookie: `${COOKIE_NAME}=${sessionId}`,
          'x-forwarded-for': '192.168.1.1',
        },
      });

      const response = await statusHandler(request, {
        params: Promise.resolve({ jobId }),
      });

      // Check rate limit headers are present
      expect(response.headers.get('X-RateLimit-Limit')).toBe('100');
      expect(response.headers.get('X-RateLimit-Remaining')).toBeDefined();
    });
  });

  describe('Session cookie handling', () => {
    it('reads session from adai_session cookie', async () => {
      const sessionId = 'specific-session-id';
      const jobId = 'job-123';

      vi.mocked(jobStorage.get).mockResolvedValue({
        id: jobId,
        sessionId: sessionId,
        klingJobId: 'kling-123',
        prompt: 'test prompt',
        status: 'completed',
        progress: 100,
        createdAt: new Date().toISOString(),
      });

      // Use the exact cookie name
      const request = new NextRequest(`http://localhost/api/video/status/${jobId}`, {
        headers: {
          cookie: `adai_session=${sessionId}`,
        },
      });

      const response = await statusHandler(request, {
        params: Promise.resolve({ jobId }),
      });

      // Should successfully authenticate
      expect(response.status).toBe(200);
    });

    it('ignores other cookies', async () => {
      const jobId = 'job-123';

      vi.mocked(jobStorage.get).mockResolvedValue({
        id: jobId,
        sessionId: 'owner-session',
        klingJobId: 'kling-123',
        prompt: 'test prompt',
        status: 'completed',
        progress: 100,
        createdAt: new Date().toISOString(),
      });

      // Use a different cookie name
      const request = new NextRequest(`http://localhost/api/video/status/${jobId}`, {
        headers: {
          cookie: 'other_cookie=some-value; another=value',
        },
      });

      const response = await statusHandler(request, {
        params: Promise.resolve({ jobId }),
      });

      // Should fail because no adai_session cookie
      expect(response.status).toBe(404);
    });
  });
});
