'use client';

import { useState } from 'react';
import type { Scenario } from '@/lib/types';
import { ScenarioCard } from './ScenarioCard';

interface ScenarioCardGridProps {
  scenarios: Scenario[];
  selectedScenario: Scenario | null;
  onSelect: (scenario: Scenario) => void;
  onConfirm: () => void;
  onRequestRevision: (feedback: string) => void;
  isLoading?: boolean;
}

export function ScenarioCardGrid({
  scenarios,
  selectedScenario,
  onSelect,
  onConfirm,
  onRequestRevision,
  isLoading = false,
}: ScenarioCardGridProps) {
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handleSubmitFeedback = () => {
    if (feedback.trim()) {
      onRequestRevision(feedback.trim());
      setFeedback('');
      setShowFeedback(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Choose Your Ad Script</h3>
        <span className="text-sm text-gray-500">{scenarios.length} options</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {scenarios.map((scenario) => (
          <ScenarioCard
            key={scenario.id}
            scenario={scenario}
            isSelected={selectedScenario?.id === scenario.id}
            onSelect={onSelect}
          />
        ))}
      </div>

      {/* Action buttons */}
      <div className="flex flex-col items-center gap-3 pt-4">
        {selectedScenario && (
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className="px-8 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Continue with &ldquo;{selectedScenario.title}&rdquo;
          </button>
        )}

        {!showFeedback ? (
          <button
            onClick={() => setShowFeedback(true)}
            disabled={isLoading}
            className="text-sm text-gray-500 hover:text-gray-700 underline disabled:opacity-50"
          >
            None of these work? Request different scenarios
          </button>
        ) : (
          <div className="w-full max-w-lg space-y-3">
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Tell us what you'd like different (e.g., 'Make it more humorous', 'Focus on the price point', 'Try a testimonial format')"
              className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              disabled={isLoading}
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => {
                  setShowFeedback(false);
                  setFeedback('');
                }}
                disabled={isLoading}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitFeedback}
                disabled={isLoading || !feedback.trim()}
                className="px-4 py-2 text-sm bg-gray-800 text-white rounded-lg hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Generating...' : 'Generate New Scenarios'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
