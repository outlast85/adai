'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useWizardStore } from '@/store/wizard-store';
import { ChatInterface } from '@/components/discovery/ChatInterface';
import { DiscoveryProgress } from '@/components/discovery/DiscoveryProgress';
import { Navigation } from '@/components/wizard/Navigation';

export default function DiscoveryPage() {
  const router = useRouter();
  const { setCurrentStep, creativeBrief, discoveryData, resetWizard, error } = useWizardStore();

  useEffect(() => {
    setCurrentStep(1);
  }, [setCurrentStep]);

  const handleStartOver = () => {
    resetWizard();
    router.refresh();
  };

  return (
    <div className="flex gap-8">
      {/* Main Content */}
      <div className="flex-1 space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Discovery</h2>
          <p className="text-gray-400">
            Chat with Abil to discover your brand and create your Creative Brief.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-red-400 text-sm">
            {error}
          </div>
        )}

        <ChatInterface />

        {creativeBrief && (
          <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
            <div className="flex items-center gap-2 text-green-400">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span className="font-medium">Creative Brief detected!</span>
            </div>
            <p className="text-green-400 text-sm mt-1">
              Your brief for &quot;{creativeBrief.brandName}&quot; is ready. Continue to review and approve it.
            </p>
          </div>
        )}

        <Navigation nextDisabled={!creativeBrief} />
      </div>

      {/* Sidebar - Hidden on mobile */}
      <aside className="hidden lg:block w-64 flex-shrink-0">
        <div className="sticky top-8 bg-white/5 backdrop-blur-sm rounded-xl border border-white/10 p-4">
          <DiscoveryProgress
            discoveryData={discoveryData}
            onStartOver={handleStartOver}
          />
        </div>
      </aside>
    </div>
  );
}
