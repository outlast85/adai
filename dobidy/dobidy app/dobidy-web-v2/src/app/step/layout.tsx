'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ProgressBar } from '@/components/wizard/ProgressBar';
import { useWizardStore, useStoreHydrated } from '@/store/wizard-store';

export default function StepLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const hasHydrated = useStoreHydrated();
  const resetWizard = useWizardStore((state) => state.resetWizard);
  const currentStep = useWizardStore((state) => state.currentStep);
  const canNavigateToStep = useWizardStore((state) => state.canNavigateToStep);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // URL guard: redirect if user navigates directly to a step they shouldn't access
  useEffect(() => {
    if (!hasHydrated) return;

    const match = pathname.match(/\/step\/(\d+)/);
    if (!match) return;

    const urlStep = parseInt(match[1], 10);
    if (urlStep >= 1 && urlStep <= 7 && !canNavigateToStep(currentStep, urlStep)) {
      router.replace(`/step/${currentStep}`);
    }
  }, [hasHydrated, pathname, currentStep, canNavigateToStep, router]);

  const handleStartOver = () => {
    if (window.confirm('This will clear all your progress. Are you sure?')) {
      // Reset the in-memory store state
      resetWizard();
      // Also clear localStorage to ensure clean slate on reload
      localStorage.removeItem('wizard-storage');
      // Navigate to step 1
      router.replace('/step/1');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f0f1a] to-[#1a1a2e] flex flex-col md:flex-row">
      {/* Mobile header bar */}
      <header className="flex md:hidden items-center justify-between px-4 py-3 bg-[#12121f] border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-pink-500 to-fuchsia-500 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">A</span>
          </div>
          <h1 className="font-bold text-lg text-white">Dobidy</h1>
        </div>
        <button
          onClick={() => setDrawerOpen(true)}
          className="p-2 text-gray-400 hover:text-white transition-colors"
          aria-label="Open navigation menu"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </header>

      {/* Mobile drawer overlay */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile drawer */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#12121f] border-r border-white/10 flex flex-col transform transition-transform duration-200 ease-in-out md:hidden ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Drawer header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-pink-500 to-fuchsia-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">A</span>
            </div>
            <div>
              <h1 className="font-bold text-xl text-white">Dobidy</h1>
              <p className="text-xs text-gray-500">AI Video Ads</p>
            </div>
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            className="p-1 text-gray-400 hover:text-white transition-colors"
            aria-label="Close navigation menu"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Steps */}
        <nav className="flex-1 p-6" onClick={() => setDrawerOpen(false)}>
          <ProgressBar />
        </nav>

        {/* Start Over Button */}
        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleStartOver}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Start Over
          </button>
        </div>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 bg-[#12121f] border-r border-white/10 flex-col shrink-0">
        {/* Logo */}
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-pink-500 to-fuchsia-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">A</span>
            </div>
            <div>
              <h1 className="font-bold text-xl text-white">Dobidy</h1>
              <p className="text-xs text-gray-500">AI Video Ads</p>
            </div>
          </div>
        </div>

        {/* Steps */}
        <nav className="flex-1 p-6">
          <ProgressBar />
        </nav>

        {/* Start Over Button */}
        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleStartOver}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Start Over
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 overflow-auto">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white/5 backdrop-blur-sm rounded-2xl shadow-lg border border-white/10 p-4 sm:p-6 md:p-8">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
