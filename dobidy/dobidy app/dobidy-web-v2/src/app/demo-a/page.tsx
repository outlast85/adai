'use client';

import { useState } from 'react';

// THEME A: Dark Cinema Premium Demo
export default function DemoThemeA() {
  const [selectedScenario, setSelectedScenario] = useState<number | null>(null);
  const [currentStep, setCurrentStep] = useState(4);
  const [chatMessages] = useState([
    { role: 'assistant', content: 'Welcome to Dobidy. Tell me about your brand and what you want to achieve with your video ad.' },
    { role: 'user', content: 'We\'re launching a luxury watch brand called Chronos. We want to target affluent professionals aged 35-55.' },
    { role: 'assistant', content: 'Excellent choice. Chronos sounds sophisticated. What\'s the key emotion or message you want viewers to feel when they see your ad?' },
  ]);

  const steps = [
    { num: 1, label: 'Discovery', completed: true },
    { num: 2, label: 'Brief', completed: true },
    { num: 3, label: 'Assets', completed: true },
    { num: 4, label: 'Scenarios', completed: false, active: true },
    { num: 5, label: 'Production', completed: false },
    { num: 6, label: 'Video', completed: false },
  ];

  const scenarios = [
    {
      id: 1,
      title: 'The Timeless Moment',
      hook: 'A single water droplet falls in slow motion...',
      concept: 'Luxury and precision meet in a cinematic journey through time itself.',
      platform: 'Instagram / YouTube',
    },
    {
      id: 2,
      title: 'Legacy of Excellence',
      hook: 'Hands craft, generations perfect...',
      concept: 'Heritage craftsmanship meets modern sophistication in every detail.',
      platform: 'LinkedIn / Premium Display',
    },
    {
      id: 3,
      title: 'Beyond Time',
      hook: 'Success doesn\'t wait...',
      concept: 'For those who make every second count.',
      platform: 'YouTube / Connected TV',
    },
  ];

  return (
    <div className="theme-cinema min-h-screen" style={{
      background: 'linear-gradient(135deg, #0a0a0f 0%, #12121a 50%, #0a0a0f 100%)',
      fontFamily: "'Inter', system-ui, sans-serif"
    }}>
      <style jsx global>{`
        .theme-cinema {
          --cinema-bg-primary: #0a0a0f;
          --cinema-bg-secondary: #12121a;
          --cinema-bg-tertiary: #1a1a24;
          --cinema-gold: #d4a853;
          --cinema-gold-light: #e8c87a;
          --cinema-text-primary: #ffffff;
          --cinema-text-secondary: #a1a1aa;
          --cinema-text-muted: #52525b;
          --cinema-border: rgba(255, 255, 255, 0.1);
        }

        .glass-card {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }

        .gold-gradient {
          background: linear-gradient(135deg, #d4a853 0%, #f59e0b 50%, #d4a853 100%);
        }

        .gold-text {
          background: linear-gradient(135deg, #d4a853 0%, #f59e0b 50%, #e8c87a 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .glow-gold {
          box-shadow: 0 0 40px rgba(212, 168, 83, 0.15);
        }

        .step-line {
          background: linear-gradient(180deg, #d4a853 0%, rgba(212, 168, 83, 0.3) 100%);
        }

        .scenario-hover:hover {
          border-color: rgba(212, 168, 83, 0.4);
          transform: translateY(-4px);
        }

        .scenario-selected {
          border-color: #d4a853 !important;
          box-shadow: 0 0 30px rgba(212, 168, 83, 0.2);
        }

        .cinema-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .cinema-scrollbar::-webkit-scrollbar-track {
          background: #1a1a24;
        }
        .cinema-scrollbar::-webkit-scrollbar-thumb {
          background: #52525b;
          border-radius: 3px;
        }
      `}</style>

      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="w-72 border-r border-white/10 p-8 flex flex-col" style={{ background: '#0d0d14' }}>
          {/* Logo */}
          <div className="mb-12">
            <h1 className="text-3xl font-bold tracking-tight gold-text">Dobidy</h1>
            <p className="text-sm text-zinc-500 mt-1">Studio Pro</p>
          </div>

          {/* Progress Steps */}
          <nav className="flex-1">
            <div className="space-y-1">
              {steps.map((step, idx) => (
                <div key={step.num} className="relative">
                  <div className={`flex items-center gap-4 px-4 py-3 rounded-xl transition-all duration-300
                    ${step.active ? 'bg-white/5' : ''}`}>
                    {/* Step Number */}
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all
                      ${step.completed ? 'gold-gradient text-black' :
                        step.active ? 'border-2 border-amber-500 text-amber-500' :
                        'bg-zinc-800 text-zinc-500'}`}>
                      {step.completed ? (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : step.num}
                    </div>
                    {/* Label */}
                    <span className={`text-sm font-medium
                      ${step.completed ? 'text-amber-500' : step.active ? 'text-white' : 'text-zinc-500'}`}>
                      {step.label}
                    </span>
                  </div>
                  {/* Connector Line */}
                  {idx < steps.length - 1 && (
                    <div className={`absolute left-9 top-14 w-0.5 h-4
                      ${step.completed ? 'step-line' : 'bg-zinc-800'}`} />
                  )}
                </div>
              ))}
            </div>
          </nav>

          {/* Footer */}
          <div className="pt-8 border-t border-white/10">
            <p className="text-xs text-zinc-600">Powered by AI</p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-8 overflow-auto cinema-scrollbar">
          <div className="max-w-5xl mx-auto">
            {/* Header */}
            <header className="mb-10">
              <div className="flex items-center gap-3 mb-3">
                <span className="px-3 py-1 text-xs font-medium rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
                  Step 4 of 6
                </span>
                <span className="px-3 py-1 text-xs font-medium rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  Chronos
                </span>
              </div>
              <h1 className="text-4xl font-bold text-white tracking-tight mb-3">
                Choose Your <span className="gold-text">Vision</span>
              </h1>
              <p className="text-zinc-400 text-lg">
                Select the creative direction that best represents your brand story
              </p>
            </header>

            {/* Scenario Cards */}
            <div className="grid gap-6 mb-10">
              {scenarios.map((scenario) => (
                <button
                  key={scenario.id}
                  onClick={() => setSelectedScenario(scenario.id)}
                  className={`glass-card rounded-2xl p-8 text-left transition-all duration-400 scenario-hover
                    ${selectedScenario === scenario.id ? 'scenario-selected' : 'border-white/10'}`}
                >
                  <div className="flex items-start gap-6">
                    {/* Number Badge */}
                    <div className={`w-14 h-14 rounded-xl flex items-center justify-center text-xl font-bold shrink-0
                      ${selectedScenario === scenario.id ? 'gold-gradient text-black' : 'bg-zinc-800 text-zinc-400'}`}>
                      {scenario.id}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-xl font-semibold text-white">{scenario.title}</h3>
                        <span className="text-xs text-zinc-500 px-3 py-1 rounded-full bg-zinc-800">
                          {scenario.platform}
                        </span>
                      </div>
                      <p className="text-amber-500/80 text-sm mb-3 italic">"{scenario.hook}"</p>
                      <p className="text-zinc-400">{scenario.concept}</p>
                    </div>

                    {/* Selection Indicator */}
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 transition-all
                      ${selectedScenario === scenario.id ? 'border-amber-500 bg-amber-500' : 'border-zinc-600'}`}>
                      {selectedScenario === scenario.id && (
                        <svg className="w-5 h-5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-6 border-t border-white/10">
              <button className="px-6 py-3 text-zinc-400 hover:text-white transition-colors flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back
              </button>

              <div className="flex items-center gap-4">
                <button className="px-6 py-3 rounded-xl border border-white/10 text-zinc-400 hover:text-white hover:border-white/20 transition-all">
                  Regenerate Ideas
                </button>
                <button
                  disabled={!selectedScenario}
                  className={`px-8 py-3 rounded-xl font-semibold uppercase tracking-wide text-sm transition-all flex items-center gap-2
                    ${selectedScenario
                      ? 'gold-gradient text-black hover:shadow-lg hover:shadow-amber-500/20 hover:-translate-y-0.5'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'}`}
                >
                  Continue
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
