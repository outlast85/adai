'use client';

import { useState } from 'react';

// THEME B: Clean Corporate Enterprise Demo
export default function DemoThemeB() {
  const [selectedScenario, setSelectedScenario] = useState<number | null>(null);
  const [currentStep, setCurrentStep] = useState(4);

  const steps = [
    { num: 1, label: 'Discovery', completed: true },
    { num: 2, label: 'Brief Review', completed: true },
    { num: 3, label: 'Upload Assets', completed: true },
    { num: 4, label: 'Select Scenario', completed: false, active: true },
    { num: 5, label: 'Production', completed: false },
    { num: 6, label: 'Generate Video', completed: false },
  ];

  const scenarios = [
    {
      id: 1,
      title: 'The Timeless Moment',
      hook: 'A single water droplet falls in slow motion...',
      concept: 'Luxury and precision meet in a cinematic journey through time itself. Perfect for premium brand positioning.',
      platform: 'Instagram / YouTube',
      duration: '15 sec',
      style: 'Cinematic',
    },
    {
      id: 2,
      title: 'Legacy of Excellence',
      hook: 'Hands craft, generations perfect...',
      concept: 'Heritage craftsmanship meets modern sophistication. Emphasizes tradition and quality.',
      platform: 'LinkedIn / Premium Display',
      duration: '30 sec',
      style: 'Documentary',
    },
    {
      id: 3,
      title: 'Beyond Time',
      hook: 'Success doesn\'t wait...',
      concept: 'For those who make every second count. Dynamic, fast-paced with modern appeal.',
      platform: 'YouTube / Connected TV',
      duration: '15 sec',
      style: 'Dynamic',
    },
  ];

  const briefData = {
    brand: 'Chronos',
    product: 'Luxury Timepieces',
    industry: 'Fashion & Accessories',
    goal: 'Brand Awareness',
    audience: 'Affluent Professionals 35-55',
  };

  return (
    <div className="min-h-screen bg-slate-50" style={{ fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <style jsx global>{`
        .corp-blue { color: #2563eb; }
        .corp-blue-bg { background: #2563eb; }
        .corp-blue-50 { background: #eff6ff; }
        .corp-border { border-color: #e2e8f0; }

        .card-hover:hover {
          border-color: #3b82f6;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }

        .card-selected {
          border-color: #2563eb !important;
          background: #eff6ff !important;
        }

        .btn-primary {
          background: #2563eb;
          color: white;
        }
        .btn-primary:hover {
          background: #1d4ed8;
        }
        .btn-primary:disabled {
          background: #cbd5e1;
          cursor: not-allowed;
        }
      `}</style>

      {/* Top Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
                <span className="text-white font-bold text-lg">A</span>
              </div>
              <div>
                <span className="text-xl font-bold text-slate-900">Dobidy</span>
                <span className="text-xl font-bold text-blue-600"> Studio</span>
              </div>
            </div>

            {/* Progress Steps - Horizontal */}
            <nav className="hidden lg:flex items-center">
              {steps.map((step, idx) => (
                <div key={step.num} className="flex items-center">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold
                      ${step.completed ? 'bg-emerald-500 text-white' :
                        step.active ? 'bg-blue-600 text-white' :
                        'bg-slate-200 text-slate-500'}`}>
                      {step.completed ? (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : step.num}
                    </div>
                    <span className={`text-sm font-medium hidden xl:block
                      ${step.active ? 'text-blue-600' : step.completed ? 'text-slate-700' : 'text-slate-400'}`}>
                      {step.label}
                    </span>
                  </div>
                  {idx < steps.length - 1 && (
                    <div className={`w-8 xl:w-12 h-0.5 mx-2
                      ${step.completed ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                  )}
                </div>
              ))}
            </nav>

            {/* Project Info */}
            <div className="flex items-center gap-4">
              <span className="px-3 py-1.5 rounded-md bg-slate-100 text-sm font-medium text-slate-700">
                {briefData.brand}
              </span>
              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                <span className="text-blue-600 font-medium text-sm">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 py-10">
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
            <span>Step 4 of 6</span>
            <span className="text-slate-300">|</span>
            <span>Scenario Selection</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">
            Select Your Ad Scenario
          </h1>
          <p className="text-slate-600">
            Choose the creative direction that best aligns with your campaign goals
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column - Scenarios */}
          <div className="lg:col-span-2 space-y-4">
            {scenarios.map((scenario) => (
              <button
                key={scenario.id}
                onClick={() => setSelectedScenario(scenario.id)}
                className={`w-full bg-white border-2 rounded-lg p-6 text-left transition-all duration-200 card-hover
                  ${selectedScenario === scenario.id ? 'card-selected' : 'border-slate-200'}`}
              >
                <div className="flex items-start gap-5">
                  {/* Number */}
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center text-lg font-bold shrink-0
                    ${selectedScenario === scenario.id ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600'}`}>
                    {scenario.id}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-semibold text-slate-900">{scenario.title}</h3>
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center
                        ${selectedScenario === scenario.id ? 'border-blue-600 bg-blue-600' : 'border-slate-300'}`}>
                        {selectedScenario === scenario.id && (
                          <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                    </div>

                    <p className="text-blue-600 text-sm mb-2 font-medium">"{scenario.hook}"</p>
                    <p className="text-slate-600 text-sm mb-4">{scenario.concept}</p>

                    {/* Tags */}
                    <div className="flex flex-wrap gap-2">
                      <span className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 text-slate-600">
                        {scenario.platform}
                      </span>
                      <span className="px-2.5 py-1 rounded text-xs font-medium bg-blue-50 text-blue-600">
                        {scenario.duration}
                      </span>
                      <span className="px-2.5 py-1 rounded text-xs font-medium bg-emerald-50 text-emerald-600">
                        {scenario.style}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            ))}

            {/* Regenerate */}
            <button className="w-full py-4 border-2 border-dashed border-slate-300 rounded-lg text-slate-500 hover:text-blue-600 hover:border-blue-300 transition-colors flex items-center justify-center gap-2">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Generate New Scenarios
            </button>
          </div>

          {/* Right Column - Brief Summary */}
          <div className="space-y-6">
            {/* Brief Card */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50">
                <h2 className="font-semibold text-slate-900">Creative Brief</h2>
              </div>
              <div className="p-5 space-y-4">
                {Object.entries(briefData).map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </dt>
                    <dd className="text-sm font-medium text-slate-900">{value}</dd>
                  </div>
                ))}
              </div>
            </div>

            {/* Tips Card */}
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-5">
              <div className="flex gap-3">
                <div className="shrink-0">
                  <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-medium text-blue-900 mb-1">Selection Tip</h3>
                  <p className="text-sm text-blue-700">
                    Choose based on your target platform and campaign goals. Each scenario is optimized for different audience engagement patterns.
                  </p>
                </div>
              </div>
            </div>

            {/* Assets Preview */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">Uploaded Assets</h2>
                <span className="text-xs text-slate-500">2 files</span>
              </div>
              <div className="p-4 grid grid-cols-2 gap-3">
                <div className="aspect-square rounded-lg bg-slate-100 flex items-center justify-center">
                  <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div className="aspect-square rounded-lg bg-slate-100 flex items-center justify-center">
                  <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Action Bar */}
      <footer className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 py-4 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <button className="px-5 py-2.5 text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-2 font-medium">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>

          <div className="flex items-center gap-4">
            <p className="text-sm text-slate-500">
              {selectedScenario ? `Scenario ${selectedScenario} selected` : 'Select a scenario to continue'}
            </p>
            <button
              disabled={!selectedScenario}
              className={`px-6 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2
                ${selectedScenario
                  ? 'btn-primary'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
            >
              Continue to Production
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
