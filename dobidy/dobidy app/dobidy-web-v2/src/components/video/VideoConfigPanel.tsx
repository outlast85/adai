'use client';

import type { TransitionType, MultiShotConfig } from '@/lib/types';

const TRANSITION_OPTIONS: { value: TransitionType; label: string }[] = [
  { value: 'fade', label: 'Fade' },
  { value: 'dissolve', label: 'Dissolve' },
  { value: 'cut', label: 'Cut' },
  { value: 'wipeleft', label: 'Wipe Left' },
  { value: 'wiperight', label: 'Wipe Right' },
  { value: 'slideup', label: 'Slide Up' },
  { value: 'slidedown', label: 'Slide Down' },
];

interface VideoConfigPanelProps {
  config: MultiShotConfig;
  onChange: (updates: Partial<MultiShotConfig>) => void;
}

export function VideoConfigPanel({ config, onChange }: VideoConfigPanelProps) {
  const finalDuration = (
    config.shotCount * config.shotDuration -
    (config.shotCount - 1) * (config.transitionType === 'cut' ? 0 : (config.transitionDuration || 0.5))
  ).toFixed(1);

  return (
    <div className="bg-white/5 rounded-xl p-4 border border-white/10 backdrop-blur-sm">
      <div className="flex items-center gap-3 mb-4">
        <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500/20 to-fuchsia-500/20 border border-purple-500/30">
          <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
          </svg>
        </div>
        <div>
          <span className="font-medium text-white">Video Configuration</span>
          <p className="text-xs text-gray-500">
            Generate {config.shotCount} clips with transitions
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Shot Duration */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-gray-300">Shot Duration</label>
            <span className="text-sm text-gray-400">{config.shotDuration}s per shot</span>
          </div>
          <input
            type="range"
            min="2"
            max="5"
            step="0.5"
            value={config.shotDuration}
            onChange={(e) => onChange({ shotDuration: parseFloat(e.target.value) })}
            className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-purple-500"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>2s</span>
            <span>5s</span>
          </div>
        </div>

        {/* Transition Type */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Transition Style</label>
          <div className="grid grid-cols-4 gap-2">
            {TRANSITION_OPTIONS.slice(0, 4).map((option) => (
              <button
                key={option.value}
                onClick={() => onChange({ transitionType: option.value })}
                className={`p-2 rounded-lg border text-center transition-all text-xs ${
                  config.transitionType === option.value
                    ? 'border-purple-500 bg-purple-500/10 text-purple-400'
                    : 'border-white/10 hover:border-white/20 text-gray-400'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {TRANSITION_OPTIONS.slice(4).map((option) => (
              <button
                key={option.value}
                onClick={() => onChange({ transitionType: option.value })}
                className={`p-2 rounded-lg border text-center transition-all text-xs ${
                  config.transitionType === option.value
                    ? 'border-purple-500 bg-purple-500/10 text-purple-400'
                    : 'border-white/10 hover:border-white/20 text-gray-400'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Transition Duration */}
        {config.transitionType !== 'cut' && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm font-medium text-gray-300">Transition Duration</label>
              <span className="text-sm text-gray-400">{config.transitionDuration}s</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="1.5"
              step="0.1"
              value={config.transitionDuration || 0.5}
              onChange={(e) => onChange({ transitionDuration: parseFloat(e.target.value) })}
              className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-purple-500"
            />
            <div className="flex justify-between text-xs text-gray-500">
              <span>Quick (0.3s)</span>
              <span>Slow (1.5s)</span>
            </div>
          </div>
        )}

        {/* Seed */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-gray-300">Visual Consistency Seed</label>
            <button
              onClick={() => onChange({ seed: Math.floor(Math.random() * 2147483647) })}
              className="text-xs text-purple-400 hover:text-purple-300"
            >
              Randomize
            </button>
          </div>
          <input
            type="number"
            value={config.seed || ''}
            onChange={(e) => onChange({ seed: e.target.value ? parseInt(e.target.value) : undefined })}
            placeholder="Auto (random)"
            className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-purple-500/50"
          />
          <p className="text-xs text-gray-500">
            Same seed = consistent visual style across all shots. Leave empty for random.
          </p>
        </div>

        {/* Image Provider */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Image Generation</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onChange({ imageProvider: 'fal', imageModel: 'nano-banana-pro' })}
              className={`p-3 rounded-lg border text-left transition-all ${
                !config.imageProvider || config.imageProvider === 'fal'
                  ? 'border-purple-500 bg-purple-500/10'
                  : 'border-white/10 hover:border-white/20'
              }`}
            >
              <span className="font-medium text-white text-sm">fal.ai</span>
              <p className="text-xs text-gray-400 mt-1">Nano Banana Pro, Flux, Recraft, Kling</p>
            </button>
            <button
              onClick={() => onChange({ imageProvider: 'higgsfield', imageModel: 'kling-3.0' })}
              className={`p-3 rounded-lg border text-left transition-all ${
                config.imageProvider === 'higgsfield'
                  ? 'border-purple-500 bg-purple-500/10'
                  : 'border-white/10 hover:border-white/20'
              }`}
            >
              <span className="font-medium text-white text-sm">Higgsfield</span>
              <p className="text-xs text-gray-400 mt-1">Kling 3.0, Nano, Banana Pro</p>
            </button>
          </div>

          {/* Model Selection */}
          <div className="mt-2">
            <label className="text-xs text-gray-400 mb-1 block">Model</label>
            <select
              value={config.imageModel || (config.imageProvider === 'higgsfield' ? 'kling-3.0' : 'nano-banana-pro')}
              onChange={(e) => onChange({ imageModel: e.target.value as MultiShotConfig['imageModel'] })}
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-purple-500/50"
            >
              {(!config.imageProvider || config.imageProvider === 'fal') ? (
                <>
                  <option value="nano-banana-pro">Nano Banana Pro (Default)</option>
                  <option value="recraft-v3">Recraft V3</option>
                  <option value="kling-v3">Kling V3</option>
                  <option value="flux-dev">Flux Dev</option>
                  <option value="flux-pro">Flux Pro</option>
                  <option value="flux-schnell">Flux Schnell (Fast)</option>
                </>
              ) : (
                <>
                  <option value="kling-3.0">Kling 3.0</option>
                  <option value="nano">Nano</option>
                  <option value="banana-pro">Banana Pro</option>
                </>
              )}
            </select>
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/5">
          <div className="text-center">
            <span className="text-lg font-bold text-white">{config.shotCount}</span>
            <p className="text-xs text-gray-500">Shots</p>
          </div>
          <div className="text-center">
            <span className="text-lg font-bold text-white">{config.shotDuration}s</span>
            <p className="text-xs text-gray-500">Per Shot</p>
          </div>
          <div className="text-center">
            <span className="text-lg font-bold text-white">~{finalDuration}s</span>
            <p className="text-xs text-gray-500">Final</p>
          </div>
        </div>
      </div>
    </div>
  );
}
