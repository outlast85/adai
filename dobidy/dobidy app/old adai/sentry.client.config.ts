// This file configures the initialization of Sentry on the client.
// The config you add here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * Redacts sensitive data from Sentry events before sending.
 * Removes prompts, image data, and other potentially sensitive information.
 */
function redactSensitiveData(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  // Deep clone the event to avoid mutating the original
  const redactedEvent = JSON.parse(JSON.stringify(event)) as Sentry.ErrorEvent;

  // Redact request data if present
  if (redactedEvent.request?.data) {
    const data = redactedEvent.request.data;
    if (typeof data === "object" && data !== null) {
      const dataObj = data as Record<string, unknown>;
      // Redact prompt fields
      if ("prompt" in dataObj) {
        dataObj.prompt = "[REDACTED]";
      }
      if ("message" in dataObj) {
        dataObj.message = "[REDACTED]";
      }
      if ("messages" in dataObj && Array.isArray(dataObj.messages)) {
        dataObj.messages = dataObj.messages.map(
          (msg: Record<string, unknown>) => ({
            ...msg,
            content: "[REDACTED]",
          })
        );
      }
      // Redact image data (base64 strings are large)
      if ("images" in dataObj && Array.isArray(dataObj.images)) {
        dataObj.images = dataObj.images.map(
          (img: Record<string, unknown>) => ({
            ...img,
            base64: "[REDACTED]",
            data: "[REDACTED]",
          })
        );
      }
    }
  }

  // Redact sensitive data from breadcrumbs
  if (redactedEvent.breadcrumbs) {
    redactedEvent.breadcrumbs = redactedEvent.breadcrumbs.map((breadcrumb) => {
      if (breadcrumb.data) {
        const data = { ...breadcrumb.data };
        // Redact any prompt-related fields
        if ("prompt" in data) data.prompt = "[REDACTED]";
        if ("message" in data) data.message = "[REDACTED]";
        if ("content" in data) data.content = "[REDACTED]";
        if ("base64" in data) data.base64 = "[REDACTED]";
        return { ...breadcrumb, data };
      }
      return breadcrumb;
    });
  }

  // Redact extra context
  if (redactedEvent.extra) {
    const extra = { ...redactedEvent.extra };
    if ("prompt" in extra) extra.prompt = "[REDACTED]";
    if ("message" in extra) extra.message = "[REDACTED]";
    if ("productionPrompt" in extra) extra.productionPrompt = "[REDACTED]";
    if ("imageData" in extra) extra.imageData = "[REDACTED]";
    redactedEvent.extra = extra;
  }

  return redactedEvent;
}

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Performance Monitoring
  // Capture 100% of transactions in development, 10% in production
  tracesSampleRate: isDevelopment ? 1.0 : 0.1,

  // Session Replay
  // Capture 10% of all sessions for general monitoring
  replaysSessionSampleRate: 0.1,

  // Capture 100% of sessions where an error occurs
  replaysOnErrorSampleRate: 1.0,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,

  // Filter and redact sensitive data before sending to Sentry
  beforeSend(event) {
    return redactSensitiveData(event);
  },

  // Add replay integration for session replay functionality
  integrations: [
    Sentry.replayIntegration({
      // Mask all text content for privacy
      maskAllText: true,
      // Block all media for privacy
      blockAllMedia: true,
    }),
  ],
});
