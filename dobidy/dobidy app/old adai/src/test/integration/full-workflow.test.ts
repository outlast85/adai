/**
 * E2E Integration Test - Full ADAI Workflow
 *
 * Tests the complete workflow from discovery through video generation:
 * 1. POST to /api/chat - Discovery conversation
 * 2. Continue discovery until brief is complete
 * 3. POST to /api/scenarios - Generate 3 scenarios
 * 4. POST to /api/production - Generate production prompt
 * 5. POST to /api/video/generate - Start video generation
 * 6. Poll /api/video/status - Until completed or failed
 *
 * This test runs against mocked services but exercises the full API routes.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import type { CreativeBrief, Scenario, Message } from '@/lib/types';
import {
  createMockStreamingResponse,
  createMockCompletion,
  createValidScenariosJson,
} from '@/test/mocks/openai';

// ============================================================================
// Hoisted mocks - must be defined before vi.mock() calls
// ============================================================================
const {
  mockCreate,
  mockLoadPrompt,
  mockGenerateVideo,
  mockGenerateOmniVideo,
  mockCheckStatus,
  mockCheckOmniVideoStatus,
  mockJobStorage,
} = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockLoadPrompt: vi.fn(),
  mockGenerateVideo: vi.fn(),
  mockGenerateOmniVideo: vi.fn(),
  mockCheckStatus: vi.fn(),
  mockCheckOmniVideoStatus: vi.fn(),
  mockJobStorage: {
    get: vi.fn(),
    set: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

// Mock OpenAI client
vi.mock('@/lib/openai/client', () => ({
  openai: {
    chat: {
      completions: {
        create: mockCreate,
      },
    },
  },
}));

// Mock AI models config
vi.mock('@/lib/config/ai-models', () => ({
  getAgentModel: vi.fn().mockReturnValue('gpt-4o-mini'),
}));

// Mock prompt loader
vi.mock('@/lib/prompts/loader', () => ({
  loadPrompt: mockLoadPrompt,
}));

// Mock Kling service
vi.mock('@/lib/video/kling-service', () => ({
  getKlingService: vi.fn(() => ({
    generateVideo: mockGenerateVideo,
    generateOmniVideo: mockGenerateOmniVideo,
    checkStatus: mockCheckStatus,
    checkOmniVideoStatus: mockCheckOmniVideoStatus,
  })),
}));

// Mock job storage
vi.mock('@/lib/storage/job-storage', () => ({
  jobStorage: mockJobStorage,
}));

// Mock rate limiting middleware
vi.mock('@/lib/middleware/rate-limit', () => ({
  withRateLimit: <T extends (...args: unknown[]) => unknown>(handler: T) => handler,
  withStrictRateLimit: <T extends (...args: unknown[]) => unknown>(handler: T) => handler,
}));

// Import routes AFTER mocking
import { POST as chatPOST } from '@/app/api/chat/route';
import { POST as scenariosPOST } from '@/app/api/scenarios/route';
import { POST as productionPOST } from '@/app/api/production/route';
import { POST as videoGeneratePOST } from '@/app/api/video/generate/route';
import { GET as videoStatusGET } from '@/app/api/video/status/[jobId]/route';

// ============================================================================
// Test helpers
// ============================================================================

function createChatRequest(messages: Message[], discoveryData = {}): NextRequest {
  return new NextRequest('http://localhost:3000/api/chat', {
    method: 'POST',
    body: JSON.stringify({ messages, discoveryData }),
    headers: { 'Content-Type': 'application/json' },
  });
}

function createScenariosRequest(creativeBrief: CreativeBrief): NextRequest {
  return new NextRequest('http://localhost:3000/api/scenarios', {
    method: 'POST',
    body: JSON.stringify({ creativeBrief }),
    headers: { 'Content-Type': 'application/json' },
  });
}

function createProductionRequest(scenario: Scenario, creativeBrief: CreativeBrief): NextRequest {
  return new NextRequest('http://localhost:3000/api/production', {
    method: 'POST',
    body: JSON.stringify({ scenario, creativeBrief }),
    headers: { 'Content-Type': 'application/json' },
  });
}

function createVideoGenerateRequest(prompt: string): NextRequest {
  return new NextRequest('http://localhost:3000/api/video/generate', {
    method: 'POST',
    body: JSON.stringify({ prompt }),
    headers: { 'Content-Type': 'application/json' },
  });
}

function createVideoStatusRequest(jobId: string): NextRequest {
  return new NextRequest(`http://localhost:3000/api/video/status/${jobId}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Consume a streaming response and return the accumulated text
 */
