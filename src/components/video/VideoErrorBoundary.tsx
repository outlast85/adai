'use client';

import React, { ErrorInfo, ReactNode } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';

/**
 * Props for the VideoErrorBoundary component
 */
interface VideoErrorBoundaryProps {
  /** Child components to render */
  children: ReactNode;
  /** Optional callback when an error is caught */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

/**
 * Video-specific fallback UI component
 */
interface VideoErrorFallbackProps {
  error: Error;
  onReset: () => void;
}

function VideoErrorFallback({ error, onReset }: VideoErrorFallbackProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center h-full min-h-[300px] p-8 bg-gray-900 rounded-lg"
    >
      <div className="flex items-center gap-3 mb-4">
        <svg
          className="h-10 w-10 text-red-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polygon points="23 7 16 12 23 17 23 7" />
          <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
          <line x1="4" y1="9" x2="8" y2="13" />
          <line x1="8" y1="9" x2="4" y2="13" />
        </svg>
        <h2 className="text-xl font-semibold text-white">Video Error</h2>
      </div>
      <p className="text-gray-300 text-center mb-2 max-w-md">
        The video player encountered an error.
      </p>
      <p className="text-gray-400 text-sm text-center mb-6 max-w-md">
        {error.message || 'Failed to load or play video'}
      </p>
      <div className="flex gap-3">
        <button
          onClick={onReset}
          className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors font-medium focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-gray-900"
        >
          Try again
        </button>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-gray-700 text-gray-200 rounded-md hover:bg-gray-600 transition-colors font-medium focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-gray-900"
        >
          Refresh page
        </button>
      </div>
    </div>
  );
}

/**
 * Error Boundary specifically for Video components.
 *
 * Provides a video-specific fallback UI when errors occur during video playback
 * or generation. Uses dark theme to match typical video player aesthetics.
 * Includes options to retry or refresh the page.
 *
 * Usage:
 * ```tsx
 * <VideoErrorBoundary>
 *   <VideoPlayer video={videoData} />
 * </VideoErrorBoundary>
 * ```
 */
export function VideoErrorBoundary({ children, onError }: VideoErrorBoundaryProps) {
  return (
    <ErrorBoundary
      fallback={(error, reset) => <VideoErrorFallback error={error} onReset={reset} />}
      onError={onError}
    >
      {children}
    </ErrorBoundary>
  );
}

export default VideoErrorBoundary;
