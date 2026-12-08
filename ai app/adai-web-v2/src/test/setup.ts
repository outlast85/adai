/**
 * Test Setup for Vitest
 *
 * Configures global mocks and test utilities.
 */

import { vi, afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import '@testing-library/dom';

// Mock EventSource for SSE testing
class MockEventSource {
  static instances: MockEventSource[] = [];

  url: string;
  readyState: number = 0;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onopen: ((event: Event) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
    // Simulate open after a tick
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.(new Event('open'));
    }, 0);
  }

  close(): void {
    this.readyState = 2;
  }

  // Helper to simulate messages in tests
  simulateMessage(data: object): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) }));
  }

  // Helper to simulate errors in tests
  simulateError(): void {
    this.onerror?.(new Event('error'));
  }

  static reset(): void {
    MockEventSource.instances = [];
  }
}

// Install global mocks
vi.stubGlobal('EventSource', MockEventSource);

// Mock fetch globally
vi.stubGlobal('fetch', vi.fn());

// Mock crypto.randomUUID
vi.stubGlobal('crypto', {
  randomUUID: () => 'test-uuid-' + Math.random().toString(36).substr(2, 9),
});

// Mock window.confirm
vi.stubGlobal('confirm', vi.fn(() => true));

// Cleanup after each test
afterEach(() => {
  vi.clearAllMocks();
  MockEventSource.reset();
});

// Export for use in tests
export { MockEventSource };
