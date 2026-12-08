'use client';

import type { ConversationStage } from '@/lib/types';

interface StructuredPromptsProps {
  stage: ConversationStage;
  lastMessage?: string;
  onSelect: (choice: string) => void;
  onGenerateScenarios?: () => void;
  scenarioGenerationFailed?: boolean;
  isLoading?: boolean;
  onStartOver?: () => void;
}

const PLATFORM_OPTIONS = ['TikTok', 'Instagram Reels', 'YouTube Shorts', 'YouTube'];
const TONE_OPTIONS = ['Humorous', 'Emotional', 'Bold', 'Educational', 'Cinematic', 'UGC-style'];
const GOAL_OPTIONS = ['Brand Awareness', 'Conversions', 'Engagement', 'App Installs'];

export function StructuredPrompts({
  stage,
  lastMessage,
  onSelect,
  onGenerateScenarios,
  scenarioGenerationFailed,
  isLoading,
  onStartOver,
}: StructuredPromptsProps) {
  // Show brief confirmation buttons in brief-review stage
  if (stage === 'brief-review') {
    return (
      <div className="mt-3">
        {/* Show failure warning when scenario generation failed */}
        {scenarioGenerationFailed && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-3">
            <p className="text-sm text-amber-800">
              Ad script generation failed. Would you like to try again?
            </p>
          </div>
        )}

        {/* Show progress indicator when loading */}
        {isLoading ? (
          <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-blue-800">Generating... ~30 seconds</span>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {/* Show Resend button when failed, otherwise show Confirm button */}
            {scenarioGenerationFailed ? (
              <button
                onClick={() => onGenerateScenarios?.()}
                disabled={isLoading}
                className="px-4 py-2 text-sm bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Resend to Generate Scripts
              </button>
            ) : (
              <button
                onClick={() => onGenerateScenarios?.()}
                disabled={isLoading}
                className="px-4 py-2 text-sm bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ✓ Confirm & Generate Ad Scripts
              </button>
            )}

            <button
              onClick={() => onSelect("I'd like to make some changes to the brief.")}
              disabled={isLoading}
              className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ✎ Make Changes
            </button>

            {/* Show Start Over button in failure state */}
            {scenarioGenerationFailed && (
              <button
                onClick={() => onStartOver?.()}
                disabled={isLoading}
                className="px-4 py-2 text-sm bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Start Over
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (stage !== 'discovery' || !lastMessage) return null;

  const messageLower = lastMessage.toLowerCase();

  // Detect platform question
  if (messageLower.includes('platform') && messageLower.includes('?')) {
    return (
      <div className="mt-3">
        <p className="text-xs text-gray-500 mb-2">Quick select:</p>
        <div className="flex flex-wrap gap-2">
          {PLATFORM_OPTIONS.map((option) => (
            <button
              key={option}
              onClick={() => onSelect(option)}
              className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-full transition-colors"
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Detect tone question
  if ((messageLower.includes('tone') || messageLower.includes('style')) && messageLower.includes('?')) {
    return (
      <div className="mt-3">
        <p className="text-xs text-gray-500 mb-2">Quick select:</p>
        <div className="flex flex-wrap gap-2">
          {TONE_OPTIONS.map((option) => (
            <button
              key={option}
              onClick={() => onSelect(option)}
              className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-full transition-colors"
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Detect goal question
  if ((messageLower.includes('goal') || messageLower.includes('action')) && messageLower.includes('?')) {
    return (
      <div className="mt-3">
        <p className="text-xs text-gray-500 mb-2">Quick select:</p>
        <div className="flex flex-wrap gap-2">
          {GOAL_OPTIONS.map((option) => (
            <button
              key={option}
              onClick={() => onSelect(option)}
              className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-full transition-colors"
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
