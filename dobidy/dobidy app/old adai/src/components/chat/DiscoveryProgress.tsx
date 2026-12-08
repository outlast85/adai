'use client';

import type { ConversationStage, DiscoveryData } from '@/lib/types';

interface DiscoveryProgressProps {
  stage: ConversationStage;
  discoveryData: DiscoveryData;
  onStartOver?: () => void;
}

const STAGES = [
  { id: 'discovery', label: 'Discovery', description: 'Gathering brand info' },
  { id: 'brief-review', label: 'Creative Brief', description: 'Review & confirm' },
  { id: 'image-upload', label: 'Visual Assets', description: 'Add images (optional)' },
  { id: 'scenario-generation', label: 'Ideation', description: 'Generating ad scripts' },
  { id: 'scenario-selection', label: 'Selection', description: 'Choose your ad script' },
  { id: 'production-generation', label: 'Production', description: 'Creating prompt' },
  { id: 'complete', label: 'Complete', description: 'Ready to export' },
];

export function DiscoveryProgress({ stage, discoveryData, onStartOver }: DiscoveryProgressProps) {
  const currentIndex = STAGES.findIndex((s) => s.id === stage);

  const handleStartOver = () => {
    if (window.confirm('Are you sure you want to start over? All progress will be lost.')) {
      onStartOver?.();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">ADAI</h2>
        <p className="text-sm text-gray-500">Video Ad Creator</p>
      </div>

      {/* Stage Indicators */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-gray-700">Progress</h3>
        {STAGES.map((s, index) => (
          <div key={s.id} className="flex items-start gap-3">
            <div
              className={`
                w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0
                ${
                  index < currentIndex
                    ? 'bg-green-500 text-white'
                    : index === currentIndex
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-200 text-gray-500'
                }
              `}
            >
              {index < currentIndex ? (
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                index + 1
              )}
            </div>
            <div className="min-w-0">
              <p
                className={`text-sm font-medium ${
                  index <= currentIndex ? 'text-gray-900' : 'text-gray-400'
                }`}
              >
                {s.label}
              </p>
              <p className="text-xs text-gray-500 truncate">{s.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Collected Data Summary */}
      {Object.keys(discoveryData).length > 0 && (
        <div className="pt-4 border-t">
          <h3 className="text-sm font-medium text-gray-700 mb-3">Collected Info</h3>
          <div className="space-y-2 text-xs">
            {discoveryData.brandName && (
              <div className="flex gap-1">
                <span className="text-gray-500">Brand:</span>
                <span className="text-gray-900 font-medium">{discoveryData.brandName}</span>
              </div>
            )}
            {discoveryData.product && (
              <div className="flex gap-1">
                <span className="text-gray-500">Product:</span>
                <span className="text-gray-900 font-medium">{discoveryData.product}</span>
              </div>
            )}
            {discoveryData.industry && (
              <div className="flex gap-1">
                <span className="text-gray-500">Industry:</span>
                <span className="text-gray-900">{discoveryData.industry}</span>
              </div>
            )}
            {discoveryData.targetAudience && (
              <div className="flex gap-1">
                <span className="text-gray-500">Audience:</span>
                <span className="text-gray-900">{discoveryData.targetAudience}</span>
              </div>
            )}
            {discoveryData.platform && (
              <div className="flex gap-1">
                <span className="text-gray-500">Platform:</span>
                <span className="text-gray-900">{discoveryData.platform}</span>
              </div>
            )}
            {discoveryData.tone && (
              <div className="flex gap-1">
                <span className="text-gray-500">Tone:</span>
                <span className="text-gray-900">{discoveryData.tone}</span>
              </div>
            )}
            {discoveryData.marketingGoal && (
              <div className="flex gap-1">
                <span className="text-gray-500">Goal:</span>
                <span className="text-gray-900">{discoveryData.marketingGoal}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Start Over Link */}
      {onStartOver && (
        <div className="pt-4 border-t">
          <button
            onClick={handleStartOver}
            className="text-sm text-gray-500 hover:text-red-600 transition-colors"
          >
            Start Over
          </button>
        </div>
      )}
    </div>
  );
}
