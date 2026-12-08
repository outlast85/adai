'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useWizardStore, useStoreHydrated } from '@/store/wizard-store';
import { BriefDisplay } from '@/components/brief/BriefDisplay';
import { Navigation } from '@/components/wizard/Navigation';

export default function BriefPage() {
  const router = useRouter();
  const hasHydrated = useStoreHydrated();
  const { setCurrentStep, creativeBrief, briefApproved, setBriefApproved } = useWizardStore();

  useEffect(() => {
    setCurrentStep(2);
  }, [setCurrentStep]);

  // Redirect if no brief (wait for hydration)
  useEffect(() => {
    if (hasHydrated && !creativeBrief) {
      router.replace('/step/1');
    }
  }, [hasHydrated, creativeBrief, router]);

  if (!hasHydrated || !creativeBrief) {
    return null;
  }

  const handleApprove = () => {
    setBriefApproved(true);
  };

  const handleRequestChanges = () => {
    // Go back to discovery to make changes
    router.replace('/step/1');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">Review Creative Brief</h2>
        <p className="text-gray-400">
          Review your Creative Brief and approve it to continue to scenario generation.
        </p>
      </div>

      <BriefDisplay brief={creativeBrief} />

      {!briefApproved ? (
        <div className="flex gap-4">
          <button
            onClick={handleApprove}
            className="flex-1 bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white px-6 py-3 rounded-lg font-medium hover:from-pink-600 hover:to-fuchsia-600 transition-colors"
          >
            Approve Brief
          </button>
          <button
            onClick={handleRequestChanges}
            className="px-6 py-3 border border-white/20 rounded-lg font-medium text-gray-300 hover:bg-white/10 transition-colors"
          >
            Make Changes
          </button>
        </div>
      ) : (
        <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-green-400">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span className="font-medium">Brief Approved!</span>
          </div>
          <p className="text-green-400 text-sm mt-1">
            You can now proceed to upload images or generate scenarios.
          </p>
        </div>
      )}

      <Navigation nextDisabled={!briefApproved} />
    </div>
  );
}
