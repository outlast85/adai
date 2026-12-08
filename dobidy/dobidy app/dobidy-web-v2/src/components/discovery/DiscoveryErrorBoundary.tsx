'use client';

import React, { ErrorInfo, ReactNode } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';

/**
 * Props for the DiscoveryErrorBoundary component
 */
interface DiscoveryErrorBoundaryProps {
  /** Child components to render */
  children: ReactNode;
  /** Optional callback when an error is caught */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

/**
 * Discovery-specific fallback UI component
 */
interface DiscoveryErrorFallbackProps {
  error: Error;
  onReset: () => void;
}

function DiscoveryErrorFallback({ error, onReset }: DiscoveryErrorFallbackProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center h-full min-h-[400px] p-8 bg-white/5 rounded-lg border border-white/10"
    >
      <div className="flex items-center gap-3 mb-4">
        <svg
          className="h-10 w-10 text-amber-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <h2 className="text-xl font-semibold text-white">Discovery Chat Unavailable</h2>
      </div>
      <p className="text-gray-400 text-center mb-2 max-w-md">
        Something went wrong with the discovery chat interface.
      </p>
      <p className="text-gray-500 text-sm text-center mb-6 max-w-md">
        {error.message || 'An unexpected error occurred'}
      </p>
      <div className="flex gap-3">
        <button
          onClick={onReset}
          className="px-4 py-2 bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white rounded-md hover:from-pink-600 hover:to-fuchsia-600 transition-colors font-medium focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]"
        >
          Try again
        </button>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-white/10 text-gray-300 rounded-md hover:bg-white/20 transition-colors font-medium focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]"
        >
          Refresh page
        </button>
      </div>
    </div>
  );
}

/**
 * Error Boundary specifically for the Discovery chat components.
 *
 * Provides a discovery-specific fallback UI when errors occur in the chat interface.
 * Includes options to retry or refresh the page.
 *
 * Usage:
 * ```tsx
 * <DiscoveryErrorBoundary>
 *   <ChatInterface />
 * </DiscoveryErrorBoundary>
 * ```
 */
export function DiscoveryErrorBoundary({ children, onError }: DiscoveryErrorBoundaryProps) {
  return (
    <ErrorBoundary
      fallback={(error, reset) => <DiscoveryErrorFallback error={error} onReset={reset} />}
      onError={onError}
    >
      {children}
    </ErrorBoundary>
  );
}

export default DiscoveryErrorBoundary;
