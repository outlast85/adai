'use client';

import type { VideoStatus } from '@/lib/types';

interface GenerationProgressProps {
  status: VideoStatus;
  progress: number;
  error?: string | null;
  onCancel?: () => void;
}

const statusLabels: Record<VideoStatus, string> = {
  idle: 'Ready',
  queued: 'Queued',
  processing: 'Generating video',
  uploading: 'Uploading to cloud',
  completed: 'Complete',
  failed: 'Failed',
};

export function GenerationProgress({ status, progress, error, onCancel }: GenerationProgressProps) {
  const isActive = ['queued', 'processing', 'uploading'].includes(status);

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {isActive && (
            <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          )}
          {status === 'completed' && (
            <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          )}
          {status === 'failed' && (
            <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
          )}
          <span className="font-medium text-gray-900">{statusLabels[status]}</span>
        </div>

        {isActive && onCancel && (
          <button
            onClick={onCancel}
            className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Progress bar */}
      {isActive && (
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-300"
            style={{ width: `${Math.max(progress, 5)}%` }}
          />
        </div>
      )}

      {/* Progress text */}
      {isActive && (
        <p className="text-sm text-gray-500 mt-2">
          {status === 'queued' && 'Your video is in the queue...'}
          {status === 'processing' && `Generating your video (${progress || 0}%)...`}
          {status === 'uploading' && 'Uploading to streaming server...'}
        </p>
      )}

      {/* Error message */}
      {status === 'failed' && error && (
        <p className="text-sm text-red-600 mt-2">{error}</p>
      )}
    </div>
  );
}
