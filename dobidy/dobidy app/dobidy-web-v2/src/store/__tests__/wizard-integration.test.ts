import { describe, it, expect, beforeEach } from 'vitest';
import { useWizardStore } from '../wizard-store';
import type { CreativeBrief, Scenario, BeatsResponse, ProductionPromptResult } from '@/lib/types';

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

function createScenario(overrides: Partial<Scenario> = {}): Scenario {
  return {
    id: `scenario-${Math.random().toString(36).substr(2, 9)}`,
    title: 'Test Scenario',
    conceptOverview: 'Test concept overview',
    hook: 'Test hook',
    sceneDescription: 'Test scene description',
    onScreenText: 'Test text',
    spokenLine: 'Test spoken line with enough words to pass all validation checks in production mode',
    cta: 'Test CTA',
    platformNotes: 'Test platform notes',
    ...overrides,
  };
}

function createBeatsResponse(): BeatsResponse {
  return {
    scenarioId: 'scenario-1',
    beats: [
      {
        beatNumber: 1,
        timestamp: '0-3s',
        visualDescription: 'Opening shot',
        imagePrompt: 'Test prompt for beat 1',
        cameraAngle: 'medium',
        mood: 'upbeat',
        keyElements: ['element1'],
        selectedImage: 0,
      },
      {
        beatNumber: 2,
        timestamp: '3-7s',
        visualDescription: 'Main action',
        imagePrompt: 'Test prompt for beat 2',
        cameraAngle: 'close-up',
        mood: 'energetic',
        keyElements: ['element2'],
        selectedImage: 0,
      },
      {
        beatNumber: 3,
        timestamp: '7-10s',
        visualDescription: 'CTA shot',
        imagePrompt: 'Test prompt for beat 3',
        cameraAngle: 'wide',
        mood: 'warm',
        keyElements: ['element3'],
        selectedImage: 0,
      },
    ],
    styleNotes: 'Warm tones throughout',
  };
}

