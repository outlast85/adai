import { create } from 'zustand';
import type { ConversationStage, DiscoveryData, CreativeBrief, Scenario, Message, VideoStatus, GeneratedVideo, ProductionPromptResult } from '@/lib/types';

interface ConversationState {
  // State
  messages: Message[];
  stage: ConversationStage;
  discoveryData: DiscoveryData;
  creativeBrief: CreativeBrief | null;
  scenarios: Scenario[];
  selectedScenario: Scenario | null;
  productionPrompt: ProductionPromptResult | null;
  isStreaming: boolean;
  error: string | null;

  // Video state
  videoJobId: string | null;
  videoStatus: VideoStatus;
  videoProgress: number;
  videoResult: GeneratedVideo | null;
  videoError: string | null;

  // Actions
  addMessage: (message: Message) => void;
  updateDiscovery: (data: Partial<DiscoveryData>) => void;
  setStage: (stage: ConversationStage) => void;
  setCreativeBrief: (brief: CreativeBrief) => void;
  setScenarios: (scenarios: Scenario[]) => void;
  selectScenario: (scenario: Scenario | null) => void;
  setProductionPrompt: (prompt: ProductionPromptResult) => void;
  setIsStreaming: (streaming: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;

  // Video actions
  startVideoGeneration: (jobId: string) => void;
  updateVideoStatus: (status: VideoStatus, progress?: number) => void;
  setVideoResult: (result: GeneratedVideo) => void;
  setVideoError: (error: string) => void;
  resetVideoState: () => void;
}

const initialState = {
  messages: [],
  stage: 'discovery' as ConversationStage,
  discoveryData: {},
  creativeBrief: null,
  scenarios: [],
  selectedScenario: null,
  productionPrompt: null,
  isStreaming: false,
  error: null,
  // Video initial state
  videoJobId: null,
  videoStatus: 'idle' as VideoStatus,
  videoProgress: 0,
  videoResult: null,
  videoError: null,
};

export const useConversationStore = create<ConversationState>((set) => ({
  ...initialState,

  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages, message],
    })),

  updateDiscovery: (data) =>
    set((state) => ({
      discoveryData: { ...state.discoveryData, ...data },
    })),

  setStage: (stage) => set({ stage }),

  setCreativeBrief: (brief) => set({ creativeBrief: brief }),

  setScenarios: (scenarios) => set({ scenarios }),

  selectScenario: (scenario) => set({ selectedScenario: scenario }),

  setProductionPrompt: (prompt) => set({ productionPrompt: prompt }),

  setIsStreaming: (streaming) => set({ isStreaming: streaming }),

  setError: (error) => set({ error }),

  reset: () => set(initialState),

  // Video actions
  startVideoGeneration: (jobId) =>
    set({
      videoJobId: jobId,
      videoStatus: 'queued',
      videoProgress: 0,
      videoResult: null,
      videoError: null,
    }),

  updateVideoStatus: (status, progress) =>
    set((state) => ({
      videoStatus: status,
      videoProgress: progress ?? state.videoProgress,
    })),

  setVideoResult: (result) =>
    set({
      videoStatus: 'completed',
      videoProgress: 100,
      videoResult: result,
    }),

  setVideoError: (error) =>
    set({
      videoStatus: 'failed',
      videoError: error,
    }),

  resetVideoState: () =>
    set({
      videoJobId: null,
      videoStatus: 'idle',
      videoProgress: 0,
      videoResult: null,
      videoError: null,
    }),
}));
