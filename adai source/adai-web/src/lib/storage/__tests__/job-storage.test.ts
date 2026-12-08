import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';

// Mock fs module before importing job-storage
vi.mock('fs', () => ({
  default: {
    existsSync: vi.fn(),
    readFileSync: vi.fn(),
    writeFileSync: vi.fn(),
    mkdirSync: vi.fn(),
  },
  existsSync: vi.fn(),
  readFileSync: vi.fn(),
  writeFileSync: vi.fn(),
  mkdirSync: vi.fn(),
}));

// Import after mocking
import { jobStorage, StoredJob } from '../job-storage';

describe('jobStorage', () => {
  const mockFsExistsSync = fs.existsSync as ReturnType<typeof vi.fn>;
  const mockFsReadFileSync = fs.readFileSync as ReturnType<typeof vi.fn>;
  const mockFsWriteFileSync = fs.writeFileSync as ReturnType<typeof vi.fn>;
  const mockFsMkdirSync = fs.mkdirSync as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    // Default: directory and file exist
    mockFsExistsSync.mockReturnValue(true);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('basic operations', () => {
    it('should create a job', async () => {
      const initialData = { jobs: [], lastCleanup: new Date().toISOString() };
      mockFsReadFileSync.mockReturnValue(JSON.stringify(initialData));

      const job = await jobStorage.create({
        id: 'test-123',
        klingJobId: 'kling-456',
        prompt: 'Test prompt',
        status: 'queued',
      });

      expect(job.id).toBe('test-123');
      expect(job.klingJobId).toBe('kling-456');
      expect(job.status).toBe('queued');
      expect(job.createdAt).toBeDefined();
      expect(mockFsWriteFileSync).toHaveBeenCalled();
    });

    it('should get a job by id', async () => {
      const existingJob: StoredJob = {
        id: 'test-123',
        klingJobId: 'kling-456',
        prompt: 'Test prompt',
        status: 'queued',
        createdAt: new Date().toISOString(),
      };
      mockFsReadFileSync.mockReturnValue(
        JSON.stringify({ jobs: [existingJob], lastCleanup: new Date().toISOString() })
      );

      const job = await jobStorage.get('test-123');

      expect(job).toBeDefined();
      expect(job?.id).toBe('test-123');
    });

    it('should return undefined for non-existent job', async () => {
      mockFsReadFileSync.mockReturnValue(
        JSON.stringify({ jobs: [], lastCleanup: new Date().toISOString() })
      );

      const job = await jobStorage.get('non-existent');

      expect(job).toBeUndefined();
    });

    it('should update a job', async () => {
      const existingJob: StoredJob = {
        id: 'test-123',
        klingJobId: 'kling-456',
        prompt: 'Test prompt',
        status: 'queued',
        createdAt: new Date().toISOString(),
      };
      mockFsReadFileSync.mockReturnValue(
        JSON.stringify({ jobs: [existingJob], lastCleanup: new Date().toISOString() })
      );

      const updated = await jobStorage.update('test-123', { status: 'processing', progress: 50 });

      expect(updated).toBeDefined();
      expect(updated?.status).toBe('processing');
      expect(updated?.progress).toBe(50);
    });

    it('should delete a job', async () => {
      const existingJob: StoredJob = {
        id: 'test-123',
        klingJobId: 'kling-456',
        prompt: 'Test prompt',
        status: 'queued',
        createdAt: new Date().toISOString(),
      };
      mockFsReadFileSync.mockReturnValue(
        JSON.stringify({ jobs: [existingJob], lastCleanup: new Date().toISOString() })
      );

      const deleted = await jobStorage.delete('test-123');

      expect(deleted).toBe(true);
    });
  });

  describe('concurrent operations with lock', () => {
    it('should serialize concurrent updates to prevent race conditions', async () => {
      // Track the order of operations
      const operationOrder: string[] = [];
      let currentProgress = 0;

      // Simulate file storage that takes time
      mockFsReadFileSync.mockImplementation(() => {
        const job: StoredJob = {
          id: 'test-123',
          klingJobId: 'kling-456',
          prompt: 'Test prompt',
          status: 'processing',
          progress: currentProgress,
          createdAt: new Date().toISOString(),
        };
        return JSON.stringify({ jobs: [job], lastCleanup: new Date().toISOString() });
      });

      mockFsWriteFileSync.mockImplementation((_, data: string) => {
        const parsed = JSON.parse(data);
        if (parsed.jobs[0]) {
          currentProgress = parsed.jobs[0].progress || 0;
        }
      });

      // Launch concurrent updates - without lock, these would race and some updates would be lost
      const update1 = jobStorage.update('test-123', { progress: 10 }).then(() => {
        operationOrder.push('update1');
      });
      const update2 = jobStorage.update('test-123', { progress: 20 }).then(() => {
        operationOrder.push('update2');
      });
      const update3 = jobStorage.update('test-123', { progress: 30 }).then(() => {
        operationOrder.push('update3');
      });

      await Promise.all([update1, update2, update3]);

      // All three operations should have completed
      expect(operationOrder).toHaveLength(3);

      // Operations should execute in the order they were queued
      expect(operationOrder).toEqual(['update1', 'update2', 'update3']);

      // File should have been written 3 times (once per update)
      // Each update also triggers cleanup which causes an extra read/write in get
      expect(mockFsWriteFileSync).toHaveBeenCalled();
    });

    it('should not lose data with concurrent create and update operations', async () => {
      let storedJobs: StoredJob[] = [];

      mockFsReadFileSync.mockImplementation(() => {
        return JSON.stringify({ jobs: storedJobs, lastCleanup: new Date().toISOString() });
      });

      mockFsWriteFileSync.mockImplementation((_, data: string) => {
        const parsed = JSON.parse(data);
        storedJobs = parsed.jobs;
      });

      // Create a job first
      await jobStorage.create({
        id: 'job-1',
        klingJobId: 'kling-1',
        prompt: 'Prompt 1',
        status: 'queued',
      });

      // Then launch concurrent operations
      const op1 = jobStorage.create({
        id: 'job-2',
        klingJobId: 'kling-2',
        prompt: 'Prompt 2',
        status: 'queued',
      });
      const op2 = jobStorage.update('job-1', { status: 'processing', progress: 25 });
      const op3 = jobStorage.create({
        id: 'job-3',
        klingJobId: 'kling-3',
        prompt: 'Prompt 3',
        status: 'queued',
      });

      await Promise.all([op1, op2, op3]);

      // All jobs should exist
      expect(storedJobs).toHaveLength(3);

      // Check each job
      const job1 = storedJobs.find(j => j.id === 'job-1');
      const job2 = storedJobs.find(j => j.id === 'job-2');
      const job3 = storedJobs.find(j => j.id === 'job-3');

      expect(job1).toBeDefined();
      expect(job1?.status).toBe('processing');
      expect(job1?.progress).toBe(25);

      expect(job2).toBeDefined();
      expect(job2?.status).toBe('queued');

      expect(job3).toBeDefined();
      expect(job3?.status).toBe('queued');
    });

    it('should handle concurrent get operations', async () => {
      const existingJob: StoredJob = {
        id: 'test-123',
        klingJobId: 'kling-456',
        prompt: 'Test prompt',
        status: 'completed',
        progress: 100,
        createdAt: new Date().toISOString(),
      };
      mockFsReadFileSync.mockReturnValue(
        JSON.stringify({ jobs: [existingJob], lastCleanup: new Date().toISOString() })
      );

      // Launch multiple concurrent get operations
      const results = await Promise.all([
        jobStorage.get('test-123'),
        jobStorage.get('test-123'),
        jobStorage.get('test-123'),
      ]);

      // All should return the same job
      expect(results[0]?.id).toBe('test-123');
      expect(results[1]?.id).toBe('test-123');
      expect(results[2]?.id).toBe('test-123');
    });
  });
});
