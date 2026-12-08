import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import type { StoredJob } from '@/lib/storage/job-storage';

// Use vi.hoisted to create mocks that can be referenced in vi.mock
const { mockCheckStatus, mockCheckOmniVideoStatus, mockJobStorageGet, mockJobStorageUpdate, mockValidateJobId } = vi.hoisted(() => ({
  mockCheckStatus: vi.fn(),
  mockCheckOmniVideoStatus: vi.fn(),
  mockJobStorageGet: vi.fn(),
  mockJobStorageUpdate: vi.fn(),
  mockValidateJobId: vi.fn(),
}));

// Track mock state for dynamic behavior
let mockJob: StoredJob | undefined;
let mockKlingStatus: {
  status: string;
  progress?: number;
  videoUrl?: string;
  error?: string;
};

// Mock modules
vi.mock('@/lib/video/kling-service', () => ({
  getKlingService: vi.fn(() => ({
    checkStatus: mockCheckStatus,
    checkOmniVideoStatus: mockCheckOmniVideoStatus,
  })),
}));

vi.mock('@/lib/storage/job-storage', () => ({
  jobStorage: {
    get: mockJobStorageGet,
    update: mockJobStorageUpdate,
  },
}));

vi.mock('@/lib/utils/validation', () => ({
  validateJobId: mockValidateJobId,
}));

// Import after mocks
import { GET } from '../route';

// Helper to create params promise
function createParams(jobId: string): Promise<{ jobId: string }> {
  return Promise.resolve({ jobId });
}

// Helper to create NextRequest
function createRequest(jobId: string): NextRequest {
  return new NextRequest(`http://localhost:3000/api/video/status/${jobId}`, {
    method: 'GET',
  });
}

