'use client';

import { useState, useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  Message,
  CreativeBrief,
  Scenario,
  ImageUpload,
  ImageType,
  VideoStatus,
  GeneratedVideo,
  ProductionPromptResult,
  DiscoveryData,
  AudioConfig,
  BeatsResponse,
  MultiShotConfig,
  MultiShotStage,
  ShotStatus,
} from '@/lib/types';

export interface WizardState {
  // Navigation
  currentStep: number; // 1-7

  // Step 1: Discovery
  chatHistory: Message[];
  isStreaming: boolean;
  streamingContent: string;
  discoveryData: DiscoveryData;

  // Step 2: Brief
  creativeBrief: CreativeBrief | null;
  briefApproved: boolean;

  // Step 3: Images
  uploadedImages: ImageUpload[];
  lockedImageType: ImageType | null;

  // Step 4: Scenarios
  scenarios: Scenario[];
  selectedScenario: Scenario | null;
  isGeneratingScenarios: boolean;

  // Step 5: Beats/Storyboard (Dani)
  beatsResponse: BeatsResponse | null;
  isGeneratingBeats: boolean;

  // Step 6: Production (Carmen)
  productionPrompt: ProductionPromptResult | null;
  isGeneratingProduction: boolean;
  productionStreamingContent: string;

  // Step 7: Video
  videoJobId: string | null;
  videoStatus: VideoStatus;
  videoProgress: number;
  videoResult: GeneratedVideo | null;
  videoError: string | null;

  // Multi-Shot Mode
  multiShotConfig: MultiShotConfig;
  multiShotStage: MultiShotStage;
  multiShotShots: ShotStatus[];
  multiShotProgress: number;
  multiShotVideoUrl: string | null;
  multiShotError: string | null;

  // Audio Configuration (for single-scene TTS/music)
  audioConfig: AudioConfig;
  ttsPreviewUrl: string | null;
  selectedMusicTrack: string | null;

  // Global
  error: string | null;
}

export interface WizardActions {
  // Navigation
  setCurrentStep: (step: number) => void;
  canProceedToStep: (step: number) => boolean;
  canNavigateToStep: (from: number, to: number) => boolean;

  // Step 1: Discovery
  addMessage: (message: Message) => void;
  setIsStreaming: (isStreaming: boolean) => void;
  setStreamingContent: (content: string) => void;
  updateDiscoveryData: (data: Partial<DiscoveryData>) => void;
  clearChat: () => void;

  // Step 2: Brief
  setCreativeBrief: (brief: CreativeBrief | null) => void;
  setBriefApproved: (approved: boolean) => void;

  // Step 3: Images
  setUploadedImages: (images: ImageUpload[]) => void;
  lockImageType: (type: ImageType) => void;
  clearImages: () => void;

  // Step 4: Scenarios
  setScenarios: (scenarios: Scenario[]) => void;
  setSelectedScenario: (scenario: Scenario | null) => void;
  setIsGeneratingScenarios: (isGenerating: boolean) => void;
  clearScenarios: () => void;

  // Step 5: Beats/Storyboard (Dani)
  setBeatsResponse: (response: BeatsResponse | null) => void;
  setIsGeneratingBeats: (isGenerating: boolean) => void;
  updateBeatSelectedImage: (beatNumber: number, imageIndex: number) => void;
  clearBeats: () => void;

  // Step 6: Production (Carmen)
  setProductionPrompt: (prompt: ProductionPromptResult | null) => void;
  setIsGeneratingProduction: (isGenerating: boolean) => void;
  setProductionStreamingContent: (content: string) => void;

  // Step 7: Video
  setVideoJobId: (jobId: string | null) => void;
  setVideoStatus: (status: VideoStatus) => void;
  setVideoProgress: (progress: number) => void;
  setVideoResult: (result: GeneratedVideo | null) => void;
  setVideoError: (error: string | null) => void;
  startVideoGeneration: (jobId: string) => void;
  updateVideoStatus: (status: VideoStatus, progress: number) => void;
  resetVideoState: () => void;

  // Audio Configuration (for single-scene TTS/music)
  setAudioConfig: (config: Partial<AudioConfig>) => void;
  setTtsPreviewUrl: (url: string | null) => void;
  setSelectedMusicTrack: (trackId: string | null) => void;
  resetAudioConfig: () => void;

  // Multi-Shot Mode
  setMultiShotConfig: (config: Partial<MultiShotConfig>) => void;
  setMultiShotStage: (stage: MultiShotStage) => void;
  setMultiShotShots: (shots: ShotStatus[]) => void;
  setMultiShotProgress: (progress: number) => void;
  setMultiShotVideoUrl: (url: string | null) => void;
  setMultiShotError: (error: string | null) => void;
  resetMultiShotState: () => void;

  // Global
  setError: (error: string | null) => void;
  resetWizard: () => void;
}

// Default audio configuration
const defaultAudioConfig: AudioConfig = {
  ttsEnabled: true,
  voice: 'alloy',
  voiceSpeed: 1.0,
  musicEnabled: false,
  musicTrackId: undefined,
  musicVolume: 0.3,
};

