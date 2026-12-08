'use client';

import React, { ErrorInfo, ReactNode } from 'react';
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
    <div
      role="alert"
      className="flex flex-col items-center justify-center min-h-screen p-8 bg-[#0f0f1a]"
    >
      <div className="max-w-md w-full bg-white/5 backdrop-blur-sm rounded-lg shadow-lg border border-white/10 p-8">
        <div className="flex items-center gap-3 mb-6">
          <svg
            className="h-12 w-12 text-red-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <h1 className="text-2xl font-bold text-white">Something went wrong</h1>
        </div>
        <p className="text-gray-400 mb-4">
          We apologize for the inconvenience. An unexpected error has occurred.
        </p>
        <p className="text-sm text-gray-500 mb-6 bg-white/5 p-3 rounded font-mono overflow-auto border border-white/10">
          {error.message || 'Unknown error'}
        </p>
        <div className="flex gap-3">
          <button
            onClick={onReset}
            className="flex-1 px-4 py-2 bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white rounded-md hover:from-pink-600 hover:to-fuchsia-600 transition-colors font-medium focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]"
          >
            Try again
          </button>
          <button
            onClick={() => (window.location.href = '/')}
            className="flex-1 px-4 py-2 bg-white/10 text-gray-300 rounded-md hover:bg-white/20 transition-colors font-medium focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]"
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
