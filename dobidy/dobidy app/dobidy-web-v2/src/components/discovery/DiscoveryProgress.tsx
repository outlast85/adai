'use client';

import type { DiscoveryData } from '@/lib/types';
import { countDiscoveryFields, TOTAL_DISCOVERY_FIELDS } from '@/lib/discovery-extractor';

interface DiscoveryProgressProps {
  discoveryData: DiscoveryData;
  onStartOver?: () => void;
}

/**
 * Sidebar component showing discovery progress and collected information.
 * Displays a progress bar and lists all collected discovery data fields.
 */
export function DiscoveryProgress({ discoveryData, onStartOver }: DiscoveryProgressProps) {
  const collectedCount = countDiscoveryFields(discoveryData);
  const progressPercent = Math.round((collectedCount / TOTAL_DISCOVERY_FIELDS) * 100);

  const handleStartOver = () => {
    if (window.confirm('Are you sure you want to start over? All progress will be lost.')) {
      onStartOver?.();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-lg font-semibold text-white">Dobidy</h2>
        <p className="text-sm text-gray-500">Video Ad Creator</p>
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="font-medium text-gray-300">Discovery Progress</span>
          <span className="text-gray-500">{collectedCount}/{TOTAL_DISCOVERY_FIELDS}</span>
        </div>
        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-pink-500 to-fuchsia-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Collected Data Summary */}
      {collectedCount > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-gray-300">Collected Info</h3>
          <div className="space-y-2 text-sm">
            {discoveryData.marketingGoal && (
              <InfoRow label="Marketing Goal" value={discoveryData.marketingGoal} highlight />
            )}
            {discoveryData.industry && (
              <InfoRow label="Industry" value={discoveryData.industry} />
            )}
            {discoveryData.brandName && (
              <InfoRow label="Brand" value={discoveryData.brandName} />
            )}
            {discoveryData.product && (
              <InfoRow label="Product" value={discoveryData.product} />
            )}
            {discoveryData.targetAudience && (
              <InfoRow label="Audience" value={discoveryData.targetAudience} />
            )}
            {discoveryData.platform && (
              <InfoRow label="Platform" value={discoveryData.platform} highlight />
            )}
            {discoveryData.tone && (
              <InfoRow label="Tone" value={discoveryData.tone} highlight />
            )}
          </div>
        </div>
      )}

      {/* Empty State */}
      {collectedCount === 0 && (
        <div className="text-center py-4 text-gray-500 text-sm">
          <p>Start chatting with Abil to collect your brand information.</p>
        </div>
      )}

      {/* Start Over */}
      {onStartOver && (
        <div className="pt-4 border-t border-white/10">
          <button
            onClick={handleStartOver}
            className="text-sm text-gray-500 hover:text-red-400 transition-colors"
          >
            Start Over
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Individual info row in the collected data summary
 */
function InfoRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex gap-2">
      <span className="text-gray-500 flex-shrink-0 w-24">{label}:</span>
      <span
        className={`text-gray-300 truncate ${
          highlight ? 'font-medium text-pink-400' : ''
        }`}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}
