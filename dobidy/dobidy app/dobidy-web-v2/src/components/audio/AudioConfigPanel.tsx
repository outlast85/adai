'use client';

import { useState, useRef } from 'react';
import type { AudioConfig, MusicStyle, TTSVoice } from '@/lib/schemas';
import { VOICE_INFO } from '@/lib/audio/tts-service';
import { MUSIC_LIBRARY, STYLE_INFO, type MusicTrack } from '@/lib/audio/music-service';

interface AudioConfigPanelProps {
  config: AudioConfig;
  onChange: (config: Partial<AudioConfig>) => void;
  /** Narration text for TTS preview */
  narrationText?: string;
  /** Recommended music style from scenario */
  musicStyle?: MusicStyle;
  /** Whether the panel is disabled */
  disabled?: boolean;
}

/**
 * Audio configuration panel for TTS and background music.
 * Provides controls for voice selection, speed, music track, and volume.
 */
export function AudioConfigPanel({
  config,
  onChange,
  narrationText,
  musicStyle,
  disabled = false,
}: AudioConfigPanelProps) {
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const voices: TTSVoice[] = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];

  // Get music tracks for the recommended style
  const availableTracks = musicStyle && musicStyle !== 'none'
    ? MUSIC_LIBRARY[musicStyle] || []
    : [];

  // Handle TTS preview
  const handlePreviewTTS = async () => {
    if (!narrationText || narrationText.trim().length === 0) {
      setPreviewError('No narration text to preview');
      return;
    }

    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    setIsPreviewLoading(true);
    setPreviewError(null);

    try {
      const response = await fetch('/api/audio/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: narrationText.slice(0, 200), // Preview first 200 chars
          voice: config.voice,
          speed: config.voiceSpeed,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error((typeof data.error === 'object' ? data.error.message : data.error) || 'Failed to generate preview');
      }

      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);

      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        audioRef.current = null;
      };

      audio.onerror = () => {
        setPreviewError('Failed to play audio');
        URL.revokeObjectURL(audioUrl);
        audioRef.current = null;
      };

      await audio.play();
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'Preview failed');
    } finally {
      setIsPreviewLoading(false);
    }
  };

  // Handle music track selection
  const handleTrackSelect = (trackId: string) => {
    onChange({
      musicTrackId: trackId,
      musicEnabled: true,
    });
  };

  return (
    <div className="space-y-6 bg-white/5 rounded-xl border border-white/10 p-6 backdrop-blur-sm">
      <h3 className="font-semibold text-white flex items-center gap-2">
        <svg
          className="w-5 h-5 text-pink-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
          />
        </svg>
        Audio Settings
      </h3>

      {/* TTS Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-gray-300">Voice Narration (TTS)</label>
          <button
            type="button"
            onClick={() => onChange({ ttsEnabled: !config.ttsEnabled })}
            disabled={disabled}
            className={`
              relative inline-flex h-6 w-11 items-center rounded-full transition-colors
              ${config.ttsEnabled ? 'bg-pink-500' : 'bg-gray-600'}
              ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            `}
            role="switch"
            aria-checked={config.ttsEnabled}
          >
            <span
              className={`
                inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                ${config.ttsEnabled ? 'translate-x-6' : 'translate-x-1'}
              `}
            />
          </button>
        </div>

        {config.ttsEnabled && (
          <div className="space-y-4 pl-4 border-l-2 border-pink-500/30">
            {/* Voice Selection */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-400">Voice</label>
              <select
                value={config.voice}
                onChange={(e) => onChange({ voice: e.target.value as TTSVoice })}
                disabled={disabled}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-pink-500 disabled:opacity-50"
              >
                {voices.map((voice) => (
                  <option key={voice} value={voice} className="bg-[#1a1a2e] text-white">
                    {VOICE_INFO[voice].name} - {VOICE_INFO[voice].description}
                  </option>
                ))}
              </select>
            </div>

            {/* Voice Speed */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="block text-sm font-medium text-gray-400">Speed</label>
                <span className="text-sm text-gray-500">{config.voiceSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.1"
                value={config.voiceSpeed}
                onChange={(e) => onChange({ voiceSpeed: parseFloat(e.target.value) })}
                disabled={disabled}
                className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-pink-500 disabled:opacity-50"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>Slow</span>
                <span>Normal</span>
                <span>Fast</span>
              </div>
            </div>

            {/* TTS Preview Button */}
            {narrationText && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handlePreviewTTS}
                  disabled={disabled || isPreviewLoading}
                  className={`
                    flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors
                    ${isPreviewLoading
                      ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                      : 'bg-pink-500/20 text-pink-400 hover:bg-pink-500/30'
                    }
                    disabled:opacity-50
                  `}
                >
                  {isPreviewLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-pink-500/30 border-t-pink-500 rounded-full animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z"
                          clipRule="evenodd"
                        />
                      </svg>
                      Preview Voice
                    </>
                  )}
                </button>
                {previewError && (
                  <p className="text-xs text-red-400">{previewError}</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="border-t border-white/10" />

      {/* Background Music Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-gray-300">Background Music</label>
          <button
            type="button"
            onClick={() => onChange({ musicEnabled: !config.musicEnabled })}
            disabled={disabled}
            className={`
              relative inline-flex h-6 w-11 items-center rounded-full transition-colors
              ${config.musicEnabled ? 'bg-fuchsia-500' : 'bg-gray-600'}
              ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            `}
            role="switch"
            aria-checked={config.musicEnabled}
          >
            <span
              className={`
                inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                ${config.musicEnabled ? 'translate-x-6' : 'translate-x-1'}
              `}
            />
          </button>
        </div>

        {config.musicEnabled && (
          <div className="space-y-4 pl-4 border-l-2 border-fuchsia-500/30">
            {/* Music Style Info */}
            {musicStyle && musicStyle !== 'none' && (
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <span>{STYLE_INFO[musicStyle].icon}</span>
                <span>Recommended style: <span className="text-fuchsia-400">{STYLE_INFO[musicStyle].name}</span></span>
              </div>
            )}

            {/* Track Selection */}
            {availableTracks.length > 0 ? (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-400">Track</label>
                <div className="space-y-2">
                  {availableTracks.map((track: MusicTrack) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleTrackSelect(track.id)}
                      disabled={disabled}
                      className={`
                        w-full text-left p-3 rounded-lg border transition-all
                        ${config.musicTrackId === track.id
                          ? 'border-fuchsia-500 bg-fuchsia-500/10'
                          : 'border-white/10 bg-white/5 hover:border-fuchsia-500/50'
                        }
                        disabled:opacity-50
                      `}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-white text-sm">{track.name}</span>
                        {track.bpm && (
                          <span className="text-xs text-gray-500">{track.bpm} BPM</span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 mt-1">{track.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                No music tracks available for the selected style.
              </p>
            )}

            {/* Volume Slider */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="block text-sm font-medium text-gray-400">Music Volume</label>
                <span className="text-sm text-gray-500">{Math.round(config.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={config.musicVolume}
                onChange={(e) => onChange({ musicVolume: parseFloat(e.target.value) })}
                disabled={disabled}
                className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-fuchsia-500 disabled:opacity-50"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>Off</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AudioConfigPanel;
