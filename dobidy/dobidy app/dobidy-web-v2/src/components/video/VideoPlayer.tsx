'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { GeneratedVideo, SceneMarker } from '@/lib/types';
import type Hls from 'hls.js';

interface VideoPlayerProps {
  video: GeneratedVideo;
  onClose?: () => void;
  // Audio composition props
  narrationDataUrl?: string;
  musicUrl?: string;
  musicVolume?: number;
  sceneMarkers?: SceneMarker[];
}

export function VideoPlayer({
  video,
  onClose,
  narrationDataUrl,
  musicUrl,
  musicVolume = 0.3,
  sceneMarkers,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const narrationRef = useRef<HTMLAudioElement>(null);
  const musicRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const mountedRef = useRef(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    const videoEl = videoRef.current;
    if (!videoEl) return;

    const loadHls = async () => {
      try {
        if (!video.hlsUrl || video.hlsUrl === '') {
          if (mountedRef.current) {
            setLoadError('Video URL is missing or invalid');
          }
          return;
        }

        const isHlsUrl = video.hlsUrl.includes('.m3u8') || video.hlsUrl.includes('/hls/');

        if (!isHlsUrl) {
          videoEl.src = video.hlsUrl;
          return;
        }

        const HlsModule = await import('hls.js');
        const HlsClass = HlsModule.default;

        if (!mountedRef.current) return;

        if (HlsClass.isSupported() && hlsRef.current === null) {
          const hls = new HlsClass();
          hlsRef.current = hls;

          hls.on(HlsClass.Events.ERROR, (_event, data) => {
            if (data?.fatal) {
              let errorMessage = 'Failed to load video stream';
              if (data.type === HlsClass.ErrorTypes.NETWORK_ERROR) {
                errorMessage = data.response?.code === 404 ? 'Video not found' : 'Network error loading video';
              } else if (data.type === HlsClass.ErrorTypes.MEDIA_ERROR) {
                errorMessage = 'Video format not supported';
              }
              if (mountedRef.current) {
                setLoadError(errorMessage);
              }
            }
          });

          hls.loadSource(video.hlsUrl);
          hls.attachMedia(videoEl);
        } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
          videoEl.src = video.hlsUrl;
        } else if (mountedRef.current) {
          setLoadError('HLS not supported in this browser');
        }
      } catch (err) {
        console.error('Failed to initialize HLS player:', err);
        if (mountedRef.current) {
          setLoadError('Failed to load video player');
        }
      }
    };

    loadHls();

    return () => {
      mountedRef.current = false;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [video.hlsUrl]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Set up music volume
  useEffect(() => {
    const musicEl = musicRef.current;
    if (musicEl && musicUrl) {
      musicEl.volume = musicVolume;
    }
  }, [musicUrl, musicVolume]);

  // Sync audio with video playback
  const syncAudioPlayback = useCallback((playing: boolean) => {
    const narrationEl = narrationRef.current;
    const musicEl = musicRef.current;

    if (playing) {
      if (narrationEl && narrationDataUrl) {
        narrationEl.play().catch((e) => console.warn('Narration play failed:', e));
      }
      if (musicEl && musicUrl) {
        musicEl.play().catch((e) => console.warn('Music play failed:', e));
      }
    } else {
      if (narrationEl) {
        narrationEl.pause();
      }
      if (musicEl) {
        musicEl.pause();
      }
    }
  }, [narrationDataUrl, musicUrl]);

  // Sync audio seek with video
  const syncAudioSeek = useCallback((time: number) => {
    const narrationEl = narrationRef.current;
    const musicEl = musicRef.current;

    if (narrationEl && narrationDataUrl) {
      narrationEl.currentTime = time;
    }
    if (musicEl && musicUrl) {
      // For music, we might loop, so use modulo of music duration
      if (musicEl.duration) {
        musicEl.currentTime = time % musicEl.duration;
      } else {
        musicEl.currentTime = time;
      }
    }
  }, [narrationDataUrl, musicUrl]);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      syncAudioPlayback(false);
    } else {
      el.play();
      syncAudioPlayback(true);
    }
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (el && el.duration) {
      setProgress((el.currentTime / el.duration) * 100);
    }
  };

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (el) {
      setDuration(el.duration);
    }
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = videoRef.current;
    if (!el) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    const newTime = percent * el.duration;
    el.currentTime = newTime;
    syncAudioSeek(newTime);
  };

  const toggleFullscreen = () => {
    const container = videoRef.current?.parentElement?.parentElement;
    if (!container) return;
    if (!isFullscreen) {
      container.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const formatTime = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-gray-900 rounded-xl overflow-hidden shadow-xl">
      {onClose && (
        <div className="flex justify-end p-2 bg-gray-800">
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors" aria-label="Close video">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      <div className="relative bg-black aspect-video">
        <video
          ref={videoRef}
          className="w-full h-full"
          poster={video.thumbnailUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={() => {
            setIsPlaying(true);
            syncAudioPlayback(true);
          }}
          onPause={() => {
            setIsPlaying(false);
            syncAudioPlayback(false);
          }}
          onError={(e) => {
            const videoEl = e.currentTarget;
            if (videoEl.error) {
              let errorMsg = 'Failed to load video';
              switch (videoEl.error.code) {
                case 1: errorMsg = 'Video loading was aborted'; break;
                case 2: errorMsg = 'Network error while loading video'; break;
                case 3: errorMsg = 'Video format is not supported'; break;
                case 4: errorMsg = 'Video source is not supported or not found'; break;
              }
              setLoadError(errorMsg);
            }
          }}
          playsInline
        />

        {/* Hidden audio elements for narration and music */}
        {narrationDataUrl && (
          <audio
            ref={narrationRef}
            src={narrationDataUrl}
            preload="auto"
            className="hidden"
          />
        )}
        {musicUrl && (
          <audio
            ref={musicRef}
            src={musicUrl}
            preload="auto"
            loop
            className="hidden"
          />
        )}

        {loadError && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80">
            <div className="text-center p-6">
              <svg className="w-12 h-12 text-red-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-white font-medium">{loadError}</p>
            </div>
          </div>
        )}

        {!isPlaying && !loadError && (
          <button onClick={togglePlay} className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/40 transition-colors">
            <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center">
              <svg className="w-8 h-8 text-gray-900 ml-1" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          </button>
        )}
      </div>

      <div className="p-4 bg-gray-800">
        {/* Scene markers display */}
        {sceneMarkers && sceneMarkers.length > 0 && duration > 0 && (
          <div className="flex gap-1 mb-2">
            {sceneMarkers.map((marker) => (
              <div
                key={marker.sceneNumber}
                className="h-1 bg-white/20 rounded"
                style={{ flex: `${marker.endSeconds - marker.startSeconds}` }}
                title={`Scene ${marker.sceneNumber}: ${marker.startSeconds}-${marker.endSeconds}s`}
              />
            ))}
          </div>
        )}
        <div onClick={seek} className="h-2 bg-gray-700 rounded-full cursor-pointer mb-3 overflow-hidden relative">
          <div className="h-full bg-gradient-to-r from-pink-500 to-fuchsia-500 transition-all duration-100" style={{ width: `${progress}%` }} />
          {/* Scene marker lines */}
          {sceneMarkers && duration > 0 && sceneMarkers.slice(1).map((marker) => (
            <div
              key={marker.sceneNumber}
              className="absolute top-0 bottom-0 w-0.5 bg-white/50"
              style={{ left: `${(marker.startSeconds / duration) * 100}%` }}
            />
          ))}
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={togglePlay} className="w-10 h-10 rounded-full bg-white flex items-center justify-center hover:bg-gray-100 transition-colors">
              {isPlaying ? (
                <svg className="w-5 h-5 text-gray-900" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-gray-900 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>
            <span className="text-sm text-gray-400 font-mono">
              {formatTime(videoRef.current?.currentTime || 0)} / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Audio indicator */}
            {(narrationDataUrl || musicUrl) && (
              <div className="flex items-center gap-1 text-xs text-gray-500">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071a1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243a1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828a1 1 0 010-1.415z" clipRule="evenodd" />
                </svg>
                {narrationDataUrl && <span>Narration</span>}
                {narrationDataUrl && musicUrl && <span>+</span>}
                {musicUrl && <span>Music</span>}
              </div>
            )}
            <button onClick={toggleFullscreen} className="text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