// Default multi-shot configuration
const defaultMultiShotConfig: MultiShotConfig = {
  enabled: true,
  shotCount: 3,
  shotDuration: 3,
  transitionType: 'fade',
  transitionDuration: 0.5,
  aspectRatio: '9:16',
  imageProvider: 'fal',
  imageModel: 'nano-banana-pro',
};

const initialState: WizardState = {
  // Navigation
  currentStep: 1,

  // Step 1: Discovery
  chatHistory: [],
  isStreaming: false,
  streamingContent: '',
  discoveryData: {},

  // Step 2: Brief
  creativeBrief: null,
  briefApproved: false,

  // Step 3: Images
  uploadedImages: [],
  lockedImageType: null,

  // Step 4: Scenarios
  scenarios: [],
  selectedScenario: null,
  isGeneratingScenarios: false,

  // Step 5: Beats/Storyboard (Dani)
  beatsResponse: null,
  isGeneratingBeats: false,

  // Step 6: Production (Carmen)
  productionPrompt: null,
  isGeneratingProduction: false,
  productionStreamingContent: '',

  // Step 7: Video
  videoJobId: null,
  videoStatus: 'idle',
  videoProgress: 0,
  videoResult: null,
  videoError: null,

  // Multi-Shot Mode
  multiShotConfig: defaultMultiShotConfig,
  multiShotStage: 'idle',
  multiShotShots: [],
  multiShotProgress: 0,
  multiShotVideoUrl: null,
  multiShotError: null,

  // Audio Configuration
  audioConfig: defaultAudioConfig,
  ttsPreviewUrl: null,
  selectedMusicTrack: null,

  // Global
  error: null,
};

