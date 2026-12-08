'use client';

import React, { ErrorInfo, ReactNode } from 'react';
import * as Sentry from '@sentry/nextjs';
import { ErrorBoundary } from '@/components/ErrorBoundary';

/**
 * Props for the RootErrorBoundary component
 */
interface RootErrorBoundaryProps {
  /** Child components to render */
  children: ReactNode;
}

/**
 * Root-level fallback UI component
 */
interface RootErrorFallbackProps {
  error: Error;
  onReset: () => void;
}

function RootErrorFallback({ error, onReset }: RootErrorFallbackProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 bg-gray-100">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
        <div className="flex items-center gap-3 mb-6">
          <svg
            className="h-12 w-12 text-red-500"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <h1 className="text-2xl font-bold text-gray-900">Something went wrong</h1>
        </div>
        <p className="text-gray-600 mb-4">
          We apologize for the inconvenience. An unexpected error has occurred.
        </p>
        <p className="text-sm text-gray-500 mb-6 bg-gray-50 p-3 rounded font-mono overflow-auto">
          {error.message || 'Unknown error'}
        </p>
        <div className="flex gap-3">
          <button
            onClick={onReset}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium"
          >
            Try again
          </button>
          <button
            onClick={() => window.location.href = '/'}
            className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors font-medium"
          >
            Go to Home
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Root-level Error Boundary for the entire application.
 *
 * This catches any uncaught errors in the React component tree and shows
 * a user-friendly error page with options to retry or go back home.
 *
 * Usage in layout.tsx:
 * ```tsx
 * import { RootErrorBoundary } from '@/components/RootErrorBoundary';
 *
 * export default function RootLayout({ children }) {
 *   return (
 *     <html>
 *       <body>
 *         <RootErrorBoundary>{children}</RootErrorBoundary>
 *       </body>
 *     </html>
 *   );
 * }
 * ```
 */
export function RootErrorBoundary({ children }: RootErrorBoundaryProps) {
  const handleError = (error: Error, errorInfo: ErrorInfo) => {
    // Log to console for development
    console.error('[RootErrorBoundary] Application error:', error);
    console.error('[RootErrorBoundary] Component stack:', errorInfo.componentStack);

    // Report to Sentry with context
    Sentry.captureException(error, {
      tags: {
        boundary: 'RootErrorBoundary',
      },
      contexts: {
        react: {
          componentStack: errorInfo.componentStack,
        },
      },
    });
  };

  return (
    <ErrorBoundary
      fallback={(error, reset) => <RootErrorFallback error={error} onReset={reset} />}
      onError={handleError}
    >
      {children}
    </ErrorBoundary>
  );
}

export default RootErrorBoundary;
