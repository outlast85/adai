'use client';

import { useState } from 'react';

// THEME B: Clean Corporate Enterprise - Video Generation Page
export default function DemoThemeBVideo() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [videoReady, setVideoReady] = useState(true);
  const [selectedCamera, setSelectedCamera] = useState('zoom-in');
  const [creativity, setCreativity] = useState(0.5);
  const [activeTab, setActiveTab] = useState('settings');

  const cameraOptions = [
    { id: 'static', label: 'Static', description: 'No camera movement' },
    { id: 'zoom-in', label: 'Zoom In', description: 'Slowly zoom into subject' },
    { id: 'zoom-out', label: 'Zoom Out', description: 'Pull back from subject' },
    { id: 'pan-left', label: 'Pan Left', description: 'Horizontal pan left' },
    { id: 'pan-right', label: 'Pan Right', description: 'Horizontal pan right' },
  ];

  return (
    <div className="min-h-screen bg-slate-50" style={{ fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <style jsx global>{`
        .corp-blue { color: #2563eb; }
        .corp-blue-bg { background: #2563eb; }
      `}</style>

      {/* Top Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <span className="text-white font-bold">A</span>
            </div>
            <span className="text-lg font-bold text-slate-900">Dobidy <span className="text-blue-600">Studio</span></span>
          </div>

          <div className="hidden md:flex items-center gap-2">
            {[1, 2, 3, 4, 5, 6].map((step) => (
              <div key={step} className="flex items-center">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold
                  ${step < 6 ? 'bg-emerald-500 text-white' : 'bg-blue-600 text-white'}`}>
                  {step < 6 ? '✓' : step}
                </div>
                {step < 6 && <div className={`w-8 h-0.5 mx-1 ${step < 6 ? 'bg-emerald-500' : 'bg-slate-200'}`} />}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="px-3 py-1.5 rounded-md bg-emerald-50 text-emerald-700 text-sm font-medium">
              Final Step
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Page Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 mb-1">Video Generation</h1>
          <p className="text-slate-600">Preview and download your AI-generated video advertisement</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Video Player - Main */}
          <div className="lg:col-span-2 space-y-6">
            {/* Video Card */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              {/* Video Area */}
              <div className="aspect-video bg-slate-900 relative">
                {videoReady ? (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <button className="w-20 h-20 rounded-full bg-white/90 hover:bg-white flex items-center justify-center transition-all shadow-lg group">
                      <svg className="w-8 h-8 text-slate-900 ml-1" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <div className="w-12 h-12 border-3 border-slate-600 border-t-blue-600 rounded-full animate-spin mx-auto mb-3" />
                      <p className="text-white font-medium">Generating video...</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="p-4 border-t border-slate-200">
                {/* Progress Bar */}
                <div className="mb-3">
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: '0%' }} />
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 mt-1">
                    <span>0:00</span>
                    <span>0:15</span>
                  </div>
                </div>

                {/* Control Buttons */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button className="w-10 h-10 rounded-lg bg-blue-600 hover:bg-blue-700 flex items-center justify-center transition-colors">
                      <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </button>
                    <button className="p-2 text-slate-500 hover:text-slate-700 transition-colors">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      </svg>
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors flex items-center gap-2 text-sm font-medium">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Regenerate
                    </button>
                    <button className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm font-medium">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Download MP4
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="border-b border-slate-200">
                <div className="flex">
                  {['settings', 'prompt', 'details'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                        activeTab === tab
                          ? 'border-blue-600 text-blue-600'
                          : 'border-transparent text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5">
                {activeTab === 'settings' && (
                  <div className="space-y-6">
                    {/* Camera Movement */}
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-3">Camera Movement</label>
                      <div className="grid grid-cols-5 gap-2">
                        {cameraOptions.map((option) => (
                          <button
                            key={option.id}
                            onClick={() => setSelectedCamera(option.id)}
                            className={`p-3 rounded-lg text-center transition-all border-2 ${
                              selectedCamera === option.id
                                ? 'border-blue-600 bg-blue-50 text-blue-700'
                                : 'border-slate-200 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            <span className="text-xs font-medium">{option.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Creativity Slider */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <label className="text-sm font-medium text-slate-700">Creativity Level</label>
                        <span className="text-sm font-medium text-blue-600">{Math.round(creativity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={creativity}
                        onChange={(e) => setCreativity(parseFloat(e.target.value))}
                        className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
                      />
                      <div className="flex justify-between text-xs text-slate-500 mt-1">
                        <span>Conservative</span>
                        <span>Creative</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'prompt' && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-medium text-slate-700">Production Prompt</label>
                      <span className="text-xs text-slate-500">1,247 / 1,700 characters</span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed p-4 bg-slate-50 rounded-lg border border-slate-200">
                      A cinematic luxury watch advertisement opens with a single water droplet falling in extreme slow motion onto a pristine sapphire crystal surface. The titanium Chronos timepiece rotates elegantly, catching dramatic studio lighting that highlights its Swiss craftsmanship. Camera slowly zooms in to reveal intricate dial details and hand-polished finishes. Rich, warm tones dominate with subtle lens flares. The scene conveys exclusivity, precision, and timeless elegance for affluent professionals who value exceptional quality.
                    </p>
                  </div>
                )}

                {activeTab === 'details' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-lg">
                      <dt className="text-xs font-medium text-slate-500 uppercase tracking-wide">Duration</dt>
                      <dd className="text-lg font-semibold text-slate-900 mt-1">15 seconds</dd>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-lg">
                      <dt className="text-xs font-medium text-slate-500 uppercase tracking-wide">Resolution</dt>
                      <dd className="text-lg font-semibold text-slate-900 mt-1">1080p HD</dd>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-lg">
                      <dt className="text-xs font-medium text-slate-500 uppercase tracking-wide">Format</dt>
                      <dd className="text-lg font-semibold text-slate-900 mt-1">MP4 (H.264)</dd>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-lg">
                      <dt className="text-xs font-medium text-slate-500 uppercase tracking-wide">Est. Size</dt>
                      <dd className="text-lg font-semibold text-slate-900 mt-1">~12 MB</dd>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* Brief Summary */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50">
                <h2 className="font-semibold text-slate-900">Project Summary</h2>
              </div>
              <div className="p-5 space-y-4">
                {[
                  { label: 'Brand', value: 'Chronos' },
                  { label: 'Scenario', value: 'The Timeless Moment' },
                  { label: 'Platform', value: 'Instagram / YouTube' },
                  { label: 'Duration', value: '15 seconds' },
                ].map((item) => (
                  <div key={item.label}>
                    <dt className="text-xs font-medium text-slate-500 uppercase tracking-wide">{item.label}</dt>
                    <dd className="text-sm font-medium text-slate-900 mt-0.5">{item.value}</dd>
                  </div>
                ))}
              </div>
            </div>

            {/* Assets Used */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">Assets Used</h2>
                <span className="text-xs text-slate-500">2 images</span>
              </div>
              <div className="p-4 grid grid-cols-2 gap-2">
                <div className="aspect-square rounded-lg bg-slate-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div className="aspect-square rounded-lg bg-slate-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Success Message */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5">
              <div className="flex gap-3">
                <div className="shrink-0">
                  <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-medium text-emerald-900 mb-1">Video Ready</h3>
                  <p className="text-sm text-emerald-700">
                    Your video has been generated successfully and is ready for download.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
