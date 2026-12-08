'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useWizardStore, useStoreHydrated } from '@/store/wizard-store';
import { useMultiShotGeneration } from '@/hooks/useMultiShotGeneration';
import { VideoPlayer } from '@/components/video/VideoPlayer';
import { MultiShotProgress } from '@/components/video/MultiShotProgress';
import { AudioConfigPanel } from '@/components/audio/AudioConfigPanel';
import { videoComposer, type CompositionResult } from '@/lib/video/video-composer';
import type { TransitionType } from '@/lib/types';
import type { BeatStyleKey } from '@/services/image-service';

// Transition type options for multi-shot mode
const TRANSITION_OPTIONS: { value: TransitionType; label: string; description: string }[] = [
  { value: 'fade', label: 'Fade', description: 'Smooth cross-fade' },
  { value: 'dissolve', label: 'Dissolve', description: 'Gradual dissolve' },
  { value: 'cut', label: 'Cut', description: 'Hard cut' },
  { value: 'wipeleft', label: 'Wipe Left', description: 'Wipe from right' },
  { value: 'wiperight', label: 'Wipe Right', description: 'Wipe from left' },
  { value: 'slideup', label: 'Slide Up', description: 'Slide upward' },
  { value: 'slidedown', label: 'Slide Down', description: 'Slide downward' },
];