describe('Wizard Store Integration', () => {
  beforeEach(() => {
    useWizardStore.getState().resetWizard();
  });

  it('follows full wizard flow: initial → chat → brief → scenarios → beats → production', () => {
    const store = useWizardStore.getState();

    // Step 1: Initial state
    expect(store.currentStep).toBe(1);
    expect(store.canProceedToStep(2)).toBe(false);

    // Step 1: Add chat messages and extract brief
    store.addMessage({ id: '1', role: 'user', content: 'Hello', timestamp: new Date() });
    store.addMessage({ id: '2', role: 'assistant', content: 'Hi!', timestamp: new Date() });

    const brief = createBrief();
    store.setCreativeBrief(brief);
    expect(useWizardStore.getState().canProceedToStep(2)).toBe(true);

    // Step 2: Approve brief
    store.setBriefApproved(true);
    store.setCurrentStep(2);
    expect(useWizardStore.getState().canProceedToStep(3)).toBe(true);
    expect(useWizardStore.getState().canProceedToStep(4)).toBe(true);

    // Step 3: (optional images, skip)
    store.setCurrentStep(3);

    // Step 4: Select scenario
    store.setCurrentStep(4);
    const scenarios = [createScenario({ id: 's1' }), createScenario({ id: 's2' }), createScenario({ id: 's3' })];
    store.setScenarios(scenarios);
    store.setSelectedScenario(scenarios[0]);
    expect(useWizardStore.getState().canProceedToStep(5)).toBe(true);

    // Step 5: Generate beats
    store.setCurrentStep(5);
    const beatsResponse = createBeatsResponse();
    store.setBeatsResponse(beatsResponse);
    expect(useWizardStore.getState().canProceedToStep(6)).toBe(true);

    // Step 6: Production prompt
    store.setCurrentStep(6);
    const prompt: ProductionPromptResult = { prompt: 'Test production prompt', negativePrompt: 'No blur' };
    store.setProductionPrompt(prompt);
    expect(useWizardStore.getState().canProceedToStep(7)).toBe(true);

    // Step 7: Ready for video
    store.setCurrentStep(7);
    expect(useWizardStore.getState().currentStep).toBe(7);
  });

  it('canProceedToStep blocks forward progress without required data', () => {
    const store = useWizardStore.getState();

    // No brief → can't go to step 2
    expect(store.canProceedToStep(2)).toBe(false);

    // Brief set but not approved → can't go to step 3
    store.setCreativeBrief(createBrief());
    expect(useWizardStore.getState().canProceedToStep(3)).toBe(false);

    // Approved but no scenario → can't go to step 5
    store.setBriefApproved(true);
    expect(useWizardStore.getState().canProceedToStep(5)).toBe(false);

    // Scenario selected but no beats → can't go to step 6
    store.setSelectedScenario(createScenario());
    expect(useWizardStore.getState().canProceedToStep(6)).toBe(false);

    // Beats but no production → can't go to step 7
    store.setBeatsResponse(createBeatsResponse());
    expect(useWizardStore.getState().canProceedToStep(7)).toBe(false);
  });

  it('canNavigateToStep allows backward navigation', () => {
    const store = useWizardStore.getState();
    store.setCurrentStep(5);

    expect(store.canNavigateToStep(5, 1)).toBe(true);
    expect(store.canNavigateToStep(5, 3)).toBe(true);
    expect(store.canNavigateToStep(5, 5)).toBe(true);
  });

  it('canNavigateToStep blocks unauthorized forward jumps', () => {
    const store = useWizardStore.getState();
    // From step 1, can't jump to step 5 without required data
    expect(store.canNavigateToStep(1, 5)).toBe(false);
    expect(store.canNavigateToStep(1, 3)).toBe(false);
  });

  it('canNavigateToStep allows valid forward navigation', () => {
    const store = useWizardStore.getState();

    store.setCreativeBrief(createBrief());
    store.setBriefApproved(true);
    store.setSelectedScenario(createScenario());

    // Can navigate from 1 to 5 (all intermediate steps pass)
    expect(useWizardStore.getState().canNavigateToStep(1, 5)).toBe(true);
    // But not to 6 (no beats)
    expect(useWizardStore.getState().canNavigateToStep(1, 6)).toBe(false);
  });

  it('lockImageType persists the locked type', () => {
    const store = useWizardStore.getState();

    expect(store.lockedImageType).toBeNull();

    store.lockImageType('product');
    expect(useWizardStore.getState().lockedImageType).toBe('product');

    store.lockImageType('logo');
    expect(useWizardStore.getState().lockedImageType).toBe('logo');
  });

  it('resetWizard clears everything including lockedImageType', () => {
    const store = useWizardStore.getState();

    // Set up full state
    store.setCurrentStep(5);
    store.addMessage({ id: '1', role: 'user', content: 'Test', timestamp: new Date() });
    store.setCreativeBrief(createBrief());
    store.setBriefApproved(true);
    store.lockImageType('product');
    store.setScenarios([createScenario()]);
    store.setSelectedScenario(createScenario());
    store.setBeatsResponse(createBeatsResponse());
    store.setProductionPrompt({ prompt: 'Test', negativePrompt: '' });
    store.startVideoGeneration('job-123');
    store.setError('Error');

    // Reset
    store.resetWizard();

    const newState = useWizardStore.getState();
    expect(newState.currentStep).toBe(1);
    expect(newState.chatHistory).toEqual([]);
    expect(newState.creativeBrief).toBeNull();
    expect(newState.briefApproved).toBe(false);
    expect(newState.lockedImageType).toBeNull();
    expect(newState.scenarios).toEqual([]);
    expect(newState.selectedScenario).toBeNull();
    expect(newState.beatsResponse).toBeNull();
    expect(newState.productionPrompt).toBeNull();
    expect(newState.videoJobId).toBeNull();
    expect(newState.videoStatus).toBe('idle');
    expect(newState.error).toBeNull();
  });
});
