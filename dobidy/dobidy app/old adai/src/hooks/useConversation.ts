'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getOrchestrator,
  type OrchestratorState,
  type ConversationOrchestrator,
} from '@/orchestration/conversation-orchestrator';
import type { Scenario, ImageUpload } from '@/lib/schemas';

/**
 * Return type for the useConversation hook
 */
export interface UseConversationReturn extends OrchestratorState {
  /** Currently streaming content (for real-time display) */
  streamingContent: string;
  /** Start a new conversation with Abil greeting */
  startConversation: () => Promise<void>;
  /** Send a user message */
  sendMessage: (content: string) => Promise<void>;
  /** Generate 3 ad scenarios (optionally with feedback for revisions) */
  generateScenarios: (feedback?: string) => Promise<void>;
  /** Select a scenario for production */
  selectScenario: (scenario: Scenario | null) => void;
  /** Confirm the selected scenario and generate production prompt */
  confirmScenario: () => Promise<void>;
  /** Set uploaded images for the image-upload stage */
  setUploadedImages: (images: ImageUpload[]) => void;
  /** Confirm images and proceed to scenario generation */
  confirmImages: () => Promise<void>;
  /** Skip image upload and proceed to scenario generation */
  skipImages: () => Promise<void>;
  /** Reset all conversation state */
  reset: () => void;
  /** Clear the current error */
  clearError: () => void;
  /** Clear the scenario generation failed flag */
  clearScenarioGenerationFailed: () => void;
}

/**
 * React hook that wraps the ConversationOrchestrator.
 *
 * This hook provides a React-friendly interface to the orchestrator,
 * automatically subscribing to state changes and streaming events.
 *
 * Usage:
 * ```tsx
 * function ChatComponent() {
 *   const {
 *     messages,
 *     stage,
 *     isStreaming,
 *     streamingContent,
 *     sendMessage,
 *     startConversation,
 *   } = useConversation();
 *
 *   return (
 *     <div>
 *       {messages.map(m => <Message key={m.id} {...m} />)}
 *       {isStreaming && <p>{streamingContent}</p>}
 *       <button onClick={() => sendMessage('Hello!')}>Send</button>
 *     </div>
 *   );
 * }
 * ```
 */
// Default empty state for SSR/initial render (matches server)
const INITIAL_STATE: OrchestratorState = {
  messages: [],
  stage: 'discovery',
  discoveryData: {},
  creativeBrief: null,
  uploadedImages: [],
  scenarios: [],
  selectedScenario: null,
  productionPrompt: null,
  isStreaming: false,
  error: null,
  scenarioGenerationFailed: false,
};

export function useConversation(): UseConversationReturn {
  // Get singleton orchestrator instance - since getOrchestrator returns a singleton,
  // we can safely call it directly for initialization without a ref
  const orchestratorRef = useRef<ConversationOrchestrator | null>(null);

  // Local state mirrors orchestrator state
  // IMPORTANT: Initialize with empty state to match SSR output and prevent hydration mismatch.
  // The actual orchestrator state (which may include localStorage data) is synced in useEffect.
  const [state, setState] = useState<OrchestratorState>(INITIAL_STATE);

  // Track if component has mounted (hydration complete)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mounted value tracked for future use; only setMounted is used for now
  const [mounted, setMounted] = useState(false);

  // Streaming content for real-time display
  const [streamingContent, setStreamingContent] = useState<string>('');

  // Subscribe to orchestrator events and sync state after hydration
  useEffect(() => {
    // Cache the orchestrator instance in the ref for use in callbacks
    if (orchestratorRef.current == null) {
      orchestratorRef.current = getOrchestrator();
    }
    const orchestrator = orchestratorRef.current;

    // Sync state from orchestrator after mount (hydration complete)
    // This prevents hydration mismatch since initial render uses empty state
    setState(orchestrator.getState());
    setMounted(true);

    // Handle state changes
    const handleStateChanged = (newState: OrchestratorState) => {
      setState(newState);
      // Clear streaming content when streaming ends
      if (!newState.isStreaming) {
        setStreamingContent('');
      }
    };

    // Handle streaming chunks
    const handleStreamChunk = (content: string) => {
      setStreamingContent(content);
    };

    // Handle errors
    const handleError = (errorMessage: string) => {
      console.error('[useConversation] Error:', errorMessage);
    };

    // Subscribe to events
    orchestrator.on('state_changed', handleStateChanged);
    orchestrator.on('stream_chunk', handleStreamChunk);
    orchestrator.on('error', handleError);

    // Cleanup event listeners on unmount
    return () => {
      orchestrator.off('state_changed', handleStateChanged);
      orchestrator.off('stream_chunk', handleStreamChunk);
      orchestrator.off('error', handleError);
    };
    // Effect should only run once on mount - orchestrator is a singleton
    // and React useState setters are guaranteed stable
  }, []);

  // Callback methods - memoized to prevent unnecessary re-renders
  const startConversation = useCallback(async () => {
    await orchestratorRef.current?.startConversation();
  }, []);

  const sendMessage = useCallback(async (content: string) => {
    await orchestratorRef.current?.sendMessage(content);
  }, []);

  const generateScenarios = useCallback(async (feedback?: string) => {
    // Read fresh state from orchestrator to avoid stale closure issues
    const currentState = orchestratorRef.current?.getState();
    const scenarios = currentState?.scenarios?.length ? currentState.scenarios : undefined;
    await orchestratorRef.current?.generateScenarios(feedback, scenarios);
  }, []);

  const selectScenario = useCallback((scenario: Scenario | null) => {
    orchestratorRef.current?.selectScenario(scenario);
  }, []);

  const confirmScenario = useCallback(async () => {
    await orchestratorRef.current?.confirmScenario();
  }, []);

  const setUploadedImages = useCallback((images: ImageUpload[]) => {
    orchestratorRef.current?.setUploadedImages(images);
  }, []);

  const confirmImages = useCallback(async () => {
    await orchestratorRef.current?.confirmImages();
  }, []);

  const skipImages = useCallback(async () => {
    await orchestratorRef.current?.skipImages();
  }, []);

  const reset = useCallback(() => {
    orchestratorRef.current?.reset();
    setStreamingContent('');
  }, []);

  const clearError = useCallback(() => {
    orchestratorRef.current?.clearError();
  }, []);

  const clearScenarioGenerationFailed = useCallback(() => {
    orchestratorRef.current?.clearScenarioGenerationFailed();
  }, []);

  return {
    // State
    ...state,
    streamingContent,
    // Methods
    startConversation,
    sendMessage,
    generateScenarios,
    selectScenario,
    confirmScenario,
    setUploadedImages,
    confirmImages,
    skipImages,
    reset,
    clearError,
    clearScenarioGenerationFailed,
  };
}

export default useConversation;
