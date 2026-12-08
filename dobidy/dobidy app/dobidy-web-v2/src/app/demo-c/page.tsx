'use client';

import { useState } from 'react';

// THEME C: Studio Neon - Dark with Pink/Magenta accents
export default function DemoThemeC() {
  const [selectedScenario, setSelectedScenario] = useState<number | null>(null);

  const scenarios = [
    {
      id: 1,
      title: 'The Timeless Moment',
      hook: 'A single water droplet falls in slow motion...',
      concept: 'Luxury and precision meet in a cinematic journey through time itself.',
      platform: 'Instagram / YouTube',
      duration: '15s',
    },
    {
      id: 2,
      title: 'Legacy of Excellence',
      hook: 'Hands craft, generations perfect...',
      concept: 'Heritage craftsmanship meets modern sophistication in every detail.',
      platform: 'LinkedIn / Premium Display',
      duration: '30s',
    },
    {
      id: 3,
      title: 'Beyond Time',
      hook: 'Success doesn\'t wait...',
      concept: 'For those who make every second count.',
      platform: 'YouTube / Connected TV',
      duration: '15s',
    },
  ];

  const steps = [
    { num: 1, label: 'Discovery', done: true },
    { num: 2, label: 'Brief', done: true },
    { num: 3, label: 'Assets', done: true },
    { num: 4, label: 'Scenarios', active: true },
    { num: 5, label: 'Production', done: false },
    { num: 6, label: 'Video', done: false },
  ];

  return (
    <div className="min-h-screen flex" style={{
      background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16162a 100%)',
      fontFamily: "'Inter', system-ui, sans-serif",
      color: '#ffffff'
    }}>
      <style jsx global>{`
        .neon-pink { color: #ec4899; }
        .neon-pink-bg { background: #ec4899; }
        .neon-gradient { background: linear-gradient(135deg, #ec4899 0%, #d946ef 100%); }
        .neon-border { border-color: rgba(236, 72, 153, 0.3); }

        .card-neon {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          transition: all 0.3s ease;
        }
        .card-neon:hover {
          border-color: rgba(236, 72, 153, 0.4);
          background: rgba(236, 72, 153, 0.05);
        }
        .card-neon.selected {
          border-color: #ec4899;
          background: rgba(236, 72, 153, 0.1);
          box-shadow: 0 0 30px rgba(236, 72, 153, 0.15);
        }

        .btn-neon {
          background: linear-gradient(135deg, #ec4899 0%, #d946ef 100%);
          color: white;
          font-weight: 600;
          border: none;
          transition: all 0.3s ease;
        }
        .btn-neon:hover {
          box-shadow: 0 0 25px rgba(236, 72, 153, 0.4);
          transform: translateY(-1px);
        }
        .btn-neon:disabled {
          background: #374151;
          box-shadow: none;
          transform: none;
        }

        .checkbox-neon {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: 2px solid #4b5563;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
        }
        .checkbox-neon.checked {
          border-color: #ec4899;
          background: #ec4899;
        }

        .sidebar-item {
          padding: 12px 16px;
          border-radius: 12px;
          transition: all 0.2s ease;
        }
        .sidebar-item:hover {
          background: rgba(255, 255, 255, 0.05);
        }
        .sidebar-item.active {
          background: rgba(236, 72, 153, 0.1);
          border-left: 3px solid #ec4899;
        }

        .neon-scrollbar::-webkit-scrollbar { width: 6px; }
        .neon-scrollbar::-webkit-scrollbar-track { background: #1a1a2e; }
        .neon-scrollbar::-webkit-scrollbar-thumb { background: #4b5563; border-radius: 3px; }
        .neon-scrollbar::-webkit-scrollbar-thumb:hover { background: #6b7280; }
      `}</style>

      {/* Left Sidebar */}
      <aside className="w-72 border-r border-white/10 flex flex-col" style={{ background: '#12121f' }}>
        {/* Logo */}
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl neon-gradient flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Studio</h1>
              <p className="text-xs text-gray-500">AI Video Generation</p>
            </div>
          </div>
        </div>

        {/* Navigation Steps */}
        <div className="p-4 flex-1 overflow-auto neon-scrollbar">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 px-2">Progress</p>
          <nav className="space-y-1">
            {steps.map((step) => (
              <div
                key={step.num}
                className={`sidebar-item flex items-center gap-3 cursor-pointer
                  ${step.active ? 'active' : ''}`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-semibold
                  ${step.done ? 'neon-gradient text-white' :
                    step.active ? 'border-2 border-pink-500 text-pink-500' :
                    'bg-gray-800 text-gray-500'}`}>
                  {step.done ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : step.num}
                </div>
                <span className={`text-sm font-medium
                  ${step.done ? 'text-pink-400' : step.active ? 'text-white' : 'text-gray-500'}`}>
                  {step.label}
                </span>
              </div>
            ))}
          </nav>
        </div>

        {/* Project Info */}
        <div className="p-4 border-t border-white/10">
          <div className="card-neon rounded-xl p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Current Project</p>
            <p className="text-white font-semibold">Chronos Campaign</p>
            <p className="text-xs text-gray-400 mt-1">Luxury Timepieces</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {/* Top Bar */}
        <header className="px-8 py-5 border-b border-white/10 flex items-center justify-between" style={{ background: 'rgba(18, 18, 31, 0.8)' }}>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-pink-500/10 text-pink-400 border border-pink-500/20">
                Step 4 of 6
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white">Select Scenario</h1>
          </div>
          <div className="flex items-center gap-3">
            <button className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:border-white/20 transition-all flex items-center gap-2 text-sm">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Regenerate
            </button>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-auto p-8 neon-scrollbar">
          <div className="max-w-4xl mx-auto">
            {/* Scenario Cards */}
            <div className="space-y-4 mb-8">
              {scenarios.map((scenario) => (
                <button
                  key={scenario.id}
                  onClick={() => setSelectedScenario(scenario.id)}
                  className={`w-full card-neon rounded-2xl p-6 text-left ${selectedScenario === scenario.id ? 'selected' : ''}`}
                >
                  <div className="flex items-start gap-5">
                    {/* Checkbox */}
                    <div className={`checkbox-neon shrink-0 mt-1 ${selectedScenario === scenario.id ? 'checked' : ''}`}>
                      {selectedScenario === scenario.id && (
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-lg font-semibold text-white">{scenario.title}</h3>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 text-xs rounded-lg bg-white/5 text-gray-400">
                            {scenario.duration}
                          </span>
                          <span className="px-2.5 py-1 text-xs rounded-lg bg-pink-500/10 text-pink-400">
                            {scenario.platform}
                          </span>
                        </div>
                      </div>
                      <p className="text-pink-400/80 text-sm mb-2 italic">"{scenario.hook}"</p>
                      <p className="text-gray-400 text-sm">{scenario.concept}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Info Card */}
            <div className="card-neon rounded-2xl p-5 mb-8">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-white font-medium mb-1">Pro Tip</h4>
                  <p className="text-gray-400 text-sm">Each scenario is optimized for different platforms and engagement patterns. Choose the one that best matches your campaign goals.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="px-8 py-5 border-t border-white/10 flex items-center justify-between" style={{ background: 'rgba(18, 18, 31, 0.95)' }}>
          <button className="px-5 py-2.5 text-gray-400 hover:text-white transition-colors flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>

          <button
            disabled={!selectedScenario}
            className={`btn-neon px-8 py-3 rounded-xl flex items-center gap-2 ${!selectedScenario ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Continue to Production
          </button>
        </div>
      </main>
    </div>
  );
}
