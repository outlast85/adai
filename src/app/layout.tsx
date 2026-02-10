import type { Metadata, Viewport } from 'next';
import './globals.css';
import { RootErrorBoundary } from '@/components/RootErrorBoundary';

export const metadata: Metadata = {
  title: 'ADAI - AI Video Advertising',
  description: 'Create professional AI-powered video ads in minutes',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        {/* Inline fallback styles for dark theme before CSS loads */}
        <style dangerouslySetInnerHTML={{ __html: `
          body { background: #0f0f1a; color: #fff; font-family: system-ui, -apple-system, sans-serif; margin: 0; }
        `}} />
        {/* DEBUG: Catch JS errors and display them visually (dev only) */}
        {process.env.NODE_ENV !== 'production' && (
        <script dangerouslySetInnerHTML={{ __html: `
          window.__errors = [];
          window.onerror = function(msg, url, line, col, err) {
            window.__errors.push(msg + ' at ' + url + ':' + line);
            var d = document.getElementById('__debug_errors');
            if (!d) { d = document.createElement('div'); d.id = '__debug_errors'; d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:red;color:white;padding:12px;font-size:14px;max-height:50vh;overflow:auto;'; document.body.appendChild(d); }
            d.innerHTML = '<b>JS ERROR:</b><br>' + window.__errors.join('<br>');
          };
          window.onunhandledrejection = function(e) {
            var msg = e.reason ? (e.reason.message || String(e.reason)) : 'Unknown rejection';
            window.__errors.push('Promise: ' + msg);
            var d = document.getElementById('__debug_errors');
            if (!d) { d = document.createElement('div'); d.id = '__debug_errors'; d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:red;color:white;padding:12px;font-size:14px;max-height:50vh;overflow:auto;'; document.body.appendChild(d); }
            d.innerHTML = '<b>JS ERROR:</b><br>' + window.__errors.join('<br>');
          };
        `}} />
        )}
      </head>
      <body className="bg-[#0f0f1a] text-white antialiased">
        <RootErrorBoundary>{children}</RootErrorBoundary>
      </body>
    </html>
  );
}