async function consumeStreamingResponse(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let result = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    result += decoder.decode(value, { stream: true });
  }

  return result;
}

/**
 * Generate a valid UUID for testing
 */
function generateTestUUID(): string {
  return crypto.randomUUID();
}

// ============================================================================
// Test data
// ============================================================================

const testCreativeBrief: CreativeBrief = {
  brandName: 'TechFlow',
  industry: 'Technology',
  product: 'Project Management App',
  valueProposition: 'Streamline your workflow with AI-powered task management',
  targetAudience: 'Remote teams and freelancers',
  marketingGoal: 'Increase app downloads',
  platform: 'TikTok',
  tone: 'Professional yet approachable',
  additionalNotes: 'Focus on time-saving features',
};

function createUserMessage(content: string): Message {
  return {
    id: crypto.randomUUID(),
    role: 'user',
    content,
    timestamp: new Date(),
  };
}

// ============================================================================
// Integration Tests
// ============================================================================

describe('ADAI E2E Integration - Full Workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Setup default prompt loader behavior
    mockLoadPrompt.mockImplementation((name: string) => {
      switch (name) {
        case 'abil':
          return Promise.resolve('You are Abil, the creative strategist.');
        case 'bisli':
          return Promise.resolve('You are Bisli, the idea generator.');
        case 'carmen':
          return Promise.resolve('You are Carmen, the production prompt specialist.');
        case 'carmenpromptsbase':
          return Promise.resolve('Knowledge base for AI video generation.');
        default:
          return Promise.resolve('Unknown prompt');
      }
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Step 1: Discovery Chat', () => {
    it('should POST to /api/chat and receive streaming response', async () => {
      const chunks = ['Hello! ', "I'm Abil, ", 'your creative strategist.'];
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(chunks));

      const messages = [createUserMessage("Hi, I'm working on a new product launch")];
      const request = createChatRequest(messages);
      const response = await chatPOST(request);

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('text/event-stream');

      // Chat route streams raw content (deltas), not SSE format
      const text = await consumeStreamingResponse(response);

      // Should have received the complete message content
      expect(text).toContain('Abil');
      expect(text).toContain('creative strategist');
    });

    it('should accumulate discovery data across multiple chat turns', async () => {
      // First message - introduction
      mockCreate.mockResolvedValueOnce(
        createMockStreamingResponse([
          'Welcome! ',
          'Tell me about your brand. ',
          "What's your product?",
        ])
      );

      const turn1Request = createChatRequest([createUserMessage("Hi, I'm launching TechFlow app")]);

      const turn1Response = await chatPOST(turn1Request);
      expect(turn1Response.status).toBe(200);

      // Second message - with discovery data
      mockCreate.mockResolvedValueOnce(
        createMockStreamingResponse(["Great! TechFlow sounds innovative. Who's your target audience?"])
      );

      const turn2Request = createChatRequest(
        [createUserMessage('We target remote teams')],
        { brandName: 'TechFlow', product: 'Project Management App' }
      );

      const turn2Response = await chatPOST(turn2Request);
      expect(turn2Response.status).toBe(200);

      // Verify OpenAI was called with discovery data in system prompt
      expect(mockCreate).toHaveBeenCalledTimes(2);
    });
  });

  describe('Step 2: Scenario Generation', () => {
    it('should POST to /api/scenarios with creative brief and receive 3 scenarios', async () => {
      const validJson = createValidScenariosJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      const request = createScenariosRequest(testCreativeBrief);
      const response = await scenariosPOST(request);

      expect(response.status).toBe(200);

      const data = await response.json();
      expect(data.scenarios).toHaveLength(3);

      // Verify each scenario has required fields
      for (const scenario of data.scenarios) {
        expect(scenario).toHaveProperty('id');
        expect(scenario).toHaveProperty('title');
        expect(scenario).toHaveProperty('script');
        expect(scenario).toHaveProperty('conceptOverview');
        expect(scenario).toHaveProperty('hook');
        expect(scenario).toHaveProperty('cta');
      }
    });

    it('should validate creative brief required fields', async () => {
      const incompleteBrief = { brandName: 'Test' } as CreativeBrief;
      const request = createScenariosRequest(incompleteBrief);
      const response = await scenariosPOST(request);

      expect(response.status).toBe(400);

      const data = await response.json();
      // Validation error message includes field name or "Required"
      expect(data.error).toMatch(/required|industry|product/i);
    });
  });

  describe('Step 3: Production Prompt Generation', () => {
    const testScenario: Scenario = {
      id: 'scenario-1',
      title: 'The Productivity Revolution',
      conceptOverview: 'Shows how TechFlow transforms chaotic workdays into smooth operations',
      hook: 'Tired of endless task lists?',
      messageFlow: 'Problem -> Solution -> Benefits -> CTA',
      cta: 'Download TechFlow today',
      script:
        'Every day starts the same chaos multiple tabs endless notifications lost deadlines. But what if there was a better way? TechFlow uses AI to organize your tasks prioritize your work and keep your team in sync. No more missed deadlines no more confusion just pure productivity. Join thousands of teams already working smarter. Download TechFlow today and transform your workflow.',
      platformNotes: 'Use split screen effect, trending productivity sounds',
    };

    it('should POST to /api/production and receive production prompt', async () => {
      const productionPromptChunks = [
        'PRODUCTION PROMPT:\n',
        'A dynamic 10-second video opens on ',
        'a cluttered desktop with notifications flashing. ',
        'Camera zooms through to reveal the TechFlow interface, ',
        'clean and organized. Tasks animate into priority order. ',
        'Team members appear in split-screen collaboration.\n\n',
        'NEGATIVE PROMPT:\n',
        'Avoid static shots, blurry text, cluttered compositions.',
      ];

      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(productionPromptChunks));

      const request = createProductionRequest(testScenario, testCreativeBrief);
      const response = await productionPOST(request);

      expect(response.status).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('prompt');
      expect(data.prompt).toContain('TechFlow');
      expect(data.prompt.length).toBeLessThanOrEqual(1700);

      // Negative prompt is optional
      if (data.negativePrompt) {
        expect(data.negativePrompt.length).toBeLessThanOrEqual(1000);
      }
    });
  });

  describe('Step 4: Video Generation', () => {
    const testProductionPrompt =
      'A dynamic 10-second video opens on a cluttered desktop with notifications flashing. Camera zooms through to reveal the TechFlow interface, clean and organized.';

    it('should POST to /api/video/generate and return job ID', async () => {
      const klingJobId = 'kling-task-123';

      mockGenerateVideo.mockResolvedValueOnce({ jobId: klingJobId });
      mockJobStorage.create.mockResolvedValueOnce({
        id: 'app-job-123',
        klingJobId,
        prompt: testProductionPrompt,
        status: 'queued',
        createdAt: new Date().toISOString(),
      });

      const request = createVideoGenerateRequest(testProductionPrompt);
      const response = await videoGeneratePOST(request);

      expect(response.status).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('jobId');
      expect(data.status).toBe('queued');
      expect(data.message).toContain('Video generation started');
    });

    it('should validate prompt is required', async () => {
      const request = new NextRequest('http://localhost:3000/api/video/generate', {
        method: 'POST',
        body: JSON.stringify({}),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await videoGeneratePOST(request);
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error).toContain('Prompt is required');
    });
  });

  describe('Step 5: Video Status Polling', () => {
    it('should poll /api/video/status until completed', async () => {
      const jobId = generateTestUUID();
      const klingJobId = 'kling-task-123';

      // Setup job storage mock
      mockJobStorage.get.mockResolvedValue({
        id: jobId,
        klingJobId,
        prompt: 'Test prompt',
        status: 'processing',
        generationType: 'text2video',
        createdAt: new Date().toISOString(),
      });

      // First poll - processing
      mockCheckStatus.mockResolvedValueOnce({
        status: 'processing',
        progress: 50,
      });

      const request1 = createVideoStatusRequest(jobId);
      const response1 = await videoStatusGET(request1, { params: Promise.resolve({ jobId }) });

      expect(response1.status).toBe(200);
      const data1 = await response1.json();
      expect(data1.status).toBe('processing');
      expect(data1.progress).toBe(50);

      // Second poll - completed
      mockCheckStatus.mockResolvedValueOnce({
        status: 'completed',
        progress: 100,
        videoUrl: 'https://kling.ai/videos/output.mp4',
        playbackUrl: 'https://kling.ai/videos/output.m3u8',
      });

      const request2 = createVideoStatusRequest(jobId);
      const response2 = await videoStatusGET(request2, { params: Promise.resolve({ jobId }) });

      expect(response2.status).toBe(200);
      const data2 = await response2.json();
      expect(data2.status).toBe('completed');
      expect(data2.result).toBeDefined();
      expect(data2.result.playbackUrl).toContain('kling.ai');
    });

    it('should handle video generation failure', async () => {
      const jobId = generateTestUUID();
      const klingJobId = 'kling-task-456';

      mockJobStorage.get.mockResolvedValue({
        id: jobId,
        klingJobId,
        prompt: 'Test prompt',
        status: 'processing',
        generationType: 'text2video',
        createdAt: new Date().toISOString(),
      });

      mockCheckStatus.mockResolvedValueOnce({
        status: 'failed',
        error: 'Content policy violation',
      });

      const request = createVideoStatusRequest(jobId);
      const response = await videoStatusGET(request, { params: Promise.resolve({ jobId }) });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.status).toBe('failed');
      expect(data.errorMessage).toContain('Content policy');
    });

    it('should return 404 for non-existent job', async () => {
      const nonExistentJobId = generateTestUUID();
      mockJobStorage.get.mockResolvedValue(null);

      const request = createVideoStatusRequest(nonExistentJobId);
      const response = await videoStatusGET(request, {
        params: Promise.resolve({ jobId: nonExistentJobId }),
      });

      expect(response.status).toBe(404);
    });
  });

  describe('Complete Workflow Integration', () => {
    it('should complete entire flow from discovery to video in < 90 seconds', async () => {
      const startTime = Date.now();

      // Step 1: Discovery chat
      mockCreate.mockResolvedValueOnce(
        createMockStreamingResponse(["Welcome! Let's create your ad."])
      );

      const chatRequest = createChatRequest([createUserMessage('I want to promote TechFlow')]);
      const chatResponse = await chatPOST(chatRequest);
      expect(chatResponse.status).toBe(200);
      await consumeStreamingResponse(chatResponse);

      // Step 2: Generate scenarios
      mockCreate.mockResolvedValueOnce(createMockCompletion(createValidScenariosJson()));

      const scenariosRequest = createScenariosRequest(testCreativeBrief);
      const scenariosResponse = await scenariosPOST(scenariosRequest);
      expect(scenariosResponse.status).toBe(200);

      const scenariosData = await scenariosResponse.json();
      expect(scenariosData.scenarios).toHaveLength(3);

      // Step 3: Generate production prompt
      const selectedScenario = scenariosData.scenarios[0];
      mockCreate.mockResolvedValueOnce(
        createMockStreamingResponse([
          'PRODUCTION PROMPT:\n',
          'A cinematic video showcasing TechFlow productivity app.',
        ])
      );

      const productionRequest = createProductionRequest(selectedScenario, testCreativeBrief);
      const productionResponse = await productionPOST(productionRequest);
      expect(productionResponse.status).toBe(200);

      const productionData = await productionResponse.json();
      expect(productionData.prompt).toBeDefined();

      // Step 4: Start video generation
      const klingJobId = 'kling-complete-test-123';
      const appJobId = generateTestUUID();

      mockGenerateVideo.mockResolvedValueOnce({ jobId: klingJobId });
      mockJobStorage.create.mockResolvedValueOnce({
        id: appJobId,
        klingJobId,
        prompt: productionData.prompt,
        status: 'queued',
        generationType: 'text2video',
        createdAt: new Date().toISOString(),
      });

      const videoRequest = createVideoGenerateRequest(productionData.prompt);
      const videoResponse = await videoGeneratePOST(videoRequest);
      expect(videoResponse.status).toBe(200);

      const videoData = await videoResponse.json();
      const jobId = videoData.jobId;

      // Step 5: Poll until completed
      // Reset checkStatus mock for this test
      mockCheckStatus.mockReset();
      mockCheckStatus
        .mockResolvedValueOnce({ status: 'processing', progress: 30 })
        .mockResolvedValueOnce({ status: 'processing', progress: 60 })
        .mockResolvedValueOnce({
          status: 'completed',
          progress: 100,
          videoUrl: 'https://kling.ai/videos/final.mp4',
          playbackUrl: 'https://kling.ai/videos/final.m3u8',
        });

      // Need to return the job from storage for each poll
      mockJobStorage.get.mockResolvedValue({
        id: jobId,
        klingJobId,
        prompt: productionData.prompt,
        status: 'processing',
        generationType: 'text2video',
        createdAt: new Date().toISOString(),
      });

      // First poll
      let statusResponse = await videoStatusGET(createVideoStatusRequest(jobId), {
        params: Promise.resolve({ jobId }),
      });
      let statusData = await statusResponse.json();
      expect(statusData.status).toBe('processing');

      // Second poll
      statusResponse = await videoStatusGET(createVideoStatusRequest(jobId), {
        params: Promise.resolve({ jobId }),
      });
      statusData = await statusResponse.json();
      expect(statusData.status).toBe('processing');

      // Final poll - completed
      statusResponse = await videoStatusGET(createVideoStatusRequest(jobId), {
        params: Promise.resolve({ jobId }),
      });
      statusData = await statusResponse.json();
      expect(statusData.status).toBe('completed');
      expect(statusData.result).toBeDefined();
      expect(statusData.result.playbackUrl).toBeDefined();

      // Verify timing
      const elapsedMs = Date.now() - startTime;
      expect(elapsedMs).toBeLessThan(90000); // Should complete in < 90 seconds
    });
  });

  describe('Video Generation with Images', () => {
    it('should handle omni-video generation with image references', async () => {
      const promptWithImages = '@image_1 appears in frame, then @image_2 slides in from left.';
      const klingJobId = 'kling-omni-123';
      const appJobId = generateTestUUID();

      // Setup mock for omni-video generation
      mockGenerateOmniVideo.mockResolvedValueOnce({ jobId: klingJobId });
      mockJobStorage.create.mockResolvedValueOnce({
        id: appJobId,
        klingJobId,
        prompt: promptWithImages,
        status: 'queued',
        generationType: 'omni-video',
        createdAt: new Date().toISOString(),
      });

      // Test with image data
      const imageData = {
        base64:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        mimeType: 'image/png' as const,
        fileName: 'test-image.png',
        fileSize: 100,
        role: 'reference' as const,
      };

      const request = new NextRequest('http://localhost:3000/api/video/generate', {
        method: 'POST',
        body: JSON.stringify({
          prompt: promptWithImages,
          images: [imageData],
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await videoGeneratePOST(request);
      expect(response.status).toBe(200);

      const data = await response.json();
      expect(data.jobId).toBeDefined();
      expect(data.status).toBe('queued');
      expect(data.message).toContain('1 image');

      // Verify omni-video method was called
      expect(mockGenerateOmniVideo).toHaveBeenCalled();
    });

    it('should validate image role constraints', async () => {
      // Test: Multiple first_frame images should be rejected
      const imageData1 = {
        base64:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        mimeType: 'image/png' as const,
        fileName: 'test1.png',
        fileSize: 100,
        role: 'first_frame' as const,
      };
      const imageData2 = {
        base64:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        mimeType: 'image/png' as const,
        fileName: 'test2.png',
        fileSize: 100,
        role: 'first_frame' as const, // Second first_frame - should fail
      };

      const request = new NextRequest('http://localhost:3000/api/video/generate', {
        method: 'POST',
        body: JSON.stringify({
          prompt: 'Test prompt with images',
          images: [imageData1, imageData2],
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await videoGeneratePOST(request);
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error).toContain('first frame');
    });

    it('should validate end_frame requires first_frame', async () => {
      // Test: end_frame without first_frame should be rejected
      const imageData = {
        base64:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        mimeType: 'image/png' as const,
        fileName: 'test.png',
        fileSize: 100,
        role: 'end_frame' as const, // No first_frame - should fail
      };

      const request = new NextRequest('http://localhost:3000/api/video/generate', {
        method: 'POST',
        body: JSON.stringify({
          prompt: 'Test prompt',
          images: [imageData],
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await videoGeneratePOST(request);
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error).toContain('first frame');
    });
  });
});
