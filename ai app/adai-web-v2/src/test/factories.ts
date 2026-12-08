/**
 * Test Data Factories
 *
 * Factory functions for creating test data with sensible defaults.
 * Use overrides to customize specific fields as needed.
 */

import type { Message, DiscoveryData, CreativeBrief, Scenario, ImageUpload, ImageRole, ImageType, Beat, BeatsResponse } from '@/lib/types';

/**
 * Create a test message
 */
export function createMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 'msg-' + Math.random().toString(36).substring(7),
    role: 'user',
    content: 'Test message',
    timestamp: new Date(),
    ...overrides,
  };
}

/**
 * Create a test discovery data object
 */
export function createDiscoveryData(overrides: Partial<DiscoveryData> = {}): DiscoveryData {
  return {
    brandName: 'Test Brand',
    industry: 'Technology',
    product: 'Test Product',
    ...overrides,
  };
}

/**
 * Create a test creative brief
 */
export function createCreativeBrief(overrides: Partial<CreativeBrief> = {}): CreativeBrief {
  return {
    marketingGoal: 'Increase brand awareness',
    brandName: 'Test Brand',
    product: 'Test Product',
    industry: 'Technology',
    targetAudience: 'Young professionals aged 25-35',
    platform: 'TikTok',
    tone: 'Professional yet approachable',
    additionalNotes: '',
    ...overrides,
  };
}

/**
 * Create a test scenario (single-scene format)
 */
export function createScenario(overrides: Partial<Scenario> = {}): Scenario {
  return {
    id: 'scenario-' + Math.random().toString(36).substring(7),
    title: 'The Morning Ritual',
    conceptOverview: 'A day-in-the-life showing how the product fits naturally into morning routines',
    hook: 'What if your mornings could be effortlessly perfect?',
    sceneDescription: 'Camera slowly pushes in on a steaming cup of coffee as morning light streams through a window. Hands wrap around the cup, lifting it gently. The warm glow illuminates a peaceful face taking the first sip. Hold on the satisfied expression as brand logo fades in bottom corner.',
    onScreenText: 'YOUR PERFECT MORNING | STARTS HERE',
    spokenLine: 'Every morning deserves to start perfectly. One sip of pure bliss that changes everything. This is your moment. Your ritual. Your best self, waking up.',
    cta: 'Try it free',
    platformNotes: 'Vertical format 9:16, soft ambient sound, warm color grading',
    ...overrides,
  };
}

/**
 * Create test scenarios array
 */
export function createScenarios(count: number = 3): Scenario[] {
  return Array.from({ length: count }, (_, i) => createScenario({
    id: `scenario-${i + 1}`,
    title: `Scenario ${i + 1}`,
  }));
}

// Minimal valid PNG image (1x1 transparent pixel) as base64
const VALID_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/**
 * Create a test image upload
 */
export function createImageUpload(overrides: Partial<ImageUpload> = {}): ImageUpload {
  return {
    base64: VALID_PNG_BASE64,
    mimeType: 'image/png',
    fileName: 'test-image.png',
    fileSize: 1000,
    role: 'reference' as ImageRole,
    imageType: 'product' as ImageType,
    description: 'Test image description',
    ...overrides,
  };
}

/**
 * Create test image uploads array with different roles
 */
export function createImageUploads(
  roles: ImageRole[] = ['first_frame']
): ImageUpload[] {
  const types: ImageType[] = ['product', 'logo'];
  return roles.map((role, i) => createImageUpload({
    fileName: `image-${i + 1}.png`,
    role,
    imageType: types[i % types.length],
    description: `${role} image ${i + 1}`,
  }));
}

/**
 * Create image context for scenario/production services
 * Note: With single image limit, count should be 0 or 1
 */
export function createImageContext(
  count: number = 1,
  roles: ImageRole[] = ['first_frame']
) {
  const types: ImageType[] = ['product', 'logo'];
  return {
    count,
    roles,
    images: roles.slice(0, count).map((role, i) => ({
      role,
      imageType: types[i % types.length],
      description: `Image ${i + 1} description`,
    })),
  };
}

/**
 * Create a test production prompt result
 */
export function createProductionPromptResult(overrides: Partial<{
  prompt: string;
  negativePrompt?: string;
}> = {}) {
  return {
    prompt: 'PRODUCTION PROMPT:\nA cinematic shot of coffee being poured into a pristine white cup, warm morning light streaming through a window, soft focus background with modern kitchen elements, steam rising gently.',
    negativePrompt: 'Avoid blurry footage, text overlays, logos, harsh lighting, cluttered backgrounds.',
    ...overrides,
  };
}

/**
 * Create multiple test messages for a conversation
 */
export function createConversation(messageCount: number = 3): Message[] {
  const messages: Message[] = [];
  for (let i = 0; i < messageCount; i++) {
    messages.push(createMessage({
      id: `msg-${i + 1}`,
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: i % 2 === 0 ? `User message ${i + 1}` : `Assistant response ${i + 1}`,
      timestamp: new Date(Date.now() + i * 1000),
    }));
  }
  return messages;
}

/**
 * Create a test beat
 */
export function createBeat(overrides: Partial<Beat> = {}): Beat {
  return {
    beatNumber: 1,
    timestamp: '0-2s',
    visualDescription: 'Pattern interrupt moment - unexpected visual that stops the scroll',
    imagePrompt: 'Extreme close-up of steaming artisan coffee being poured into a pristine white ceramic cup. Rich brown liquid cascades in slow motion. Professional food photography, cinematic lighting, warm color grading. 16:9 aspect ratio.',
    cameraAngle: 'extreme close-up',
    mood: 'Warm',
    keyElements: ['coffee pour', 'steam', 'white cup', 'morning light'],
    ...overrides,
  };
}

/**
 * Create test beats array
 */
export function createBeats(count: number = 4): Beat[] {
  const timestamps = ['0-2s', '2-5s', '5-8s', '8-10s'];
  const moods = ['Energetic', 'Calm', 'Peaceful', 'Warm'];
  const cameraAngles = ['extreme close-up', 'close-up', 'medium shot', 'medium close-up'];

  return Array.from({ length: count }, (_, i) => createBeat({
    beatNumber: i + 1,
    timestamp: timestamps[i] || `${i * 2}-${(i + 1) * 2}s`,
    mood: moods[i] || 'Neutral',
    cameraAngle: cameraAngles[i] || 'medium shot',
    visualDescription: `Visual description for beat ${i + 1}`,
  }));
}

/**
 * Create a test beats response
 */
export function createBeatsResponse(overrides: Partial<BeatsResponse> = {}): BeatsResponse {
  return {
    scenarioId: 'scenario-' + Math.random().toString(36).substring(7),
    beats: createBeats(4),
    styleNotes: 'Maintain warm, golden color grading throughout. Natural lighting preferred. Lifestyle photography aesthetic.',
    ...overrides,
  };
}
