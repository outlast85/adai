import * as Sentry from "@sentry/nextjs";

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * Redacts sensitive data from Sentry events before sending.
 * Removes prompts, image data, API keys, and other potentially sensitive information.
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
      // Redact creative briefs
      if ("creativeBrief" in dataObj) {
        dataObj.creativeBrief = "[REDACTED]";
      }
      // Redact scenario content
      if ("scenario" in dataObj) {
        dataObj.scenario = "[REDACTED]";
      }
    }
  }

  // Redact request headers that may contain sensitive info
  if (redactedEvent.request?.headers) {
    const headers = { ...redactedEvent.request.headers };
    if ("authorization" in headers) headers.authorization = "[REDACTED]";
    if ("cookie" in headers) headers.cookie = "[REDACTED]";
    if ("x-api-key" in headers) headers["x-api-key"] = "[REDACTED]";
    redactedEvent.request.headers = headers;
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
        if ("apiKey" in data) data.apiKey = "[REDACTED]";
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
    if ("creativeBrief" in extra) extra.creativeBrief = "[REDACTED]";
    if ("scenario" in extra) extra.scenario = "[REDACTED]";
    redactedEvent.extra = extra;
  }

  return redactedEvent;
}

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Server-side Sentry initialization
    Sentry.init({
      dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      tracesSampleRate: isDevelopment ? 1.0 : 0.1,
      debug: false,
      beforeSend(event) {
        return redactSensitiveData(event);
      },
    });
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    // Edge runtime Sentry initialization
    Sentry.init({
      dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      tracesSampleRate: isDevelopment ? 1.0 : 0.1,
      debug: false,
      beforeSend(event) {
        return redactSensitiveData(event);
      },
    });
  }
}

export const onRequestError = Sentry.captureRequestError;