export const useWizardStore = create<WizardState & WizardActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Navigation
      setCurrentStep: (step) => set({ currentStep: step }),

      canProceedToStep: (step) => {
        const state = get();
        switch (step) {
          case 1:
            return true;
          case 2:
            return state.creativeBrief !== null;
          case 3:
            return state.briefApproved === true;
          case 4:
            return state.briefApproved === true; // Images are optional
          case 5:
            return state.selectedScenario !== null;
          case 6:
            // Require beats with all images selected
            if (!state.beatsResponse) return false;
            return state.beatsResponse.beats.every(
              (beat) => typeof beat.selectedImage === 'number'
            );
          case 7:
            return state.productionPrompt !== null;
          default:
            return false;
        }
      },

      canNavigateToStep: (from, to) => {
        // Backward navigation is always allowed
        if (to <= from) return true;
        // Forward: check canProceedToStep for each intermediate step
        const state = get();
        for (let step = from + 1; step <= to; step++) {
          if (!state.canProceedToStep(step)) return false;
        }
        return true;
      },

      // Step 1: Discovery
      addMessage: (message) =>
        set((state) => ({
          chatHistory: [...state.chatHistory, message],
        })),

      setIsStreaming: (isStreaming) => set({ isStreaming }),

      setStreamingContent: (content) => set({ streamingContent: content }),

      updateDiscoveryData: (data) =>
        set((state) => ({
          discoveryData: { ...state.discoveryData, ...data },
        })),

      clearChat: () =>
        set({
          chatHistory: [],
          streamingContent: '',
          creativeBrief: null,
          briefApproved: false,
          discoveryData: {},
        }),

      // Step 2: Brief
      setCreativeBrief: (brief) => set({ creativeBrief: brief }),

      setBriefApproved: (approved) => set({ briefApproved: approved }),

      // Step 3: Images
      setUploadedImages: (images) => set({ uploadedImages: images }),

      lockImageType: (type) => set({ lockedImageType: type }),

      clearImages: () => set({ uploadedImages: [] }),

      // Step 4: Scenarios
      setScenarios: (scenarios) => set({ scenarios }),

      setSelectedScenario: (scenario) => set({ selectedScenario: scenario }),

      setIsGeneratingScenarios: (isGenerating) =>
        set({ isGeneratingScenarios: isGenerating }),

      clearScenarios: () =>
        set({
          scenarios: [],
          selectedScenario: null,
        }),

      // Step 5: Beats/Storyboard (Dani)
      setBeatsResponse: (response) => set({ beatsResponse: response }),

      setIsGeneratingBeats: (isGenerating) =>
        set({ isGeneratingBeats: isGenerating }),

      updateBeatSelectedImage: (beatNumber, imageIndex) =>
        set((state) => {
          if (!state.beatsResponse) return state;
          return {
            beatsResponse: {
              ...state.beatsResponse,
              beats: state.beatsResponse.beats.map((beat) =>
                beat.beatNumber === beatNumber
                  ? { ...beat, selectedImage: imageIndex }
                  : beat
              ),
            },
          };
        }),

      clearBeats: () =>
        set({
          beatsResponse: null,
        }),

      // Step 6: Production (Carmen)
      setProductionPrompt: (prompt) => set({ productionPrompt: prompt }),

      setIsGeneratingProduction: (isGenerating) =>
        set({ isGeneratingProduction: isGenerating }),

      setProductionStreamingContent: (content) =>
        set({ productionStreamingContent: content }),

      // Step 6: Video
      setVideoJobId: (jobId) => set({ videoJobId: jobId }),

      setVideoStatus: (status) => set({ videoStatus: status }),

      setVideoProgress: (progress) => set({ videoProgress: progress }),

      setVideoResult: (result) => set({ videoResult: result }),

      setVideoError: (error) => set({ videoError: error }),

      startVideoGeneration: (jobId) =>
        set({
          videoJobId: jobId,
          videoStatus: 'queued',
          videoProgress: 0,
          videoResult: null,
          videoError: null,
        }),

      updateVideoStatus: (status, progress) =>
        set({
          videoStatus: status,
          videoProgress: progress,
        }),

      resetVideoState: () =>
        set({
          videoJobId: null,
          videoStatus: 'idle',
          videoProgress: 0,
          videoResult: null,
          videoError: null,
        }),

      // Audio Configuration
      setAudioConfig: (config) =>
        set((state) => ({
          audioConfig: { ...state.audioConfig, ...config },
        })),

      setTtsPreviewUrl: (url) => set({ ttsPreviewUrl: url }),

      setSelectedMusicTrack: (trackId) =>
        set((state) => ({
          selectedMusicTrack: trackId,
          audioConfig: { ...state.audioConfig, musicTrackId: trackId ?? undefined },
        })),

      resetAudioConfig: () =>
        set({
          audioConfig: defaultAudioConfig,
          ttsPreviewUrl: null,
          selectedMusicTrack: null,
        }),

      // Multi-Shot Mode
      setMultiShotConfig: (config) =>
        set((state) => ({
          multiShotConfig: { ...state.multiShotConfig, ...config },
        })),

      setMultiShotStage: (stage) => set({ multiShotStage: stage }),

      setMultiShotShots: (shots) => set({ multiShotShots: shots }),

      setMultiShotProgress: (progress) => set({ multiShotProgress: progress }),

      setMultiShotVideoUrl: (url) => set({ multiShotVideoUrl: url }),

      setMultiShotError: (error) => set({ multiShotError: error }),

      resetMultiShotState: () =>
        set({
          multiShotStage: 'idle',
          multiShotShots: [],
          multiShotProgress: 0,
          multiShotVideoUrl: null,
          multiShotError: null,
        }),

      // Global
      setError: (error) => set({ error }),

      resetWizard: () => set(initialState),
    }),
    {
      name: 'dobidy-wizard-storage',
      partialize: (state) => ({
        // Only persist these fields to localStorage
        currentStep: state.currentStep,
        // Cap chat history to prevent localStorage overflow (~5MB limit)
        chatHistory: state.chatHistory.slice(-200),
        discoveryData: state.discoveryData,
        creativeBrief: state.creativeBrief,
        briefApproved: state.briefApproved,
        // Strip base64 data from uploaded images to avoid exceeding localStorage quota
        uploadedImages: state.uploadedImages.map(({ base64, ...rest }) => ({ ...rest, base64: '' })),
        lockedImageType: state.lockedImageType,
        scenarios: state.scenarios,
        selectedScenario: state.selectedScenario,
        // Strip generated beat images (large base64 data URLs) to avoid quota errors
        beatsResponse: state.beatsResponse ? {
          ...state.beatsResponse,
          beats: state.beatsResponse.beats.map((beat) => ({ ...beat, images: undefined })),
        } : state.beatsResponse,
        productionPrompt: state.productionPrompt,
        // Audio config
        audioConfig: state.audioConfig,
        selectedMusicTrack: state.selectedMusicTrack,
        // Multi-shot config (not the runtime state)
        multiShotConfig: state.multiShotConfig,
      }),
    }
  )
);

// Dev-mode consistency invariant checks
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
  useWizardStore.subscribe((state) => {
    if (state.briefApproved && !state.creativeBrief) {
      console.error('[wizard-store] Invariant violation: briefApproved is true but creativeBrief is null');
    }
    if (state.selectedScenario && state.scenarios.length === 0) {
      console.error('[wizard-store] Invariant violation: selectedScenario is set but scenarios array is empty');
    }
    if (state.beatsResponse && !state.selectedScenario) {
      console.error('[wizard-store] Invariant violation: beatsResponse is set but no selectedScenario');
    }
    if (state.productionPrompt && !state.beatsResponse) {
      console.error('[wizard-store] Invariant violation: productionPrompt is set but no beatsResponse');
    }
  });
}

// Hook to check if Zustand store has hydrated from localStorage.
// Must be inside useEffect (client-only) since persist API doesn't exist on the server.
export function useStoreHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    // persist API only exists on the client
    if (useWizardStore.persist?.hasHydrated()) {
      setHydrated(true);
    } else {
      const unsub = useWizardStore.persist?.onFinishHydration(() => {
        setHydrated(true);
      });
      return () => unsub?.();
    }
  }, []);
  return hydrated;
}
