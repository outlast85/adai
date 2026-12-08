'use client';

import { useState } from 'react';
import type { Scenario } from '@/lib/types';

// Extended type to handle legacy scenarios with old format
interface LegacyScenario {
  script?: string;
  messageFlow?: string;
}

interface ScenarioCardProps {
  scenario: Scenario;
  isSelected: boolean;
  onSelect: (scenario: Scenario) => void;
}

export function ScenarioCard({ scenario, isSelected, onSelect }: ScenarioCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Handle both new format (spokenLine) and legacy format (script)
  const legacy = scenario as unknown as LegacyScenario;
  const isNewFormat = 'spokenLine' in scenario && scenario.spokenLine;
  const spokenText = isNewFormat ? scenario.spokenLine : (legacy.script || '');

  // Word count based on spoken line/script
  const wordCount = spokenText.trim().split(/\s+/).filter(Boolean).length;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(scenario);
    }
  };

  return (
    <div
      role="option"
      tabIndex={0}
      aria-selected={isSelected}
      aria-label={`Scenario ${scenario.id}: ${scenario.title}. ${isSelected ? 'Currently selected.' : 'Press Enter to select.'}`}
      onClick={() => onSelect(scenario)}
      onKeyDown={handleKeyDown}
      className={`
        rounded-xl border-2 p-5 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]
        ${
          isSelected
            ? 'border-pink-500 bg-pink-500/10 shadow-lg shadow-pink-500/20 ring-2 ring-pink-500/30'
            : 'border-white/10 bg-white/5 hover:border-pink-500/50 hover:shadow-md backdrop-blur-sm'
        }
      `}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <h3 className="text-base font-semibold text-white pr-2">{scenario.title}</h3>
        <span
          className={`
            px-2 py-0.5 text-xs font-medium rounded-full flex-shrink-0
            ${isSelected ? 'bg-pink-500/30 text-pink-300' : 'bg-white/10 text-gray-400'}
          `}
        >
          Ad Script #{scenario.id}
        </span>
      </div>

      {/* Concept Overview */}
      <p className="text-sm text-gray-400 mb-4">{scenario.conceptOverview}</p>

      {/* Hook */}
      <div className="mb-4">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Hook (0-2s)</span>
        <p className="text-sm text-gray-300 italic mt-1">&ldquo;{scenario.hook}&rdquo;</p>
      </div>

      {/* Expandable Full Script Details */}
      <div className="mb-4">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(!isExpanded);
          }}
          aria-expanded={isExpanded}
          aria-controls={`script-content-${scenario.id}`}
          aria-label={`${isExpanded ? 'Hide' : 'Show'} full script details for ${scenario.title}`}
          className="flex items-center gap-1 text-sm text-pink-400 hover:text-pink-300 transition-colors focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a] rounded"
        >
          {isExpanded ? 'Hide' : 'Show'} Full Script
          <svg
            className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {isExpanded && (
          <div id={`script-content-${scenario.id}`} className="mt-3 space-y-4">
            {isNewFormat ? (
              <>
                {/* Scene Description - New Format */}
                <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                  <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Scene Description</span>
                  <p className="text-sm text-gray-300 mt-2 leading-relaxed">
                    {scenario.sceneDescription}
                  </p>
                </div>

                {/* Spoken Line - New Format */}
                <div className="p-4 bg-blue-500/10 rounded-lg border border-blue-500/30">
                  <span className="text-xs font-medium text-blue-400 uppercase tracking-wide">Spoken Line</span>
                  <p className="text-sm text-gray-300 mt-2 italic leading-relaxed">
                    &ldquo;{scenario.spokenLine}&rdquo;
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                    <span>{wordCount} words</span>
                    <span
                      className={`
                        px-2 py-0.5 rounded
                        ${wordCount >= 20 && wordCount <= 35 ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}
                      `}
                    >
                      {wordCount >= 20 && wordCount <= 35 ? 'Good length' : 'Review length'}
                    </span>
                  </div>
                </div>

                {/* On-Screen Text - New Format */}
                <div className="p-4 bg-pink-500/10 rounded-lg border border-pink-500/30">
                  <span className="text-xs font-medium text-pink-400 uppercase tracking-wide">On-Screen Text</span>
                  <p className="text-sm text-gray-300 mt-2 font-medium">
                    {scenario.onScreenText}
                  </p>
                </div>
              </>
            ) : (
              /* Legacy Format - Script Only */
              <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Script</span>
                <p className="text-sm text-gray-300 mt-2 whitespace-pre-wrap leading-relaxed">
                  {spokenText}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                  <span>{wordCount} words</span>
                  <span
                    className={`
                      px-2 py-0.5 rounded
                      ${wordCount >= 80 && wordCount <= 120 ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}
                    `}
                  >
                    {wordCount >= 80 && wordCount <= 120 ? 'Good length' : 'Review length'}
                  </span>
                </div>
              </div>
            )}

            {/* Platform Notes - Both Formats */}
            {scenario.platformNotes && (
              <div className="p-3 bg-amber-500/10 rounded-lg border border-amber-500/30">
                <span className="text-xs font-medium text-amber-400 uppercase tracking-wide">Platform Notes</span>
                <p className="text-xs text-gray-400 mt-1">
                  {scenario.platformNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* CTA */}
      <div className="pt-3 border-t border-white/10">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Call-to-Action</span>
        <p className="text-sm text-gray-300 mt-1 font-medium">{scenario.cta}</p>
      </div>

      {/* Selection indicator */}
      {isSelected && (
        <div className="mt-4 pt-3 border-t border-pink-500/30">
          <div className="flex items-center gap-2 text-pink-400">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="text-sm font-medium">Selected</span>
          </div>
        </div>
      )}
    </div>
  );
}
