'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useWizardStore, useStoreHydrated } from '@/store/wizard-store';
import { useOrchestrator } from '@/hooks/useOrchestrator';
import { Navigation } from '@/components/wizard/Navigation';
import { VOICE_INFO } from '@/lib/audio/tts-service';
import type { TTSVoice } from '@/lib/schemas';

const TTS_VOICES: TTSVoice[] = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];

export default function ProductionPage() {
  const router = useRouter();
  const hasHydrated = useStoreHydrated();
  const {
    setCurrentStep,
    selectedScenario,
    creativeBrief,
    beatsResponse,
    productionPrompt,
    isGeneratingProduction,
    productionStreamingContent,
    error,
    audioConfig,
    setAudioConfig,
  } = useWizardStore();

  const { generateProduction } = useOrchestrator();

  // TTS preview state
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setCurrentStep(6);
  }, [setCurrentStep]);

  // Redirect if no beats selected (wait for hydration)
  useEffect(() => {
    if (hasHydrated && !beatsResponse) {
      router.replace('/step/5');
    }
  }, [hasHydrated, beatsResponse, router]);

  // Auto-generate production prompt if none exists (wait for hydration)
  useEffect(() => {
    if (hasHydrated && selectedScenario && creativeBrief && !productionPrompt && !isGeneratingProduction) {
      generateProduction();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasHydrated, selectedScenario, creativeBrief, productionPrompt]);

  // Character limit for single-scene
  const maxChars = 1700;

  // Get narration text for TTS preview from single-scene spokenLine
  const narrationText = selectedScenario?.spokenLine;

  // Handle TTS preview
  const handlePreviewTTS = async () => {
    if (!narrationText) return;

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
          text: narrationText,
          voice: audioConfig.voice,
          speed: audioConfig.voiceSpeed,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to generate preview');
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
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setIsPreviewLoading(false);
    }
  };

  if (!hasHydrated || !beatsResponse) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">Production Prompt</h2>
        <p className="text-gray-400">
          Carmen is creating a cinematic production prompt for your selected scenario.
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-red-400">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span className="font-medium">{error}</span>
          </div>
          <button
            onClick={generateProduction}
            className="mt-3 text-sm text-red-400 hover:text-red-300 underline"
          >
            Try again
          </button>
        </div>
      )}

      {isGeneratingProduction && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 text-pink-400">
            <div className="w-5 h-5 border-2 border-pink-500/30 border-t-pink-500 rounded-full animate-spin" />
            <span className="font-medium">Generating production prompt...</span>
          </div>

          {productionStreamingContent && (
            <div className="bg-white/5 rounded-xl p-6 border border-white/10 backdrop-blur-sm">
              <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono">
                {productionStreamingContent}
                <span className="inline-block w-2 h-4 bg-pink-500 animate-pulse ml-1" />
              </pre>
            </div>
          )}
        </div>
      )}

      {!isGeneratingProduction && productionPrompt && (
        <div className="space-y-4">
          {/* Production Prompt */}
          <div className="bg-white/5 rounded-xl p-6 border border-white/10 backdrop-blur-sm">
            <h3 className="font-semibold text-white mb-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Production Prompt
            </h3>
            <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono leading-relaxed">
              {productionPrompt.prompt}
            </pre>
            <div className="mt-3 text-xs text-gray-500">
              {productionPrompt.prompt.length} / {maxChars} characters
              {productionPrompt.prompt.length > maxChars && (
                <span className="ml-2 text-yellow-400">(over limit)</span>
              )}
            </div>
          </div>

          {/* Negative Prompt */}
          {productionPrompt.negativePrompt && (
            <div className="bg-white/5 rounded-xl p-6 border border-white/10 backdrop-blur-sm">
              <h3 className="font-semibold text-white mb-3">Negative Prompt</h3>
              <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono leading-relaxed">
                {productionPrompt.negativePrompt}
              </pre>
            </div>
          )}

          {/* TTS Voice Configuration */}
          {narrationText && (
            <div className="bg-white/5 rounded-xl p-6 border border-white/10 backdrop-blur-sm">
              <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                </svg>
                Voice Narration
              </h3>

              <div className="space-y-4">
                {/* Narration Preview */}
                <div className="p-3 bg-blue-500/10 rounded-lg border border-blue-500/30">
                  <span className="text-xs font-medium text-blue-400 uppercase tracking-wide">
                    Spoken Line
                  </span>
                  <p className="text-sm text-gray-300 mt-2 italic">
                    &ldquo;{narrationText}&rdquo;
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    {narrationText.split(/\s+/).filter(Boolean).length} words
                  </p>
                </div>

                {/* Voice Selection */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-400">Voice</label>
                    <select
                      value={audioConfig.voice}
                      onChange={(e) => setAudioConfig({ voice: e.target.value as TTSVoice })}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-pink-500"
                    >
                      {TTS_VOICES.map((voice) => (
                        <option key={voice} value={voice} className="bg-[#1a1a2e] text-white">
                          {VOICE_INFO[voice].name} - {VOICE_INFO[voice].description}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="block text-sm font-medium text-gray-400">Speed</label>
                      <span className="text-sm text-gray-500">{audioConfig.voiceSpeed.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="2.0"
                      step="0.1"
                      value={audioConfig.voiceSpeed}
                      onChange={(e) => setAudioConfig({ voiceSpeed: parseFloat(e.target.value) })}
                      className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-pink-500"
                    />
                  </div>
                </div>

                {/* Preview Button */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handlePreviewTTS}
                    disabled={isPreviewLoading}
                    className={`
                      flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors
                      ${isPreviewLoading
                        ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                        : 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30'
                      }
                    `}
                  >
                    {isPreviewLoading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                        </svg>
                        Preview Voice
                      </>
                    )}
                  </button>
                  {previewError && (
                    <span className="text-sm text-red-400">{previewError}</span>
                  )}
                </div>
              </div>
            </div>
          )}

          <button
            onClick={generateProduction}
            disabled={isGeneratingProduction}
            className="px-4 py-2 border border-white/20 rounded-lg text-gray-300 hover:bg-white/10 transition-colors"
          >
            Regenerate Prompt
          </button>
        </div>
      )}

      <Navigation nextDisabled={!productionPrompt} />
    </div>
  );
}
