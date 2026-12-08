'use client';

import { useState } from 'react';

// THEME A: Dark Cinema Premium - Video Generation Page
export default function DemoThemeAVideo() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [videoReady, setVideoReady] = useState(true);
  const [selectedCamera, setSelectedCamera] = useState('zoom-in');
  const [creativity, setCreativity] = useState(0.5);

  const cameraOptions = [
    { id: 'static', label: 'Static', icon: '◼' },
    { id: 'zoom-in', label: 'Zoom In', icon: '⊕' },
    { id: 'zoom-out', label: 'Zoom Out', icon: '⊖' },
    { id: 'pan-left', label: 'Pan Left', icon: '←' },
    { id: 'pan-right', label: 'Pan Right', icon: '→' },
  ];

  return (
    <div className="min-h-screen" style={{
      background: 'linear-gradient(135deg, #0a0a0f 0%, #12121a 50%, #0a0a0f 100%)',
      fontFamily: "'Inter', system-ui, sans-serif",
      color: 'white'
    }}>
      <style jsx global>{`
        .gold-gradient { background: linear-gradient(135deg, #d4a853 0%, #f59e0b 50%, #d4a853 100%); }
        .gold-text {
          background: linear-gradient(135deg, #d4a853 0%, #f59e0b 50%, #e8c87a 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .glass-card {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .video-glow {
          box-shadow: 0 0 80px rgba(212, 168, 83, 0.15), 0 0 40px rgba(0, 0, 0, 0.5);
        }
        .slider-gold::-webkit-slider-thumb {
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: linear-gradient(135deg, #d4a853, #f59e0b);
          cursor: pointer;
          box-shadow: 0 0 10px rgba(212, 168, 83, 0.5);
        }
        .slider-gold::-webkit-slider-runnable-track {
          height: 6px;
          background: #27272a;
          border-radius: 3px;
        }
      `}</style>

      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="w-72 border-r border-white/10 p-8 flex flex-col" style={{ background: '#0d0d14' }}>
          <div className="mb-12">
            <h1 className="text-3xl font-bold tracking-tight gold-text">Dobidy</h1>
            <p className="text-sm text-zinc-500 mt-1">Studio Pro</p>
          </div>

          {/* Steps */}
          <nav className="flex-1">
            {[
              { num: 1, label: 'Discovery', done: true },
              { num: 2, label: 'Brief', done: true },
              { num: 3, label: 'Assets', done: true },
              { num: 4, label: 'Scenarios', done: true },
              { num: 5, label: 'Production', done: true },
              { num: 6, label: 'Video', active: true },
            ].map((step, idx) => (
              <div key={step.num} className="relative">
                <div className={`flex items-center gap-4 px-4 py-3 rounded-xl ${step.active ? 'bg-white/5' : ''}`}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold
                    ${step.done ? 'gold-gradient text-black' :
                      step.active ? 'border-2 border-amber-500 text-amber-500' :
                      'bg-zinc-800 text-zinc-500'}`}>
                    {step.done ? '✓' : step.num}
                  </div>
                  <span className={`text-sm font-medium ${step.done ? 'text-amber-500' : step.active ? 'text-white' : 'text-zinc-500'}`}>
                    {step.label}
                  </span>
                </div>
                {idx < 5 && <div className={`absolute left-9 top-14 w-0.5 h-4 ${step.done ? 'bg-gradient-to-b from-amber-500 to-amber-500/30' : 'bg-zinc-800'}`} />}
              </div>
            ))}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-8 overflow-auto">
          <div className="max-w-5xl mx-auto">
            {/* Header */}
            <header className="mb-8">
              <div className="flex items-center gap-3 mb-3">
                <span className="px-3 py-1 text-xs font-medium rounded-full bg-green-500/10 text-green-400 border border-green-500/20">
                  Final Step
                </span>
                <span className="px-3 py-1 text-xs font-medium rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
                  Chronos
                </span>
              </div>
              <h1 className="text-4xl font-bold text-white tracking-tight mb-3">
                Your <span className="gold-text">Masterpiece</span>
              </h1>
              <p className="text-zinc-400 text-lg">Preview, customize, and download your AI-generated video</p>
            </header>

            {/* Video Player */}
            <div className="glass-card rounded-2xl overflow-hidden video-glow mb-8">
              {/* Video Area */}
              <div className="aspect-video bg-black relative">
                {videoReady ? (
                  <>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center">
                        <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-sm cursor-pointer hover:bg-white/20 transition-all group">
                          <svg className="w-12 h-12 text-white ml-1 group-hover:scale-110 transition-transform" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </div>
                        <p className="text-zinc-400 text-sm">Click to play preview</p>
                      </div>
                    </div>
                    {/* Gradient Overlays */}
                    <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/80 to-transparent" />
                  </>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <div className="w-16 h-16 border-4 border-zinc-700 border-t-amber-500 rounded-full animate-spin mx-auto mb-4" />
                      <p className="text-white font-medium">Generating your video...</p>
                      <p className="text-zinc-500 text-sm mt-1">This may take a few moments</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Controls Bar */}
              <div className="p-6 border-t border-white/10" style={{ background: 'rgba(12, 12, 18, 0.9)' }}>
                {/* Progress */}
                <div className="mb-4">
                  <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full gold-gradient w-0" style={{ width: '0%' }} />
                  </div>
                  <div className="flex justify-between text-xs text-zinc-500 mt-2">
                    <span>0:00</span>
                    <span>0:15</span>
                  </div>
                </div>

                {/* Buttons */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button className="w-12 h-12 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-all">
                      <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </button>
                    <button className="text-zinc-400 hover:text-white transition-colors">
                      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      </svg>
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <button className="px-5 py-2.5 rounded-xl border border-white/10 text-zinc-400 hover:text-white hover:border-white/20 transition-all flex items-center gap-2">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Regenerate
                    </button>
                    <button className="gold-gradient text-black font-semibold px-6 py-2.5 rounded-xl hover:shadow-lg hover:shadow-amber-500/20 transition-all flex items-center gap-2">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Download MP4
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Options Panel */}
            <div className="grid md:grid-cols-2 gap-6">
              {/* Camera Movement */}
              <div className="glass-card rounded-2xl p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Camera Movement</h3>
                <div className="grid grid-cols-5 gap-2">
                  {cameraOptions.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setSelectedCamera(option.id)}
                      className={`p-3 rounded-xl text-center transition-all ${
                        selectedCamera === option.id
                          ? 'gold-gradient text-black'
                          : 'bg-zinc-800/50 text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      <span className="text-lg mb-1 block">{option.icon}</span>
                      <span className="text-xs">{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Creativity */}
              <div className="glass-card rounded-2xl p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Creativity Level</h3>
                <div className="space-y-4">
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={creativity}
                    onChange={(e) => setCreativity(parseFloat(e.target.value))}
                    className="w-full slider-gold appearance-none bg-transparent cursor-pointer"
                  />
                  <div className="flex justify-between text-xs text-zinc-500">
                    <span>Conservative</span>
                    <span className="text-amber-500 font-medium">{Math.round(creativity * 100)}%</span>
                    <span>Creative</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Production Prompt */}
            <div className="glass-card rounded-2xl p-6 mt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Production Prompt</h3>
                <span className="text-xs text-zinc-500">1,247 / 1,700 characters</span>
              </div>
              <p className="text-zinc-400 text-sm leading-relaxed">
                A cinematic luxury watch advertisement opens with a single water droplet falling in extreme slow motion onto a pristine sapphire crystal surface. The titanium Chronos timepiece rotates elegantly, catching dramatic studio lighting that highlights its Swiss craftsmanship. Camera slowly zooms in to reveal intricate dial details and hand-polished finishes. Rich, warm tones dominate with subtle lens flares. The scene conveys exclusivity, precision, and timeless elegance for affluent professionals who value exceptional quality.
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
