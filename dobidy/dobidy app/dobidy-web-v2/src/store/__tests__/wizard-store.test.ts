import { describe, it, expect, beforeEach } from 'vitest';
import { useWizardStore } from '../wizard-store';
import type { Message, CreativeBrief, Scenario, ImageUpload } from '@/lib/types';

// Helper to create test messages
function createMessage(
  role: 'user' | 'assistant',
  content: string
): Message {
  return {
    id: `test-${Math.random().toString(36).substr(2, 9)}`,
    role,
    content,
    timestamp: new Date(),
  };
}

// Helper to create a valid creative brief
function createBrief(overrides: Partial<CreativeBrief> = {}): CreativeBrief {
  return {
    marketingGoal: 'Brand Awareness',
    brandName: 'Test Brand',
    product: 'Test Product',
    industry: 'Technology',
    targetAudience: 'Everyone',
    platform: 'TikTok',
    tone: 'Fun',
    ...overrides,
  };
}

// Helper to create a valid scenario
function createScenario(overrides: Partial<Scenario> = {}): Scenario {
  return {
    id: `scenario-${Math.random().toString(36).substr(2, 9)}`,
    title: 'Test Scenario',
    conceptOverview: 'Test concept overview',
    hook: 'Test hook',
    messageFlow: 'Test message flow',
    cta: 'Test CTA',
    script: 'Test script with enough words to pass validation checks in production.',
    platformNotes: 'Test platform notes',
    ...overrides,
  };
}

