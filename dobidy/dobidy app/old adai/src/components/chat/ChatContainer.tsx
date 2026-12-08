'use client';

import { useEffect } from 'react';
import { useConversation } from '@/hooks/useConversation';
import { MessageList } from './MessageList';
import { UserInput } from './UserInput';
import { StructuredPrompts } from './StructuredPrompts';
import { DiscoveryProgress } from './DiscoveryProgress';
import { ChatErrorBoundary } from './ChatErrorBoundary';
import { ImageUploadStage } from './ImageUploadStage';
import { ScenarioCardGrid } from '../scenarios/ScenarioCardGrid';
import { ProductionPromptDisplay } from '../production/ProductionPromptDisplay';
import { ErrorToast } from '../ui/ErrorToast';

/**
 * Main chat container component that orchestrates the conversation UI.
 *
 * Uses the useConversation hook for all state and API interactions.
 * The component is purely concerned with rendering - all business logic
 * is handled by the ConversationOrchestrator.
 */
function ChatContainerInner() {
  const {
    messages,
    stage,
    isStreaming,
    discoveryData,
    uploadedImages,
    scenarios,
    selectedScenario,
    productionPrompt,
    error,
    streamingContent,
    scenarioGenerationFailed,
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
  } = useConversation();

  // Start conversation on mount
  useEffect(() => {
    if (messages.length === 0) {
      startConversation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Get last assistant message for structured prompts
  const lastAssistantMessage = messages.filter((m) => m.role === 'assistant').pop()?.content;

  // Handler for scenario revision requests
  const handleRequestRevision = (feedback: string) => {
    generateScenarios(feedback);
  };

  return (
    <>
      {/* Error Toast */}
      {error && (
        <ErrorToast
          message={error}
          onDismiss={clearError}
        />
      )}

      <div className="flex h-screen bg-gray-50">
        {/* Progress Sidebar */}
        <aside className="w-64 bg-white border-r p-4 hidden md:block">
          <DiscoveryProgress stage={stage} discoveryData={discoveryData} onStartOver={reset} />
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col min-w-0">
          <MessageList messages={messages} streamingContent={streamingContent} />

          {/* Image Upload Stage */}
          {stage === 'image-upload' && (
            <div className="border-t bg-white p-4">
              <ImageUploadStage
                images={uploadedImages}
                onImagesChange={setUploadedImages}
                onConfirm={confirmImages}
                onSkip={skipImages}
                isLoading={isStreaming}
              />
            </div>
          )}

          {/* Scenario Cards */}
          {stage === 'scenario-selection' && scenarios.length > 0 && (
            <div className="border-t bg-white p-4">
              <ScenarioCardGrid
                scenarios={scenarios}
                selectedScenario={selectedScenario}
                onSelect={selectScenario}
                onConfirm={confirmScenario}
                onRequestRevision={handleRequestRevision}
                isLoading={isStreaming}
              />
            </div>
          )}

          {/* Production Prompt Display */}
          {stage === 'complete' && productionPrompt && (
            <div className="border-t bg-white p-4">
              <ProductionPromptDisplay
                productionPromptResult={productionPrompt}
                initialImages={uploadedImages}
              />
            </div>
          )}

          {/* Input Area */}
          {stage !== 'scenario-selection' && stage !== 'complete' && stage !== 'image-upload' && (
            <div className="border-t bg-white p-4">
              <UserInput
                onSend={sendMessage}
                disabled={isStreaming}
                placeholder={stage === 'brief-review' ? 'Confirm the brief or request changes...' : undefined}
              />
              <StructuredPrompts
                stage={stage}
                lastMessage={lastAssistantMessage}
                onSelect={sendMessage}
                onGenerateScenarios={() => generateScenarios()}
                scenarioGenerationFailed={scenarioGenerationFailed}
                isLoading={isStreaming}
                onStartOver={reset}
              />
            </div>
          )}
        </main>
      </div>
    </>
  );
}

/**
 * ChatContainer wrapped in an error boundary.
 * Exports the wrapped version as the default component.
 */
export function ChatContainer() {
  return (
    <ChatErrorBoundary>
      <ChatContainerInner />
    </ChatErrorBoundary>
  );
}

export default ChatContainer;
