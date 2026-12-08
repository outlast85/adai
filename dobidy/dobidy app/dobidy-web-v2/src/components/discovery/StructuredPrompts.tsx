'use client';

interface StructuredPromptsProps {
  lastMessage?: string;
  onSelect: (choice: string) => void;
  isLoading?: boolean;
}

const PLATFORM_OPTIONS = ['TikTok', 'Instagram Reels', 'YouTube Shorts', 'YouTube'];
const TONE_OPTIONS = ['Humorous', 'Emotional', 'Bold', 'Educational', 'Cinematic', 'UGC-style'];
const GOAL_OPTIONS = ['Promote a Product', 'Promote a Service', 'Brand Awareness'];
const AUDIENCE_OPTIONS = ['Gen Z', 'Millennials', 'Business Owners', 'Families'];

interface QuickSelectGroupProps {
  label: string;
  options: string[];
  onSelect: (choice: string) => void;
  isLoading?: boolean;
}

function QuickSelectGroup({ label, options, onSelect, isLoading }: QuickSelectGroupProps) {
  return (
    <div className="mb-3">
      <p id={`quick-select-${label.toLowerCase().replace(/\s+/g, '-')}`} className="text-xs text-gray-500 mb-2">
        Quick select:
      </p>
      <div
        role="listbox"
        aria-labelledby={`quick-select-${label.toLowerCase().replace(/\s+/g, '-')}`}
        aria-label={`Quick select ${label}`}
        className="flex flex-wrap gap-2.5"
      >
        {options.map((option) => (
          <button
            key={option}
            role="option"
            aria-selected={false}
            onClick={() => onSelect(option)}
            disabled={isLoading}
            className="px-4 py-2.5 min-h-[44px] text-sm bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white rounded-full transition-colors cursor-pointer touch-manipulation select-none disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]"
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Extract just the question sentence(s) from the message.
 * This helps avoid false positives from acknowledgment text.
 */
function extractQuestionPart(message: string): string {
  // Split by sentences and get only those ending with ?
  const sentences = message.split(/(?<=[.!?])\s+/);
  const questions = sentences.filter(s => s.includes('?'));
  return questions.join(' ').toLowerCase();
}

/**
 * Quick-select buttons that appear based on the last assistant message.
 * Shows relevant options for platform, tone, or goal questions.
 * Only looks at the actual question part, not acknowledgment text.
 */
export function StructuredPrompts({
  lastMessage,
  onSelect,
  isLoading,
}: StructuredPromptsProps) {
  if (!lastMessage) return null;

  // Only analyze the question part of the message
  const questionPart = extractQuestionPart(lastMessage);

  if (!questionPart) return null;

  // Detect tone/style question (check BEFORE platform since messages may contain both)
  if (questionPart.includes('tone') || questionPart.includes('style')) {
    return (
      <QuickSelectGroup
        label="tone"
        options={TONE_OPTIONS}
        onSelect={onSelect}
        isLoading={isLoading}
      />
    );
  }

  // Detect platform question
  if (questionPart.includes('platform')) {
    return (
      <QuickSelectGroup
        label="platform"
        options={PLATFORM_OPTIONS}
        onSelect={onSelect}
        isLoading={isLoading}
      />
    );
  }

  // Detect goal/objective question
  if (questionPart.includes('marketing goal') || questionPart.includes('your goal')) {
    return (
      <QuickSelectGroup
        label="goal"
        options={GOAL_OPTIONS}
        onSelect={onSelect}
        isLoading={isLoading}
      />
    );
  }

  // Detect target audience question
  if (questionPart.includes('audience') || questionPart.includes('target') || questionPart.includes('customer') || questionPart.includes('who')) {
    return (
      <QuickSelectGroup
        label="audience"
        options={AUDIENCE_OPTIONS}
        onSelect={onSelect}
        isLoading={isLoading}
      />
    );
  }

  return null;
}