describe('GET /api/video/status/[jobId]', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Reset validateJobId mock to return valid by default
    mockValidateJobId.mockReturnValue({ valid: true });

    // Default mock job
    mockJob = {
      id: 'job-123',
      klingJobId: 'kling-456',
      prompt: 'Test prompt',
      status: 'processing',
      progress: 50,
      generationType: 'text2video',
      createdAt: new Date().toISOString(),
    };

    // Default mock Kling status
    mockKlingStatus = {
      status: 'processing',
      progress: 50,
    };

    // Setup default mock implementations
    mockJobStorageGet.mockImplementation(() => Promise.resolve(mockJob));
    mockJobStorageUpdate.mockResolvedValue({});
    mockCheckStatus.mockImplementation(() => Promise.resolve(mockKlingStatus));
    mockCheckOmniVideoStatus.mockImplementation(() => Promise.resolve(mockKlingStatus));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Input validation', () => {
    it('should return 400 for invalid job ID', async () => {
      mockValidateJobId.mockReturnValue({
        valid: false,
        error: 'Invalid job ID format',
      });

      const request = createRequest('invalid-id');
      const params = createParams('invalid-id');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid job ID format');
    });
  });

  describe('Job lookup', () => {
    it('should return 404 when job not found', async () => {
      mockJob = undefined;

      const request = createRequest('job-123');
      const params = createParams('job-123');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('Job not found');
    });

    it('should return cached result for completed jobs', async () => {
      mockJob = {
        ...mockJob!,
        status: 'completed',
        progress: 100,
        result: {
          videoId: 'video-123',
          playbackUrl: 'https://example.com/video.mp4',
          hlsUrl: 'https://example.com/video.m3u8',
          thumbnailUrl: '',
        },
      };

      const request = createRequest('job-123');
      const params = createParams('job-123');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('completed');
      expect(data.result).toBeDefined();
      expect(data.result.playbackUrl).toBe('https://example.com/video.mp4');

      // Should not call Kling service for completed jobs
      expect(mockCheckStatus).not.toHaveBeenCalled();
      expect(mockCheckOmniVideoStatus).not.toHaveBeenCalled();
    });

    it('should return cached result for failed jobs', async () => {
      mockJob = {
        ...mockJob!,
        status: 'failed',
        errorMessage: 'Generation failed',
      };

      const request = createRequest('job-123');
      const params = createParams('job-123');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('failed');
      expect(data.errorMessage).toBe('Generation failed');

      expect(mockCheckStatus).not.toHaveBeenCalled();
    });
  });

  describe('Mock mode', () => {
    it('should return instant completion for mock jobs', async () => {
      mockJob = {
        ...mockJob!,
        klingJobId: 'mock-job-123',
        status: 'processing',
        result: {
          videoId: 'mock-video',
          playbackUrl: 'https://example.com/mock.mp4',
          hlsUrl: 'https://example.com/mock.m3u8',
          thumbnailUrl: '',
        },
      };

      const request = createRequest('job-123');
      const params = createParams('job-123');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('completed');
      expect(data.progress).toBe(100);
      expect(data.klingReady).toBe(true);

      // Should not call Kling service for mock jobs
      expect(mockCheckStatus).not.toHaveBeenCalled();
    });
  });

  describe('Generation type routing', () => {
    it('should call checkStatus for text2video jobs', async () => {
      mockJob = {
        ...mockJob!,
        generationType: 'text2video',
      };

      mockKlingStatus = {
        status: 'processing',
        progress: 75,
      };

      const request = createRequest('job-123');
      const params = createParams('job-123');
      await GET(request, { params });

      expect(mockCheckStatus).toHaveBeenCalledWith('kling-456');
      expect(mockCheckOmniVideoStatus).not.toHaveBeenCalled();
    });

    it('should call checkOmniVideoStatus for omni-video jobs', async () => {
      mockJob = {
        ...mockJob!,
        generationType: 'omni-video',
      };

      mockKlingStatus = {
        status: 'processing',
        progress: 75,
      };

      const request = createRequest('job-123');
      const params = createParams('job-123');
      await GET(request, { params });

      expect(mockCheckOmniVideoStatus).toHaveBeenCalledWith('kling-456');
      expect(mockCheckStatus).not.toHaveBeenCalled();
    });

    it('should call checkStatus for jobs without generationType (backward compatibility)', async () => {
      mockJob = {
        id: 'job-123',
        klingJobId: 'kling-456',
        prompt: 'Test prompt',
        status: 'processing',
        createdAt: new Date().toISOString(),
        // No generationType field
      };

      mockKlingStatus = {
        status: 'processing',
        progress: 50,
      };

      const request = createRequest('job-123');
      const params = createParams('job-123');
      await GET(request, { params });

      expect(mockCheckStatus).toHaveBeenCalledWith('kling-456');
      expect(mockCheckOmniVideoStatus).not.toHaveBeenCalled();
    });
  });

  describe('Status update from Kling', () => {
    it('should update job when Kling returns completed', async () => {
      mockKlingStatus = {
        status: 'completed',
        videoUrl: 'https://kling.ai/video.mp4',
      };

      const request = createRequest('job-123');
      const params = createParams('job-123');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('completed');
      expect(data.progress).toBe(100);
      expect(data.result).toBeDefined();
      expect(data.result.playbackUrl).toBe('https://kling.ai/video.mp4');

      expect(mockJobStorageUpdate).toHaveBeenCalledWith(
        'job-123',
        expect.objectContaining({
          status: 'completed',
          progress: 100,
          result: expect.objectContaining({
            playbackUrl: 'https://kling.ai/video.mp4',
          }),
        })
      );
    });

    it('should update job progress while processing', async () => {
      mockKlingStatus = {
        status: 'processing',
        progress: 75,
      };

      const request = createRequest('job-123');
      const params = createParams('job-123');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('processing');
      expect(data.progress).toBe(75);

      expect(mockJobStorageUpdate).toHaveBeenCalledWith(
        'job-123',
        expect.objectContaining({
          status: 'processing',
          progress: 75,
        })
      );
    });

    it('should handle Kling error status', async () => {
      mockKlingStatus = {
        status: 'failed',
        error: 'Content policy violation',
      };

      const request = createRequest('job-123');
      const params = createParams('job-123');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('failed');
      expect(data.errorMessage).toBe('Content policy violation');

      expect(mockJobStorageUpdate).toHaveBeenCalledWith(
        'job-123',
        expect.objectContaining({
          status: 'failed',
          errorMessage: 'Content policy violation',
        })
      );
    });
  });

  describe('Error handling', () => {
    it('should return 500 on internal error', async () => {
      mockJobStorageGet.mockRejectedValueOnce(new Error('Database connection failed'));

      const request = createRequest('job-123');
      const params = createParams('job-123');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Database connection failed');
    });

    it('should handle Kling service errors gracefully', async () => {
      mockCheckStatus.mockRejectedValueOnce(new Error('Kling API timeout'));

      const request = createRequest('job-123');
      const params = createParams('job-123');
      const response = await GET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Kling API timeout');
    });
  });
});
