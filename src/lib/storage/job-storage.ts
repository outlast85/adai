/**
 * File-based persistent video job storage
 *
 * Stores video jobs in `.data/video-jobs.json` to survive server restarts.
 * Implements automatic 24-hour TTL cleanup on read operations.
 */

import fs from 'fs';
import path from 'path';
import type { VideoStatus, GeneratedVideo } from '@/lib/types';

export type GenerationType = 'text2video' | 'omni-video';

export interface StoredJob {
  id: string;
  sessionId?: string; // Session that owns this job (for IDOR prevention)
  klingJobId: string;
  prompt: string;
  status: VideoStatus;
  progress?: number;
  klingVideoUrl?: string;
  result?: GeneratedVideo;
  errorMessage?: string;
  generationType?: GenerationType; // Optional for backward compatibility with existing jobs
  createdAt: string; // ISO string for JSON serialization
}

// Internal type with Date for TTL calculations
interface StoredJobInternal extends Omit<StoredJob, 'createdAt'> {
  createdAt: Date;
}

interface StorageData {
  jobs: StoredJob[];
  lastCleanup: string; // ISO string
}

const DATA_DIR = '.data';
const STORAGE_FILE = 'video-jobs.json';
const JOB_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * In-memory lock to prevent concurrent file I/O race conditions.
 * Operations queue up and execute sequentially.
 */
let storageLock: Promise<void> = Promise.resolve();

/**
 * Acquire the storage lock and execute an operation.
 * Ensures only one storage operation runs at a time.
 */
async function withLock<T>(operation: () => T): Promise<T> {
  // Store reference to current lock
  const currentLock = storageLock;

  // Create a new promise that will resolve when our operation completes
  let releaseLock: () => void;
  storageLock = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });

  try {
    // Wait for previous operations to complete
    await currentLock;
    // Execute our operation
    return operation();
  } finally {
    // Release lock for next operation
    releaseLock!();
  }
}

/**
 * Get the full path to the storage file
 */
function getStoragePath(): string {
  return path.join(process.cwd(), DATA_DIR, STORAGE_FILE);
}

/**
 * Get the data directory path
 */
function getDataDir(): string {
  return path.join(process.cwd(), DATA_DIR);
}

/**
 * Ensure the data directory exists
 */
function ensureDataDir(): void {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

/**
 * Read storage data from file
 */
function readStorage(): StorageData {
  const storagePath = getStoragePath();

  if (!fs.existsSync(storagePath)) {
    return { jobs: [], lastCleanup: new Date().toISOString() };
  }

  try {
    const data = fs.readFileSync(storagePath, 'utf-8');
    return JSON.parse(data) as StorageData;
  } catch (error) {
    console.error('[job-storage] Error reading storage file:', error);
    return { jobs: [], lastCleanup: new Date().toISOString() };
  }
}

/**
 * Write storage data to file
 */
function writeStorage(data: StorageData): void {
  ensureDataDir();
  const storagePath = getStoragePath();

  try {
    fs.writeFileSync(storagePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('[job-storage] Error writing storage file:', error);
    throw new Error('Failed to write job storage');
  }
}

/**
 * Check if a job is expired (older than 24 hours)
 */
function isExpired(job: StoredJob): boolean {
  const createdAt = new Date(job.createdAt);
  return Date.now() - createdAt.getTime() > JOB_TTL_MS;
}

/**
 * Remove expired jobs from storage
 * Returns the cleaned data
 */
function cleanupExpiredJobs(data: StorageData): StorageData {
  const validJobs = data.jobs.filter((job) => !isExpired(job));
  return {
    jobs: validJobs,
    lastCleanup: new Date().toISOString(),
  };
}

/**
 * Convert internal Date to ISO string for storage
 */
function toStoredJob(job: StoredJobInternal): StoredJob {
  return {
    ...job,
    createdAt: job.createdAt.toISOString(),
  };
}

/**
 * Persistent job storage interface
 *
 * All methods are async and use an in-memory lock to prevent
 * concurrent file I/O race conditions.
 */
export const jobStorage = {
  /**
   * Get a job by ID
   * Runs cleanup on read operations
   */
  async get(id: string): Promise<StoredJob | undefined> {
    return withLock(() => {
      let data = readStorage();

      // Run cleanup on read operations
      data = cleanupExpiredJobs(data);
      writeStorage(data);

      const job = data.jobs.find((j) => j.id === id);
      if (!job) return undefined;

      // Double-check expiration (cleanup may not have caught it)
      if (isExpired(job)) {
        return undefined;
      }

      return job;
    });
  },

  /**
   * Set/save a new job
   * The job should have a createdAt field as a Date
   */
  async set(job: StoredJobInternal): Promise<StoredJob> {
    return withLock(() => {
      let data = readStorage();

      // Run cleanup before adding
      data = cleanupExpiredJobs(data);

      // Convert to stored format
      const storedJob = toStoredJob(job);

      // Check if job already exists and update it
      const existingIndex = data.jobs.findIndex((j) => j.id === job.id);
      if (existingIndex >= 0) {
        data.jobs[existingIndex] = storedJob;
      } else {
        data.jobs.push(storedJob);
      }

      writeStorage(data);
      return storedJob;
    });
  },

  /**
   * Update an existing job by ID with partial data
   */
  async update(id: string, updates: Partial<Omit<StoredJob, 'id' | 'createdAt'>>): Promise<StoredJob | undefined> {
    return withLock(() => {
      let data = readStorage();

      // Run cleanup on update
      data = cleanupExpiredJobs(data);

      const jobIndex = data.jobs.findIndex((j) => j.id === id);
      if (jobIndex < 0) return undefined;

      const existingJob = data.jobs[jobIndex];

      // Check if expired
      if (isExpired(existingJob)) {
        // Remove expired job
        data.jobs.splice(jobIndex, 1);
        writeStorage(data);
        return undefined;
      }

      // Merge updates
      const updatedJob: StoredJob = {
        ...existingJob,
        ...updates,
      };

      data.jobs[jobIndex] = updatedJob;
      writeStorage(data);

      return updatedJob;
    });
  },

  /**
   * Delete a job by ID
   */
  async delete(id: string): Promise<boolean> {
    return withLock(() => {
      const data = readStorage();

      const jobIndex = data.jobs.findIndex((j) => j.id === id);
      if (jobIndex < 0) return false;

      data.jobs.splice(jobIndex, 1);
      writeStorage(data);

      return true;
    });
  },

  /**
   * List all non-expired jobs
   * Runs cleanup before listing
   */
  async list(): Promise<StoredJob[]> {
    return withLock(() => {
      let data = readStorage();

      // Run cleanup on list operations
      data = cleanupExpiredJobs(data);
      writeStorage(data);

      return data.jobs;
    });
  },

  /**
   * Create a new job with automatic createdAt timestamp
   * Convenience method that wraps set()
   */
  async create(jobData: Omit<StoredJob, 'createdAt'>): Promise<StoredJob> {
    const job: StoredJobInternal = {
      ...jobData,
      createdAt: new Date(),
    };
    return this.set(job);
  },
};

// Type export for consumers
export type { StoredJobInternal };
