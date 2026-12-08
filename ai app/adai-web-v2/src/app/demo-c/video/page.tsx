'use client';

import { useState } from 'react';

// THEME C: Studio Neon - Video Generation Page
export default function DemoThemeCVideo() {
  const [selectedCamera, setSelectedCamera] = useState('zoom-in');
  const [creativity, setCreativity] = useState(0.5);
  const [isPlaying, setIsPlaying] = useState(false);

  const cameraOptions = [
    { id: 'static', label: 'Static', icon: '◻' },
    { id: 'zoom-in', label: 'Zoom In', icon: '⊕' },
    { id: 'zoom-out', label: 'Zoom Out', icon: '⊖' },
    { id: 'pan-left', label: 'Pan L', icon: '←' },
    { id: 'pan-right', label: 'Pan R', icon: '→' },
  ];

  const models = [
    { id: 'kling', name: 'Kling AI', provider: 'Kuaishou', active: true },
    { id: 'runway', name: 'Runway Gen-3', provider: 'Runway', active: false },
    { id: 'pika', name: 'Pika 1.0', provider: 'Pika Labs', active: false },
  ];

  return (
    <div className="min-h-screen flex" style={{
      background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16162a 100%)',
      fontFamily: "'Inter', system-ui, sans-serif",
      color: '#ffffff'
    }}>
      <style jsx global>{`
        .neon-gradient { background: linear-gradient(135deg, #ec4899 0%, #d946ef 100%); }
        .card-neon {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .neon-scrollbar::-webkit-scrollbar { width: 6px; }
        .neon-scrollbar::-webkit-scrollbar-track { background: #1a1a2e; }
        .neon-scrollbar::-webkit-scrollbar-thumb { background: #4b5563; border-radius: 3px; }

        .camera-btn {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.1);
          transition: all 0.2s ease;
        }
        .camera-btn:hover {
          border-color: rgba(236, 72, 153, 0.4);
        }
        .camera-btn.active {
          background: linear-gradient(135deg, #ec4899 0%, #d946ef 100%);
          border-color: transparent;
        }

        .model-item {
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.06);
          transition: all 0.2s ease;
        }
        .model-item:hover {
          background: rgba(255, 255, 255, 0.04);
        }
        .model-item.active {
          border-color: #ec4899;
          background: rgba(236, 72, 153, 0.05);
        }

        .slider-neon {
          -webkit-appearance: none;
          appearance: none;
          height: 6px;
          background: #374151;
          border-radius: 3px;
          outline: none;
        }
        .slider-neon::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: linear-gradient(135deg, #ec4899, #d946ef);
          cursor: pointer;
          box-shadow: 0 0 10px rgba(236, 72, 153, 0.5);
        }

        .video-glow {
          box-shadow: 0 0 60px rgba(236, 72, 153, 0.1), 0 0 30px rgba(0, 0, 0, 0.5);
        }
      `}</style>

      {/* Left Sidebar */}
      <aside className="w-80 border-r border-white/10 flex flex-col" style={{ background: '#12121f' }}>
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

        {/* Camera Movement */}
        <div className="p-5 border-b border-white/10">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Camera Movement</p>
          <div className="grid grid-cols-5 gap-2">
            {cameraOptions.map((option) => (
              <button
                key={option.id}
                onClick={() => setSelectedCamera(option.id)}
                className={`camera-btn rounded-xl p-2.5 text-center ${selectedCamera === option.id ? 'active text-white' : 'text-gray-400'}`}
              >
                <span className="text-base block mb-0.5">{option.icon}</span>
                <span className="text-[10px]">{option.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Creativity Slider */}
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Creativity</p>
            <span className="text-xs font-medium text-pink-400">{Math.round(creativity * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={creativity}
            onChange={(e) => setCreativity(parseFloat(e.target.value))}
            className="w-full slider-neon"
          />
          <div className="flex justify-between text-[10px] text-gray-500 mt-2">
            <span>Conservative</span>
            <span>Creative</span>
          </div>
        </div>

        {/* Models */}
        <div className="p-5 flex-1 overflow-auto neon-scrollbar">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Model</p>
            <span className="text-xs text-pink-400">1 active</span>
          </div>
          <div className="space-y-2">
            {models.map((model) => (
              <div
                key={model.id}
                className={`model-item rounded-xl p-3 flex items-center justify-between cursor-pointer ${model.active ? 'active' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-pink-500/20 to-purple-500/20 flex items-center justify-center">
                    <span className="text-pink-400 text-xs font-bold">{model.name.charAt(0)}</span>
                  </div>
                  <div>
                    <p className="text-sm text-white font-medium">{model.name}</p>
                    <p className="text-xs text-gray-500">{model.provider}</p>
                  </div>
                </div>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center
                  ${model.active ? 'border-pink-500 bg-pink-500' : 'border-gray-600'}`}>
                  {model.active && (
                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Generate Button */}
        <div className="p-5 border-t border-white/10">
          <button className="w-full neon-gradient text-white font-semibold py-4 rounded-xl hover:shadow-lg hover:shadow-pink-500/30 transition-all flex items-center justify-center gap-3">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Generate Video
          </button>
          <p className="text-center text-xs text-gray-500 mt-2">~45 seconds</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {/* Header */}
        <header className="px-8 py-5 border-b border-white/10 flex items-center justify-between" style={{ background: 'rgba(18, 18, 31, 0.8)' }}>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-green-500/10 text-green-400 border border-green-500/20">
                Ready
              </span>
              <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-pink-500/10 text-pink-400 border border-pink-500/20">
                Step 6 of 6
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white">Video Preview</h1>
          </div>
          <div className="flex items-center gap-3">
            <button className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:border-white/20 transition-all flex items-center gap-2 text-sm">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Regenerate
            </button>
            <button className="neon-gradient text-white font-medium px-5 py-2 rounded-xl hover:shadow-lg hover:shadow-pink-500/20 transition-all flex items-center gap-2 text-sm">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Download
            </button>
          </div>
        </header>

        {/* Video Player */}
        <div className="flex-1 p-8 overflow-auto neon-scrollbar">
          <div className="max-w-4xl mx-auto">
            {/* Video Container */}
            <div className="card-neon rounded-2xl overflow-hidden video-glow mb-6">
              <div className="aspect-video bg-black relative">
                {/* Play Button */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="w-20 h-20 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center hover:bg-white/20 transition-all group"
                  >
                    <svg className="w-8 h-8 text-white ml-1 group-hover:scale-110 transition-transform" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </button>
                </div>
                {/* Bottom Gradient */}
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent" />
              </div>

              {/* Video Controls */}
              <div className="p-5 border-t border-white/10" style={{ background: 'rgba(18, 18, 31, 0.95)' }}>
                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <div className="h-full neon-gradient w-0 rounded-full" />
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-2">
                    <span>0:00</span>
                    <span>0:15</span>
                  </div>
                </div>

                {/* Control Buttons */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center transition-all">
                      <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </button>
                    <button className="text-gray-400 hover:text-white transition-colors">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      </svg>
                    </button>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-gray-400">
                    <span>1080p HD</span>
                    <span>15 seconds</span>
                    <span>~12 MB</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Production Prompt */}
            <div className="card-neon rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-white font-semibold">Production Prompt</h3>
                <span className="text-xs text-gray-500">1,247 / 1,700</span>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed">
                A cinematic luxury watch advertisement opens with a single water droplet falling in extreme slow motion onto a pristine sapphire crystal surface. The titanium Chronos timepiece rotates elegantly, catching dramatic studio lighting that highlights its Swiss craftsmanship. Camera slowly zooms in to reveal intricate dial details and hand-polished finishes. Rich, warm tones dominate with subtle lens flares. The scene conveys exclusivity, precision, and timeless elegance.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
