import '@testing-library/jest-dom';
import { vi, beforeEach } from 'vitest';

// Mock OpenAI module to avoid browser environment checks
// Use a class-based mock that can be instantiated with `new`
vi.mock('openai', () => {
  return {
    default: class MockOpenAI {
      chat = {
        completions: {
          create: vi.fn().mockResolvedValue({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    brandName: 'Test Brand',
                    industry: 'Test Industry',
                    product: 'Test Product',
                    valueProposition: 'Test Value',
                    targetAudience: 'Test Audience',
                    marketingGoal: 'Test Goal',
                    platform: 'TikTok',
                    tone: 'Professional',
                  }),
                },
              },
            ],
          }),
        },
      };
    },
  };
});

// Mock environment variables
vi.stubEnv('OPENAI_API_KEY', 'test-api-key');

// Mock browser APIs not provided by jsdom
Element.prototype.scrollIntoView = vi.fn();

// Mock matchMedia for responsive components
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Mock console methods to prevent noise in tests
vi.spyOn(console, 'warn').mockImplementation(() => {});
vi.spyOn(console, 'error').mockImplementation(() => {});

// Global test utilities
globalThis.createMockFetch = (response: unknown) => {
  return vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve(response),
    text: () => Promise.resolve(JSON.stringify(response)),
  });
};

// Reset mocks between tests
beforeEach(() => {
  vi.clearAllMocks();
});

// Declare global types for TypeScript
declare global {
  function createMockFetch(response: unknown): ReturnType<typeof vi.fn>;
}
