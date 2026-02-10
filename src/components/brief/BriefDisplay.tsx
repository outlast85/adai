'use client';

import type { CreativeBrief } from '@/lib/types';

interface BriefDisplayProps {
  brief: CreativeBrief;
}

const FIELD_LABELS: Record<keyof Omit<CreativeBrief, 'additionalNotes'>, string> = {
  marketingGoal: 'Marketing Goal',
  brandName: 'Brand',
  product: 'Product/Service',
  industry: 'Industry',
  targetAudience: 'Target Audience',
  platform: 'Platform',
  tone: 'Tone/Style',
};

export function BriefDisplay({ brief }: BriefDisplayProps) {
  return (
    <div className="bg-white/5 rounded-xl p-6 border border-white/10 backdrop-blur-sm">
      <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
        <svg className="w-5 h-5 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        Creative Brief
      </h3>

      <dl className="space-y-3">
        {Object.entries(FIELD_LABELS).map(([key, label]) => (
          <div key={key} className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
            <dt className="text-sm font-medium text-gray-500">{label}</dt>
            <dd className="col-span-2 text-sm text-gray-300">
              {brief[key as keyof CreativeBrief] || '—'}
            </dd>
          </div>
        ))}

        {brief.additionalNotes && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
            <dt className="text-sm font-medium text-gray-500">Additional Notes</dt>
            <dd className="col-span-2 text-sm text-gray-300">{brief.additionalNotes}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