describe('WizardStore', () => {
  beforeEach(() => {
    // Reset store to initial state before each test
    useWizardStore.getState().resetWizard();
  });

  describe('initial state', () => {
    it('starts at step 1', () => {
      const state = useWizardStore.getState();
      expect(state.currentStep).toBe(1);
    });

    it('has empty chat history', () => {
      const state = useWizardStore.getState();
      expect(state.chatHistory).toEqual([]);
    });

    it('has null creative brief', () => {
      const state = useWizardStore.getState();
      expect(state.creativeBrief).toBeNull();
    });

    it('has empty scenarios', () => {
      const state = useWizardStore.getState();
      expect(state.scenarios).toEqual([]);
    });

    it('has null selected scenario', () => {
      const state = useWizardStore.getState();
      expect(state.selectedScenario).toBeNull();
    });

    it('has null production prompt', () => {
      const state = useWizardStore.getState();
      expect(state.productionPrompt).toBeNull();
    });

    it('has idle video status', () => {
      const state = useWizardStore.getState();
      expect(state.videoStatus).toBe('idle');
    });

    it('has empty discovery data', () => {
      const state = useWizardStore.getState();
      expect(state.discoveryData).toEqual({});
    });
  });

  describe('step navigation', () => {
    it('canProceedToStep(1) is always true', () => {
      const state = useWizardStore.getState();
      expect(state.canProceedToStep(1)).toBe(true);
    });

    it('canProceedToStep(2) requires creativeBrief', () => {
      let state = useWizardStore.getState();
      expect(state.canProceedToStep(2)).toBe(false);

      state.setCreativeBrief(createBrief());
      state = useWizardStore.getState();
      expect(state.canProceedToStep(2)).toBe(true);
    });

    it('canProceedToStep(3) requires briefApproved', () => {
      const state = useWizardStore.getState();
      state.setCreativeBrief(createBrief());

      expect(useWizardStore.getState().canProceedToStep(3)).toBe(false);

      state.setBriefApproved(true);
      expect(useWizardStore.getState().canProceedToStep(3)).toBe(true);
    });

    it('canProceedToStep(4) allowed after brief approved (images optional)', () => {
      const state = useWizardStore.getState();
      state.setCreativeBrief(createBrief());
      state.setBriefApproved(true);

      expect(useWizardStore.getState().canProceedToStep(4)).toBe(true);
    });

    it('canProceedToStep(5) requires selectedScenario', () => {
      const state = useWizardStore.getState();
      state.setCreativeBrief(createBrief());
      state.setBriefApproved(true);

      expect(useWizardStore.getState().canProceedToStep(5)).toBe(false);

      state.setSelectedScenario(createScenario());
      expect(useWizardStore.getState().canProceedToStep(5)).toBe(true);
    });

    it('canProceedToStep(6) requires beatsResponse with selected images', () => {
      const state = useWizardStore.getState();
      state.setCreativeBrief(createBrief());
      state.setBriefApproved(true);
      state.setSelectedScenario(createScenario());

      expect(useWizardStore.getState().canProceedToStep(6)).toBe(false);

      // Set beatsResponse with beats that have selectedImage
      state.setBeatsResponse({
        scenarioId: 'test-scenario',
        beats: [
          {
            beatNumber: 1,
            timestamp: '0-3s',
            visualDescription: 'Test visual',
            imagePrompt: 'Test prompt',
            cameraAngle: 'medium',
            mood: 'upbeat',
            keyElements: ['element1'],
            selectedImage: 0,
          },
        ],
        styleNotes: 'Test notes',
      });
      expect(useWizardStore.getState().canProceedToStep(6)).toBe(true);
    });

    it('canProceedToStep returns false for invalid steps', () => {
      const state = useWizardStore.getState();
      expect(state.canProceedToStep(0)).toBe(false);
      expect(state.canProceedToStep(7)).toBe(false);
      expect(state.canProceedToStep(-1)).toBe(false);
    });

    it('setCurrentStep updates step', () => {
      const state = useWizardStore.getState();
      state.setCurrentStep(3);
      expect(useWizardStore.getState().currentStep).toBe(3);
    });
  });

  describe('chat management', () => {
    it('addMessage appends to history', () => {
      const state = useWizardStore.getState();
      const message1 = createMessage('user', 'Hello');
      const message2 = createMessage('assistant', 'Hi there');

      state.addMessage(message1);
      expect(useWizardStore.getState().chatHistory).toHaveLength(1);

      state.addMessage(message2);
      expect(useWizardStore.getState().chatHistory).toHaveLength(2);
      expect(useWizardStore.getState().chatHistory[0]).toEqual(message1);
      expect(useWizardStore.getState().chatHistory[1]).toEqual(message2);
    });

    it('clearChat resets history and related state', () => {
      const state = useWizardStore.getState();
      state.addMessage(createMessage('user', 'Test'));
      state.setCreativeBrief(createBrief());
      state.setBriefApproved(true);
      state.updateDiscoveryData({ brandName: 'Test' });

      state.clearChat();

      const newState = useWizardStore.getState();
      expect(newState.chatHistory).toEqual([]);
      expect(newState.creativeBrief).toBeNull();
      expect(newState.briefApproved).toBe(false);
      expect(newState.discoveryData).toEqual({});
    });

    it('setIsStreaming updates state', () => {
      const state = useWizardStore.getState();
      expect(state.isStreaming).toBe(false);

      state.setIsStreaming(true);
      expect(useWizardStore.getState().isStreaming).toBe(true);

      state.setIsStreaming(false);
      expect(useWizardStore.getState().isStreaming).toBe(false);
    });

    it('setStreamingContent updates content', () => {
      const state = useWizardStore.getState();
      expect(state.streamingContent).toBe('');

      state.setStreamingContent('Hello');
      expect(useWizardStore.getState().streamingContent).toBe('Hello');

      state.setStreamingContent('Hello World');
      expect(useWizardStore.getState().streamingContent).toBe('Hello World');
    });
  });

  describe('discovery data', () => {
    it('updateDiscoveryData merges with existing', () => {
      const state = useWizardStore.getState();

      state.updateDiscoveryData({ brandName: 'Acme' });
      expect(useWizardStore.getState().discoveryData).toEqual({ brandName: 'Acme' });

      state.updateDiscoveryData({ platform: 'TikTok' });
      expect(useWizardStore.getState().discoveryData).toEqual({
        brandName: 'Acme',
        platform: 'TikTok',
      });
    });

    it('preserves existing fields when updating', () => {
      const state = useWizardStore.getState();

      state.updateDiscoveryData({
        brandName: 'Acme',
        industry: 'Tech',
        platform: 'TikTok',
      });

      state.updateDiscoveryData({ tone: 'Fun' });

      const discovery = useWizardStore.getState().discoveryData;
      expect(discovery.brandName).toBe('Acme');
      expect(discovery.industry).toBe('Tech');
      expect(discovery.platform).toBe('TikTok');
      expect(discovery.tone).toBe('Fun');
    });
  });

  describe('brief management', () => {
    it('setCreativeBrief stores brief', () => {
      const state = useWizardStore.getState();
      const brief = createBrief();

      state.setCreativeBrief(brief);
      expect(useWizardStore.getState().creativeBrief).toEqual(brief);
    });

    it('setCreativeBrief can set to null', () => {
      const state = useWizardStore.getState();
      state.setCreativeBrief(createBrief());
      state.setCreativeBrief(null);
      expect(useWizardStore.getState().creativeBrief).toBeNull();
    });

    it('setBriefApproved updates state', () => {
      const state = useWizardStore.getState();
      expect(state.briefApproved).toBe(false);

      state.setBriefApproved(true);
      expect(useWizardStore.getState().briefApproved).toBe(true);

      state.setBriefApproved(false);
      expect(useWizardStore.getState().briefApproved).toBe(false);
    });
  });

  describe('image management', () => {
    it('setUploadedImages stores images', () => {
      const state = useWizardStore.getState();
      const images: ImageUpload[] = [
        {
          base64: 'abc123',
          mimeType: 'image/png',
          fileName: 'test.png',
          fileSize: 1000,
          role: 'reference',
          imageType: 'product',
        },
      ];

      state.setUploadedImages(images);
      expect(useWizardStore.getState().uploadedImages).toEqual(images);
    });

    it('clearImages resets to empty array', () => {
      const state = useWizardStore.getState();
      state.setUploadedImages([
        {
          base64: 'abc',
          mimeType: 'image/png',
          fileName: 'test.png',
          fileSize: 500,
          role: 'reference',
          imageType: 'product',
        },
      ]);

      state.clearImages();
      expect(useWizardStore.getState().uploadedImages).toEqual([]);
    });
  });

  describe('scenario management', () => {
    it('setScenarios stores array', () => {
      const state = useWizardStore.getState();
      const scenarios = [createScenario({ id: '1' }), createScenario({ id: '2' })];

      state.setScenarios(scenarios);
      expect(useWizardStore.getState().scenarios).toEqual(scenarios);
    });

    it('setSelectedScenario stores selection', () => {
      const state = useWizardStore.getState();
      const scenario = createScenario();

      state.setSelectedScenario(scenario);
      expect(useWizardStore.getState().selectedScenario).toEqual(scenario);
    });

    it('setSelectedScenario can set to null', () => {
      const state = useWizardStore.getState();
      state.setSelectedScenario(createScenario());
      state.setSelectedScenario(null);
      expect(useWizardStore.getState().selectedScenario).toBeNull();
    });

    it('clearScenarios resets scenarios and selection', () => {
      const state = useWizardStore.getState();
      state.setScenarios([createScenario()]);
      state.setSelectedScenario(createScenario());

      state.clearScenarios();

      const newState = useWizardStore.getState();
      expect(newState.scenarios).toEqual([]);
      expect(newState.selectedScenario).toBeNull();
    });

    it('setIsGeneratingScenarios updates state', () => {
      const state = useWizardStore.getState();
      expect(state.isGeneratingScenarios).toBe(false);

      state.setIsGeneratingScenarios(true);
      expect(useWizardStore.getState().isGeneratingScenarios).toBe(true);
    });
  });

  describe('production management', () => {
    it('setProductionPrompt stores prompt', () => {
      const state = useWizardStore.getState();
      const prompt = { prompt: 'Test prompt', negativePrompt: 'No blur' };

      state.setProductionPrompt(prompt);
      expect(useWizardStore.getState().productionPrompt).toEqual(prompt);
    });

    it('setProductionPrompt can set to null', () => {
      const state = useWizardStore.getState();
      state.setProductionPrompt({ prompt: 'Test', negativePrompt: '' });
      state.setProductionPrompt(null);
      expect(useWizardStore.getState().productionPrompt).toBeNull();
    });

    it('setIsGeneratingProduction updates state', () => {
      const state = useWizardStore.getState();
      expect(state.isGeneratingProduction).toBe(false);

      state.setIsGeneratingProduction(true);
      expect(useWizardStore.getState().isGeneratingProduction).toBe(true);
    });

    it('setProductionStreamingContent updates content', () => {
      const state = useWizardStore.getState();
      state.setProductionStreamingContent('Generating...');
      expect(useWizardStore.getState().productionStreamingContent).toBe('Generating...');
    });
  });

  describe('video state', () => {
    it('startVideoGeneration sets jobId and status', () => {
      const state = useWizardStore.getState();

      state.startVideoGeneration('job-123');

      const newState = useWizardStore.getState();
      expect(newState.videoJobId).toBe('job-123');
      expect(newState.videoStatus).toBe('queued');
      expect(newState.videoProgress).toBe(0);
      expect(newState.videoResult).toBeNull();
      expect(newState.videoError).toBeNull();
    });

    it('updateVideoStatus updates status and progress', () => {
      const state = useWizardStore.getState();
      state.startVideoGeneration('job-123');

      state.updateVideoStatus('processing', 50);

      const newState = useWizardStore.getState();
      expect(newState.videoStatus).toBe('processing');
      expect(newState.videoProgress).toBe(50);
    });

    it('setVideoResult stores result', () => {
      const state = useWizardStore.getState();
      const result = {
        videoId: 'vid-123',
        playbackUrl: 'https://example.com/video.mp4',
        hlsUrl: 'https://example.com/video.m3u8',
        thumbnailUrl: 'https://example.com/thumb.jpg',
      };

      state.setVideoResult(result);
      expect(useWizardStore.getState().videoResult).toEqual(result);
    });

    it('setVideoError stores error message', () => {
      const state = useWizardStore.getState();

      state.setVideoError('Generation failed');
      expect(useWizardStore.getState().videoError).toBe('Generation failed');
    });

    it('resetVideoState clears all video fields', () => {
      const state = useWizardStore.getState();
      state.startVideoGeneration('job-123');
      state.updateVideoStatus('processing', 50);
      state.setVideoResult({
        videoId: 'vid-123',
        playbackUrl: 'https://example.com/video.mp4',
        hlsUrl: 'https://example.com/video.m3u8',
        thumbnailUrl: '',
      });

      state.resetVideoState();

      const newState = useWizardStore.getState();
      expect(newState.videoJobId).toBeNull();
      expect(newState.videoStatus).toBe('idle');
      expect(newState.videoProgress).toBe(0);
      expect(newState.videoResult).toBeNull();
      expect(newState.videoError).toBeNull();
    });

    it('setVideoStatus updates status independently', () => {
      const state = useWizardStore.getState();
      state.setVideoStatus('failed');
      expect(useWizardStore.getState().videoStatus).toBe('failed');
    });

    it('setVideoProgress updates progress independently', () => {
      const state = useWizardStore.getState();
      state.setVideoProgress(75);
      expect(useWizardStore.getState().videoProgress).toBe(75);
    });
  });

  describe('error handling', () => {
    it('setError stores error', () => {
      const state = useWizardStore.getState();
      state.setError('Something went wrong');
      expect(useWizardStore.getState().error).toBe('Something went wrong');
    });

    it('setError can clear error', () => {
      const state = useWizardStore.getState();
      state.setError('Error');
      state.setError(null);
      expect(useWizardStore.getState().error).toBeNull();
    });
  });

  describe('reset', () => {
    it('resetWizard clears all state', () => {
      const state = useWizardStore.getState();

      // Set up a bunch of state
      state.setCurrentStep(5);
      state.addMessage(createMessage('user', 'Test'));
      state.setCreativeBrief(createBrief());
      state.setBriefApproved(true);
      state.setScenarios([createScenario()]);
      state.setSelectedScenario(createScenario());
      state.setProductionPrompt({ prompt: 'Test', negativePrompt: '' });
      state.startVideoGeneration('job-123');
      state.setError('Error');

      // Reset
      state.resetWizard();

      // Verify everything is back to initial
      const newState = useWizardStore.getState();
      expect(newState.currentStep).toBe(1);
      expect(newState.chatHistory).toEqual([]);
      expect(newState.creativeBrief).toBeNull();
      expect(newState.briefApproved).toBe(false);
      expect(newState.scenarios).toEqual([]);
      expect(newState.selectedScenario).toBeNull();
      expect(newState.productionPrompt).toBeNull();
      expect(newState.videoJobId).toBeNull();
      expect(newState.videoStatus).toBe('idle');
      expect(newState.error).toBeNull();
    });
  });
});
