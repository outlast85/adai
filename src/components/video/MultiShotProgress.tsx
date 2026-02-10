'use client';

import { useMemo } from 'react';
import type { MultiShotStage, ShotStatus } from '@/lib/types';
import type { FFmpegCapabilityResult } from '@/lib/ffmpeg/ffmpeg-stitch-service';

interface MultiShotProgressProps {
  stage: MultiShotStage;
  shots: ShotStatus[];
  progress: number;
  message?: string;
  /** Whether audio is enabled (affects stage display) */
  hasAudio?: boolean;
  /** Whether some shots failed but generation continued */
  hasPartialFailure?: boolean;
  /** Callback to retry all failed shots */
  onRetryFailed?: () => void;
  /** FFmpeg capability result for degraded warning */
  ffmpegCapability?: FFmpegCapabilityResult | null;
}

/**
 * Multi-Shot Progress Component
 *
 * Displays a progress visualization for multi-shot video generation:
 * Without audio: 3 stages (Images -> Videos -> Stitch)
 * With audio: 4 stages (Images -> Videos -> Audio -> Mix & Export)
 */
export function MultiShotProgress({
  stage,
  shots,
  progress,
  message,
  hasAudio = false,
  hasPartialFailure = false,
  onRetryFailed,
  ffmpegCapability,
}: MultiShotProgressProps) {
  // Determine which stage we're in
  const stageIndex = useMemo(() => {
    if (hasAudio) {
      // 4-stage flow with audio
      switch (stage) {
        case 'idle':
          return -1;
        case 'generating_images':
          return 0;
        case 'generating_videos':
          return 1;
        case 'generating_audio':
          return 2;
        case 'mixing_audio':
        case 'stitching':
          return 3;
        case 'completed':
          return 4;
        case 'failed':
          return -1;
        default:
          return -1;
      }
    } else {
      // 3-stage flow without audio
      switch (stage) {
        case 'idle':
          return -1;
        case 'generating_images':
          return 0;
        case 'generating_videos':
          return 1;
        case 'stitching':
        case 'mixing_audio':
          return 2;
        case 'completed':
          return 3;
        case 'failed':
          return -1;
        default:
          return -1;
      }
    }
  }, [stage, hasAudio]);

  // Stage definitions based on whether audio is enabled
  const stages = useMemo(() => {
    if (hasAudio) {
      return [
        { label: 'Images', icon: '\u{1F5BC}\uFE0F' },
        { label: 'Videos', icon: '\u{1F3AC}' },
        { label: 'Audio', icon: '\u{1F3B5}' },
        { label: 'Mix & Export', icon: '\u2702\uFE0F' },
      ];
    }
    return [
      { label: 'Generate Images', icon: '\u{1F5BC}\uFE0F' },
      { label: 'Generate Videos', icon: '\u{1F3AC}' },
      { label: 'Stitch & Transitions', icon: '\u2702\uFE0F' },
    ];
  }, [hasAudio]);

  return (
    <div className="bg-white/5 rounded-xl p-6 border border-white/10 backdrop-blur-sm space-y-6">
      {/* FFmpeg degraded capability warning */}
      {ffmpegCapability?.capability === 'degraded' && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg px-4 py-3 flex items-start gap-2">
          <span className="text-yellow-400 text-sm mt-0.5">{'\u26A0\uFE0F'}</span>
          <p className="text-yellow-400 text-sm">
            {ffmpegCapability.reason}
          </p>
        </div>
      )}

      {/* Overall Progress Bar */}
      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-sm font-medium text-white">
            Multi-Shot Generation
          </span>
          <span className="text-sm text-gray-400">{Math.round(progress)}%</span>
        </div>
        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-pink-500 to-fuchsia-500 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        {message && (
          <p className="text-xs text-gray-500">{message}</p>
        )}
      </div>

      {/* Stage Indicators */}
      <div className="flex justify-between items-center">
        {stages.map((s, index) => {
          const isActive = index === stageIndex;
          const isComplete = index < stageIndex || stage === 'completed';
          const isPending = index > stageIndex;

          return (
            <div key={s.label} className="flex-1 flex flex-col items-center gap-2">
              {/* Stage icon */}
              <div
                className={`
                  w-10 h-10 rounded-full flex items-center justify-center text-lg
                  transition-all duration-300
                  ${isComplete
                    ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                    : isActive
                      ? 'bg-pink-500/20 text-pink-400 border border-pink-500/50 animate-pulse'
                      : 'bg-white/5 text-gray-500 border border-white/10'
                  }
                `}
              >
                {isComplete ? '\u2713' : s.icon}
              </div>
              {/* Stage label */}
              <span
                className={`text-xs text-center ${
                  isActive ? 'text-pink-400 font-medium' : 'text-gray-500'
                }`}
              >
                {s.label}
              </span>
              {/* Connector line */}
              {index < stages.length - 1 && (
                <div
                  className={`absolute top-5 left-1/2 w-full h-0.5 -translate-y-1/2 ${
                    index < stageIndex ? 'bg-green-500/30' : 'bg-white/10'
                  }`}
                  style={{ left: '60%', width: '80%' }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Shot Progress Grid */}
      {shots.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-gray-300">Shot Progress</h4>
          <div className="grid grid-cols-3 gap-3">
            {shots.map((shot) => (
              <ShotProgressCard key={shot.shotNumber} shot={shot} stage={stage} />
            ))}
          </div>
        </div>
      )}

      {/* Retry All Failed button */}
      {hasPartialFailure && onRetryFailed && (
        <div className="flex justify-center">
          <button
            onClick={onRetryFailed}
            className="px-4 py-2 bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white text-sm rounded-lg hover:from-pink-600 hover:to-fuchsia-600 transition-colors font-medium"
          >
            Retry All Failed
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Individual Shot Progress Card
 */
function ShotProgressCard({
  shot,
  stage,
}: {
  shot: ShotStatus;
  stage: MultiShotStage;
}) {
  // Determine what to show based on current stage
  const showImage = stage === 'generating_images' || shot.imageStatus !== 'pending';
  const showVideo = ['generating_videos', 'generating_audio', 'mixing_audio', 'stitching', 'completed'].includes(stage) || shot.videoStatus !== 'pending';

  const isImageActive = stage === 'generating_images' && shot.imageStatus === 'generating';
  const isVideoActive = stage === 'generating_videos' && shot.videoStatus === 'generating';

  return (
    <div
      className={`
        bg-white/5 rounded-lg p-3 border transition-all duration-300
        ${isImageActive || isVideoActive
          ? 'border-pink-500/50 ring-1 ring-pink-500/20'
          : 'border-white/10'
        }
      `}
    >
      {/* Shot header */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-gray-400">
          Shot {shot.shotNumber}
        </span>
        {shot.videoStatus === 'completed' && (
          <span className="text-xs text-green-400">{'\u2713'}</span>
        )}
        {(shot.imageStatus === 'failed' || shot.videoStatus === 'failed') && (
          <span className="text-xs text-red-400">{'\u2717'}</span>
        )}
      </div>

      {/* Image thumbnail */}
      <div className="aspect-video bg-black/20 rounded mb-2 overflow-hidden">
        {shot.imageUrl ? (
          <img
            src={shot.imageUrl}
            alt={`Shot ${shot.shotNumber}`}
            className="w-full h-full object-cover"
          />
        ) : shot.imageStatus === 'generating' ? (
          <div className="w-full h-full flex items-center justify-center">
            <div className="w-5 h-5 border-2 border-pink-500/30 border-t-pink-500 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-600">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
      </div>

      {/* Video progress */}
      {showVideo && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-gray-500">Video</span>
            <span className="text-gray-400">
              {shot.videoStatus === 'completed'
                ? '100%'
                : shot.videoStatus === 'generating'
                  ? `${shot.videoProgress || 0}%`
                  : shot.videoStatus === 'failed'
                    ? 'Failed'
                    : 'Pending'}
            </span>
          </div>
          <div className="h-1 bg-white/10 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                shot.videoStatus === 'completed'
                  ? 'bg-green-500'
                  : shot.videoStatus === 'failed'
                    ? 'bg-red-500'
                    : 'bg-gradient-to-r from-pink-500 to-fuchsia-500'
              }`}
              style={{
                width:
                  shot.videoStatus === 'completed'
                    ? '100%'
                    : shot.videoStatus === 'failed'
                      ? '100%'
                      : `${shot.videoProgress || 0}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Error message */}
      {(shot.imageError || shot.videoError) && (
        <p className="text-xs text-red-400 mt-1 truncate">
          {shot.imageError || shot.videoError}
        </p>
      )}
    </div>
  );
}

export default MultiShotProgress;
