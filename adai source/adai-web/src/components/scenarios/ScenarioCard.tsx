'use client';

import { useState } from 'react';
import type { Scenario } from '@/lib/types';

interface ScenarioCardProps {
  scenario: Scenario;
  isSelected: boolean;
  onSelect: (scenario: Scenario) => void;
}

export function ScenarioCard({ scenario, isSelected, onSelect }: ScenarioCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const wordCount = scenario.script.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div
      onClick={() => onSelect(scenario)}
      className={`
        rounded-xl border-2 p-5 transition-all cursor-pointer
        ${
          isSelected
            ? 'border-blue-500 bg-blue-50 shadow-lg ring-2 ring-blue-200'
            : 'border-gray-200 bg-white hover:border-blue-300 hover:shadow-md'
        }
      `}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <h3 className="text-base font-semibold text-gray-900 pr-2">{scenario.title}</h3>
        <span
          className={`
            px-2 py-0.5 text-xs font-medium rounded-full flex-shrink-0
            ${isSelected ? 'bg-blue-200 text-blue-800' : 'bg-gray-100 text-gray-600'}
          `}
        >
          Ad Script #{scenario.id}
        </span>
      </div>

      {/* Concept Overview */}
      <p className="text-sm text-gray-600 mb-4">{scenario.conceptOverview}</p>

      {/* Hook */}
      <div className="mb-4">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Hook</span>
        <p className="text-sm text-gray-800 italic mt-1">&ldquo;{scenario.hook}&rdquo;</p>
      </div>

      {/* Expandable Script */}
      <div className="mb-4">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(!isExpanded);
          }}
          className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 transition-colors"
        >
          {isExpanded ? 'Hide' : 'Show'} Full Script
          <svg
            className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {isExpanded && (
          <div className="mt-3 p-4 bg-gray-50 rounded-lg border">
            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
              {scenario.script}
            </p>
            <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
              <span>{wordCount} words</span>
              <span
                className={`
                  px-2 py-0.5 rounded
                  ${wordCount >= 80 && wordCount <= 120 ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}
                `}
              >
                {wordCount >= 80 && wordCount <= 120 ? 'Good length' : 'Review length'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* CTA */}
      <div className="pt-3 border-t">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Call-to-Action</span>
        <p className="text-sm text-gray-800 mt-1">{scenario.cta}</p>
      </div>

      {/* Selection indicator */}
      {isSelected && (
        <div className="mt-4 pt-3 border-t border-blue-200">
          <div className="flex items-center gap-2 text-blue-700">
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
