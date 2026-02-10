'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useWizardStore, useStoreHydrated } from '@/store/wizard-store';
import { useMultiShotGeneration } from '@/hooks/useMultiShotGeneration';
import { VideoPlayer } from '@/components/video/VideoPlayer';
import { VideoConfigPanel } from '@/components/video/VideoConfigPanel';
import { MultiShotProgress } from '@/components/video/MultiShotProgress';
import { AudioConfigPanel } from '@/components/audio/AudioConfigPanel';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { videoComposer, type CompositionResult } from '@/lib/video/video-composer';
import type { BeatStyleKey } from '@/services/image-service';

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
    audioConfig,
    setAudioConfig,
    multiShotConfig,
    setMultiShotConfig,
  } = useWizardStore();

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

  const finalVideoResult = multiShotVideoUrl
    ? { playbackUrl: multiShotVideoUrl, hlsUrl: '', thumbnailUrl: '', videoId: 'multishot' }
    : null;

  const selectedStyle = useMemo((): BeatStyleKey => {
    if (!beatsResponse?.beats) return 'cinematic';
    const beat1 = beatsResponse.beats.find((b) => b.beatNumber === 1);
    const styleIndex = beat1?.selectedImage ?? 0;
    const styles: BeatStyleKey[] = ['cinematic', 'lifestyle', 'commercial'];
    return styles[styleIndex] || 'cinematic';
  }, [beatsResponse]);

  const [compositionResult, setCompositionResult] = useState<CompositionResult | null>(null);
  const [isComposing, setIsComposing] = useState(false);

  useEffect(() => {
    setCurrentStep(7);
  }, [setCurrentStep]);

  useEffect(() => {
    if (hasHydrated && !productionPrompt) {
      router.replace('/step/6');
    }
  }, [hasHydrated, productionPrompt, router]);

  const narrationText = selectedScenario?.spokenLine;
  const hasAudio = audioConfig.ttsEnabled || audioConfig.musicEnabled;
  const videoDuration = (multiShotConfig.shotCount * multiShotConfig.shotDuration) -
    ((multiShotConfig.shotCount - 1) * (multiShotConfig.transitionDuration || 0.5));

  // Compose audio when video generation completes
  useEffect(() => {
    const videoUrl = finalVideoResult?.playbackUrl;
    if (!videoUrl) {
      setCompositionResult(null);
      return;
    }

    if (!hasAudio) {
      setCompositionResult(null);
      return;
    }

    const composeAudio = async () => {
      setIsComposing(true);
      try {
        const result = await videoComposer.compose({
          videoUrl,
          narrationText,
          audioConfig,
          videoDuration,
        });
        setCompositionResult(result);
      } catch {
        setCompositionResult(null);
      } finally {
        setIsComposing(false);
      }
    };

    composeAudio();
  }, [finalVideoResult, audioConfig, narrationText, videoDuration, hasAudio]);

  const handleGenerateVideo = async () => {
    if (!productionPrompt) return;
    if (!beatsResponse?.beats || !creativeBrief) return;

    const audioConfigForGeneration = hasAudio ? {
      ttsEnabled: audioConfig.ttsEnabled,
      voice: audioConfig.voice,
      voiceSpeed: audioConfig.voiceSpeed,
      musicEnabled: audioConfig.musicEnabled,
      musicTrackId: audioConfig.musicTrackId,
      musicVolume: audioConfig.musicVolume,
      narrationVolume: 1.0,
    } : undefined;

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
        <Alert type="error" message={displayError} />
      )}

      {/* Video Configuration */}
      {!isGenerating && !finalVideoResult && (
        <VideoConfigPanel config={multiShotConfig} onChange={setMultiShotConfig} />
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
        <Alert type="success" message="Your video is ready!" />
      )}

      {/* Video player */}
      {finalVideoResult && (
        <>
          {isComposing && (
            <div className="flex items-center gap-2 text-gray-400 text-sm">
              <Spinner size="sm" />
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

      {/* Audio Configuration */}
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
              onClick={() => cancelMultiShot()}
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