export default function VideoPage() {
  const router = useRouter();
  const hasHydrated = useStoreHydrated();
  const {
    setCurrentStep,
    productionPrompt,
    selectedScenario,
    beatsResponse,
    creativeBrief,
    error,
    // Audio configuration
    audioConfig,
    setAudioConfig,
    // Multi-shot state
    multiShotConfig,
    setMultiShotConfig,
  } = useWizardStore();

  // Use the multi-shot generation hook
  const {
    stage: multiShotStage,
    shots: multiShotShots,
    progress: multiShotProgress,
    message: multiShotMessage,
    error: multiShotError,
    finalVideoUrl: multiShotVideoUrl,
    isGenerating,
    generate: generateMultiShot,
    cancel: cancelMultiShot,
    reset: resetMultiShot,
  } = useMultiShotGeneration();

  // Video result from multi-shot generation
  const finalVideoResult = multiShotVideoUrl
    ? { playbackUrl: multiShotVideoUrl, hlsUrl: '', thumbnailUrl: '', videoId: 'multishot' }
    : null;

  // Get selected style from beat 1
  const selectedStyle = useMemo((): BeatStyleKey => {
    if (!beatsResponse?.beats) return 'cinematic';
    const beat1 = beatsResponse.beats.find((b) => b.beatNumber === 1);
    // Style is determined by which image was selected (0=cinematic, 1=lifestyle, 2=commercial)
    const styleIndex = beat1?.selectedImage ?? 0;
    const styles: BeatStyleKey[] = ['cinematic', 'lifestyle', 'commercial'];
    return styles[styleIndex] || 'cinematic';
  }, [beatsResponse]);

  // Audio composition state
  const [compositionResult, setCompositionResult] = useState<CompositionResult | null>(null);
  const [isComposing, setIsComposing] = useState(false);

  useEffect(() => {
    setCurrentStep(7);
  }, [setCurrentStep]);

  // Redirect if no production prompt (wait for hydration)
  useEffect(() => {
    if (hasHydrated && !productionPrompt) {
      router.replace('/step/6');
    }
  }, [hasHydrated, productionPrompt, router]);

  // Get narration text for TTS from single-scene spokenLine
  const narrationText = selectedScenario?.spokenLine;

  // Calculate video duration from multi-shot config
  const videoDuration = (multiShotConfig.shotCount * multiShotConfig.shotDuration) -
    ((multiShotConfig.shotCount - 1) * (multiShotConfig.crossfadeDuration || 0.5));

  // Compose audio when video generation completes
  useEffect(() => {
    const videoUrl = finalVideoResult?.playbackUrl;
    if (!videoUrl) {
      setCompositionResult(null);
      return;
    }

    // Check if audio is enabled
    const hasAudio = audioConfig.ttsEnabled || audioConfig.musicEnabled;
    if (!hasAudio) {
      setCompositionResult(null);
      return;
    }

    const composeAudio = async () => {
      setIsComposing(true);
      try {
        console.log('[Step 7] Starting audio composition...');
        const result = await videoComposer.compose({
          videoUrl,
          narrationText,
          audioConfig,
          videoDuration,
        });
        console.log('[Step 7] Audio composition complete:', result);
        setCompositionResult(result);
      } catch (error) {
        console.error('[Step 7] Audio composition failed:', error);
        // Continue without audio - don't fail the whole experience
        setCompositionResult(null);
      } finally {
        setIsComposing(false);
      }
    };

    composeAudio();
  }, [finalVideoResult, audioConfig, narrationText, videoDuration]);

  // Check if audio is enabled
  const hasAudio = audioConfig.ttsEnabled || audioConfig.musicEnabled;

  const handleGenerateVideo = async () => {
    if (!productionPrompt) return;
    if (!beatsResponse?.beats || !creativeBrief) {
      console.error('[Step 7] Missing beats or creative brief');
      return;
    }

    // Build audio config (only if audio is enabled)
    const audioConfigForGeneration = hasAudio ? {
      ttsEnabled: audioConfig.ttsEnabled,
      voice: audioConfig.voice,
      voiceSpeed: audioConfig.voiceSpeed,
      musicEnabled: audioConfig.musicEnabled,
      musicTrackId: audioConfig.musicTrackId,
      musicVolume: audioConfig.musicVolume,
      narrationVolume: 1.0,
    } : undefined;

    console.log('[Step 7] Starting multi-shot generation:', {
      beatCount: beatsResponse.beats.length,
      selectedStyle,
      config: multiShotConfig,
      hasAudio,
    });

    await generateMultiShot(
      beatsResponse.beats,
      creativeBrief,
      selectedStyle,
      {
        ...multiShotConfig,
        audioConfig: audioConfigForGeneration,
      },
      selectedScenario || undefined
    );
  };

  const handleCancelGeneration = () => {
    cancelMultiShot();
  };

  if (!hasHydrated || !productionPrompt) {
    return null;
  }

  const displayError = error || multiShotError;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">Generate Video</h2>
        <p className="text-gray-400">
          Generate a multi-shot video with transitions between beats.
        </p>
      </div>

      {displayError && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-red-400">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span className="font-medium">{displayError}</span>
          </div>
        </div>
      )}

      {/* Video Configuration */}
      {!isGenerating && !finalVideoResult && (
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
                Generate {multiShotConfig.shotCount} clips with transitions
              </p>
            </div>
          </div>

          {/* Configuration options */}
          <div className="space-y-4">
              {/* Shot Duration Control */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-gray-300">Shot Duration</label>
                  <span className="text-sm text-gray-400">{multiShotConfig.shotDuration}s per shot</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="5"
                  step="0.5"
                  value={multiShotConfig.shotDuration}
                  onChange={(e) => setMultiShotConfig({ shotDuration: parseFloat(e.target.value) })}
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
                      onClick={() => setMultiShotConfig({ transitionType: option.value })}
                      className={`
                        p-2 rounded-lg border text-center transition-all text-xs
                        ${multiShotConfig.transitionType === option.value
                          ? 'border-purple-500 bg-purple-500/10 text-purple-400'
                          : 'border-white/10 hover:border-white/20 text-gray-400'
                        }
                      `}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {TRANSITION_OPTIONS.slice(4).map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setMultiShotConfig({ transitionType: option.value })}
                      className={`
                        p-2 rounded-lg border text-center transition-all text-xs
                        ${multiShotConfig.transitionType === option.value
                          ? 'border-purple-500 bg-purple-500/10 text-purple-400'
                          : 'border-white/10 hover:border-white/20 text-gray-400'
                        }
                      `}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Transition Duration (hidden for 'cut') */}
              {multiShotConfig.transitionType !== 'cut' && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-medium text-gray-300">Transition Duration</label>
                    <span className="text-sm text-gray-400">{multiShotConfig.transitionDuration}s</span>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="1.5"
                    step="0.1"
                    value={multiShotConfig.transitionDuration || 0.5}
                    onChange={(e) => setMultiShotConfig({ transitionDuration: parseFloat(e.target.value) })}
                    className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-purple-500"
                  />
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Quick (0.3s)</span>
                    <span>Slow (1.5s)</span>
                  </div>
                </div>
              )}

              {/* Seed for Visual Consistency */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-gray-300">Visual Consistency Seed</label>
                  <button
                    onClick={() => setMultiShotConfig({ seed: Math.floor(Math.random() * 2147483647) })}
                    className="text-xs text-purple-400 hover:text-purple-300"
                  >
                    Randomize
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={multiShotConfig.seed || ''}
                    onChange={(e) => setMultiShotConfig({ seed: e.target.value ? parseInt(e.target.value) : undefined })}
                    placeholder="Auto (random)"
                    className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-purple-500/50"
                  />
                </div>
                <p className="text-xs text-gray-500">
                  Same seed = consistent visual style across all shots. Leave empty for random.
                </p>
              </div>

              {/* Image Provider Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">Image Generation</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setMultiShotConfig({ imageProvider: 'fal', imageModel: 'nano-banana-pro' })}
                    className={`
                      p-3 rounded-lg border text-left transition-all
                      ${!multiShotConfig.imageProvider || multiShotConfig.imageProvider === 'fal'
                        ? 'border-purple-500 bg-purple-500/10'
                        : 'border-white/10 hover:border-white/20'
                      }
                    `}
                  >
                    <span className="font-medium text-white text-sm">fal.ai</span>
                    <p className="text-xs text-gray-400 mt-1">Nano Banana Pro, Flux, Recraft, Kling</p>
                  </button>
                  <button
                    onClick={() => setMultiShotConfig({ imageProvider: 'higgsfield', imageModel: 'kling-3.0' })}
                    className={`
                      p-3 rounded-lg border text-left transition-all
                      ${multiShotConfig.imageProvider === 'higgsfield'
                        ? 'border-purple-500 bg-purple-500/10'
                        : 'border-white/10 hover:border-white/20'
                      }
                    `}
                  >
                    <span className="font-medium text-white text-sm">Higgsfield</span>
                    <p className="text-xs text-gray-400 mt-1">Kling 3.0, Nano, Banana Pro</p>
                  </button>
                </div>

                {/* Model Selection */}
                <div className="mt-2">
                  <label className="text-xs text-gray-400 mb-1 block">Model</label>
                  <select
                    value={multiShotConfig.imageModel || (multiShotConfig.imageProvider === 'higgsfield' ? 'kling-3.0' : 'nano-banana-pro')}
                    onChange={(e) => setMultiShotConfig({ imageModel: e.target.value as any })}
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-purple-500/50"
                  >
                    {(!multiShotConfig.imageProvider || multiShotConfig.imageProvider === 'fal') ? (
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
                  <span className="text-lg font-bold text-white">{multiShotConfig.shotCount}</span>
                  <p className="text-xs text-gray-500">Shots</p>
                </div>
                <div className="text-center">
                  <span className="text-lg font-bold text-white">{multiShotConfig.shotDuration}s</span>
                  <p className="text-xs text-gray-500">Per Shot</p>
                </div>
                <div className="text-center">
                  <span className="text-lg font-bold text-white">
                    ~{(multiShotConfig.shotCount * multiShotConfig.shotDuration -
                      (multiShotConfig.shotCount - 1) * (multiShotConfig.transitionType === 'cut' ? 0 : (multiShotConfig.transitionDuration || 0.5))).toFixed(1)}s
                  </span>
                  <p className="text-xs text-gray-500">Final</p>
                </div>
              </div>
            </div>
        </div>
      )}

      {/* Generation Progress */}
      {isGenerating && (
        <MultiShotProgress
          stage={multiShotStage}
          shots={multiShotShots}
          progress={multiShotProgress}
          message={multiShotMessage}
          hasAudio={hasAudio}
        />
      )}

      {/* Completed status */}
      {!isGenerating && finalVideoResult && (
        <div className="bg-white/5 rounded-xl p-6 border border-white/10 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span className="font-medium text-white">Your video is ready!</span>
          </div>
        </div>
      )}

      {/* Video player */}
      {finalVideoResult && (
        <>
          {isComposing && (
            <div className="flex items-center gap-2 text-gray-400 text-sm">
              <div className="w-4 h-4 border-2 border-pink-500/30 border-t-pink-500 rounded-full animate-spin" />
              <span>Preparing audio...</span>
            </div>
          )}
          <VideoPlayer
            video={finalVideoResult}
            narrationDataUrl={compositionResult?.narrationDataUrl}
            musicUrl={compositionResult?.musicUrl}
            musicVolume={compositionResult?.musicVolume}
          />
        </>
      )}

      {/* Audio Configuration - only show when not generating and no result */}
      {!finalVideoResult && !isGenerating && (
        <AudioConfigPanel
          config={audioConfig}
          onChange={setAudioConfig}
          narrationText={narrationText}
          disabled={isGenerating}
        />
      )}

      {/* Generate / Cancel buttons */}
      {!finalVideoResult && (
        <div className="flex gap-4">
          {isGenerating ? (
            <button
              onClick={handleCancelGeneration}
              className="flex-1 py-4 border border-red-500/30 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors"
            >
              Cancel Generation
            </button>
          ) : (
            <button
              onClick={handleGenerateVideo}
              disabled={isGenerating}
              className="flex-1 py-4 rounded-xl font-semibold text-lg transition-all bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white hover:from-purple-600 hover:to-fuchsia-600 shadow-lg hover:shadow-xl hover:shadow-purple-500/20"
            >
              Generate Video ({multiShotConfig.shotCount} shots)
            </button>
          )}
        </div>
      )}

      {finalVideoResult && (
        <div className="flex gap-4">
          <button
            onClick={() => resetMultiShot()}
            disabled={isGenerating}
            className="flex-1 py-3 border border-white/20 rounded-lg text-gray-300 hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Generate New Video
          </button>
          <a
            href={finalVideoResult.playbackUrl}
            download
            className="flex-1 py-3 bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white rounded-lg text-center hover:from-pink-600 hover:to-fuchsia-600 transition-colors"
          >
            Download Video
          </a>
        </div>
      )}

      {/* Prompt preview */}
      <details className="bg-white/5 rounded-xl border border-white/10 backdrop-blur-sm">
        <summary className="p-4 cursor-pointer font-medium text-gray-300">
          View Production Prompt
        </summary>
        <div className="px-4 pb-4">
          <pre className="text-sm text-gray-400 whitespace-pre-wrap font-mono">
            {productionPrompt.prompt}
          </pre>
        </div>
      </details>
    </div>
  );
}
