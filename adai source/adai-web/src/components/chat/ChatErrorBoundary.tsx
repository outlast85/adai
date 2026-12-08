'use client';

import React, { ErrorInfo, ReactNode } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';

/**
 * Props for the ChatErrorBoundary component
 */
interface ChatErrorBoundaryProps {
  /** Child components to render */
  children: ReactNode;
  /** Optional callback when an error is caught */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

/**
 * Chat-specific fallback UI component
 */
interface ChatErrorFallbackProps {
  error: Error;
  onReset: () => void;
}

function ChatErrorFallback({ error, onReset }: ChatErrorFallbackProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[400px] p-8 bg-gray-50 rounded-lg">
      <div className="flex items-center gap-3 mb-4">
        <svg
          className="h-10 w-10 text-amber-500"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <h2 className="text-xl font-semibold text-gray-800">Chat Unavailable</h2>
      </div>
      <p className="text-gray-600 text-center mb-2 max-w-md">
        Something went wrong with the chat interface.
      </p>
      <p className="text-gray-500 text-sm text-center mb-6 max-w-md">
        {error.message || 'An unexpected error occurred'}
      </p>
      <div className="flex gap-3">
        <button
          onClick={onReset}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium"
        >
          Try again
        </button>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors font-medium"
        >
          Refresh page
        </button>
      </div>
    </div>
  );
}

/**
 * Error Boundary specifically for the Chat components.
 *
 * Provides a chat-specific fallback UI when errors occur in the chat interface.
 * Includes options to retry or refresh the page.
 *
 * Usage:
 * ```tsx
 * <ChatErrorBoundary>
 *   <ChatContainer />
 * </ChatErrorBoundary>
 * ```
 */
export function ChatErrorBoundary({ children, onError }: ChatErrorBoundaryProps) {
  return (
    <ErrorBoundary
      fallback={(error, reset) => <ChatErrorFallback error={error} onReset={reset} />}
      onError={onError}
    >
      {children}
    </ErrorBoundary>
  );
}

export default ChatErrorBoundary;
