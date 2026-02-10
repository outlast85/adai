'use client';

import { useCallback, useRef } from 'react';
import { getOrchestrator, WizardOrchestrator } from '@/lib/wizard-orchestrator';
import { useWizardStore } from '@/store/wizard-store';

/**
 * Hook for accessing the WizardOrchestrator with state management integration.
 *
 * This hook provides a React-friendly interface to the orchestrator singleton,
 * automatically wiring up Zustand store updates as callbacks.
 *
 * @example
 * ```tsx
 * function ChatInterface() {
 *   const { sendMessage, isLocked } = useOrchestrator();
 *
 *   const handleSubmit = async (content: string) => {
 *     await sendMessage(content);
 *   };
 *
 *   return (
 *     <button disabled={isLocked} onClick={() => handleSubmit('Hello')}>
 *       Send
 *     </button>
 *   );
 * }
 * ```
 */
export function useOrchestrator() {
  // Get orchestrator singleton
  const orchestratorRef = useRef<WizardOrchestrator | null>(null);
  if (!orchestratorRef.current) {
    orchestratorRef.current = getOrchestrator();
  }
  const orchestrator = orchestratorRef.current;

  // Get store state and actions
  const {
    chatHistory,
    discoveryData,
    creativeBrief,
    uploadedImages,
    selectedScenario,
    isStreaming,
    addMessage,
    setIsStreaming,
    setStreamingContent,
    setCreativeBrief,
    updateDiscoveryData,
    setScenarios,
    setIsGeneratingScenarios,
    setBeatsResponse,
    setIsGeneratingBeats,
    setProductionPrompt,
    setIsGeneratingProduction,
    setProductionStreamingContent,
    setError,
  } = useWizardStore();

  /**
   * Send a chat message to Abil and stream the response.
   */
  const sendMessage = useCallback(
    async (content: string) => {
      if (isStreaming) return;

      setError(null);

      try {
        await orchestrator.sendMessage(content, chatHistory, discoveryData, {
          onStreamingStart: () => {
            setIsStreaming(true);
            setStreamingContent('');
          },
          onStreamingContent: (content) => {
            setStreamingContent(content);
          },
          onStreamingEnd: () => {
            setIsStreaming(false);
            setStreamingContent('');
          },
          onUserMessage: (message) => {
            addMessage(message);
          },
          onAssistantMessage: (message) => {
            addMessage(message);
          },
          onDiscoveryUpdate: (data) => {
            updateDiscoveryData(data);
          },
          onBriefDetected: (brief) => {
            setCreativeBrief(brief);
          },
          onError: (error) => {
            setError(error);
          },
        });
      } catch {
        // Error already handled via callback
      }
    },
    [
      orchestrator,
      chatHistory,
      discoveryData,
      isStreaming,
      addMessage,
      setIsStreaming,
      setStreamingContent,
      setCreativeBrief,
      updateDiscoveryData,
      setError,
    ]
  );

  /**
   * Generate scenarios with Bisli.
   */
  const generateScenarios = useCallback(async () => {
    if (!creativeBrief) {
      setError('Creative brief is required');
      return;
    }

    setError(null);

    try {
      await orchestrator.generateScenarios(creativeBrief, uploadedImages, {
        onStart: () => {
          setIsGeneratingScenarios(true);
        },
        onComplete: (scenarios) => {
          setScenarios(scenarios);
          setIsGeneratingScenarios(false);
        },
        onError: (error) => {
          setError(error);
          setIsGeneratingScenarios(false);
        },
      });
    } catch {
      // Error already handled via callback
      setIsGeneratingScenarios(false);
    }
  }, [
    orchestrator,
    creativeBrief,
    uploadedImages,
    setScenarios,
    setIsGeneratingScenarios,
    setError,
  ]);

  /**
   * Generate beats with Dani.
   */
  const generateBeats = useCallback(async () => {
    if (!selectedScenario) {
      setError('Selected scenario is required');
      return;
    }

    setError(null);

    try {
      await orchestrator.generateBeats(selectedScenario, uploadedImages, {
        onStart: () => {
          setIsGeneratingBeats(true);
        },
        onComplete: (beatsResponse) => {
          setBeatsResponse(beatsResponse);
          setIsGeneratingBeats(false);
        },
        onError: (error) => {
          setError(error);
          setIsGeneratingBeats(false);
        },
      });
    } catch {
      // Error already handled via callback
      setIsGeneratingBeats(false);
    }
  }, [
    orchestrator,
    selectedScenario,
    uploadedImages,
    setBeatsResponse,
    setIsGeneratingBeats,
    setError,
  ]);

  /**
   * Generate production prompt with Carmen.
   */
  const generateProduction = useCallback(async () => {
    if (!selectedScenario || !creativeBrief) {
      setError('Scenario and creative brief are required');
      return;
    }

    setError(null);

    try {
      await orchestrator.generateProduction(
        selectedScenario,
        creativeBrief,
        uploadedImages,
        {
          onStart: () => {
            setIsGeneratingProduction(true);
            setProductionStreamingContent('');
          },
          onChunk: (content) => {
            setProductionStreamingContent(content);
          },
          onComplete: (result) => {
            setProductionPrompt(result);
            setIsGeneratingProduction(false);
            setProductionStreamingContent('');
          },
          onError: (error) => {
            setError(error);
            setIsGeneratingProduction(false);
            setProductionStreamingContent('');
          },
        }
      );
    } catch {
      // Error already handled via callback
      setIsGeneratingProduction(false);
      setProductionStreamingContent('');
    }
  }, [
    orchestrator,
    selectedScenario,
    creativeBrief,
    uploadedImages,
    setProductionPrompt,
    setIsGeneratingProduction,
    setProductionStreamingContent,
    setError,
  ]);

  /**
   * Generate video (delegates to VideoGenerationController).
   */
  const generateVideo = useCallback(
    async (prompt: string, options?: Parameters<WizardOrchestrator['generateVideo']>[1]) => {
      return orchestrator.generateVideo(prompt, options);
    },
    [orchestrator]
  );

  /**
   * Cancel all in-flight orchestrator operations.
   */
  const cancelAll = useCallback(() => {
    orchestrator.cancelAll();
  }, [orchestrator]);

  return {
    // Methods
    sendMessage,
    generateScenarios,
    generateBeats,
    generateProduction,
    generateVideo,
    cancelAll,
    // State helpers
    orchestrator,
    isLocked: orchestrator.isLocked,
  };
}
