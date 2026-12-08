'use client';

import { useEffect, useRef, useState } from 'react';
import type { GeneratedVideo } from '@/lib/types';
import type Hls from 'hls.js';

interface VideoPlayerProps {
  video: GeneratedVideo;
  onClose?: () => void;
}

export function VideoPlayer({ video, onClose }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const mountedRef = useRef(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    // Reset mounted flag on each effect run (URL change)
    mountedRef.current = true;
    const videoEl = videoRef.current;
    if (!videoEl) return;

    // Dynamic import hls.js
    const loadHls = async () => {
      try {
        // Validate URL before loading
        if (!video.hlsUrl || video.hlsUrl === '') {
          console.error('Invalid HLS URL:', video.hlsUrl);
          if (mountedRef.current) {
            setLoadError('Video URL is missing or invalid');
          }
          return;
        }

        console.log('Video data:', {
          videoId: video.videoId,
          hlsUrl: video.hlsUrl,
          playbackUrl: video.playbackUrl,
          thumbnailUrl: video.thumbnailUrl,
        });

        // Check if URL is HLS (.m3u8) or direct video
        const isHlsUrl = video.hlsUrl.includes('.m3u8') || video.hlsUrl.includes('/hls/');

        // If it's not HLS, use native video playback
        if (!isHlsUrl) {
          console.log('Using native video playback for direct URL:', video.hlsUrl);
          videoEl.src = video.hlsUrl;
          return;
        }

        const HlsModule = await import('hls.js');
        const HlsClass = HlsModule.default;

        // Check if component is still mounted after async import
        if (!mountedRef.current) return;

        if (HlsClass.isSupported() && hlsRef.current === null) {
          const hls = new HlsClass();
          hlsRef.current = hls;

          // Add error event listeners
          hls.on(HlsClass.Events.ERROR, (_event, data) => {
            // Log full error data for debugging
            console.error('HLS error event:', {
              fatal: data?.fatal,
              type: data?.type,
              details: data?.details,
              url: data?.url,
              reason: data?.reason,
              response: data?.response,
              rawData: data,
            });

            if (data?.fatal) {
              // Provide more specific error messages
              let errorMessage = 'Failed to load video stream';

              // Check if we have error type information
              if (data.type) {
                if (data.type === HlsClass.ErrorTypes.NETWORK_ERROR) {
                  errorMessage = data.response?.code === 404
                    ? 'Video not found'
                    : 'Network error loading video';
                } else if (data.type === HlsClass.ErrorTypes.MEDIA_ERROR) {
                  errorMessage = 'Video format not supported';
                }
              } else {
                // If no error type, provide more generic message
                errorMessage = 'Unable to load video. Please check your network connection and try again.';
              }

              // Only update state if component is still mounted
              if (mountedRef.current) {
                setLoadError(errorMessage);
              }

              // Try to recover from fatal errors
              try {
                if (data.type === HlsClass.ErrorTypes.NETWORK_ERROR) {
                  console.log('Attempting to recover from network error...');
                  hls.startLoad();
                } else if (data.type === HlsClass.ErrorTypes.MEDIA_ERROR) {
                  console.log('Attempting to recover from media error...');
                  hls.recoverMediaError();
                } else {
                  // Cannot recover or unknown error type
                  console.log('Cannot recover from error, destroying HLS instance');
                  hls.destroy();
                  hlsRef.current = null;

                  // Try fallback to direct playback URL if available
                  if (mountedRef.current && videoEl && video.playbackUrl !== video.hlsUrl) {
                    console.log('Attempting fallback to direct playback URL:', video.playbackUrl);
                    videoEl.src = video.playbackUrl;
                    setLoadError(null); // Clear error since we're trying fallback
                  }
                }
              } catch (recoveryError) {
                console.error('Error during HLS recovery attempt:', recoveryError);
                if (mountedRef.current) {
                  setLoadError('Failed to load video');
                }
              }
            }
          });

          console.log('Loading HLS source:', video.hlsUrl);
          hls.loadSource(video.hlsUrl);
          hls.attachMedia(videoEl);
        } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
          // Native HLS support (Safari)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Only reload when hlsUrl changes; other video properties are used for logging/fallback only
  }, [video.hlsUrl]);

  // Sync fullscreen state with browser
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;

    if (isPlaying) {
      el.pause();
    } else {
      el.play();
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
    el.currentTime = percent * el.duration;
  };

  const toggleFullscreen = () => {
    const container = videoRef.current?.parentElement?.parentElement;
    if (!container) return;

    if (!isFullscreen) {
      container.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    // State will be updated by fullscreenchange event listener
  };

  const formatTime = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-gray-900 rounded-xl overflow-hidden shadow-xl">
      {/* Close button */}
      {onClose && (
        <div className="flex justify-end p-2 bg-gray-800">
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
            aria-label="Close video"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Video container */}
      <div className="relative bg-black aspect-video">
        <video
          ref={videoRef}
          className="w-full h-full"
          poster={video.thumbnailUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onError={(e) => {
            console.error('Video element error:', e);
            const videoEl = e.currentTarget;
            if (videoEl.error) {
              console.error('Video error details:', {
                code: videoEl.error.code,
                message: videoEl.error.message,
              });

              let errorMsg = 'Failed to load video';
              switch (videoEl.error.code) {
                case 1: // MEDIA_ERR_ABORTED
                  errorMsg = 'Video loading was aborted';
                  break;
                case 2: // MEDIA_ERR_NETWORK
                  errorMsg = 'Network error while loading video';
                  break;
                case 3: // MEDIA_ERR_DECODE
                  errorMsg = 'Video format is not supported';
                  break;
                case 4: // MEDIA_ERR_SRC_NOT_SUPPORTED
                  errorMsg = 'Video source is not supported or not found';
                  break;
              }
              setLoadError(errorMsg);
            }
          }}
          playsInline
        />

        {/* Error overlay */}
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

        {/* Play overlay */}
        {!isPlaying && !loadError && (
          <button
            onClick={togglePlay}
            className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/40 transition-colors"
          >
            <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center">
              <svg className="w-8 h-8 text-gray-900 ml-1" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="p-4 bg-gray-800">
        {/* Progress bar */}
        <div
          onClick={seek}
          className="h-2 bg-gray-700 rounded-full cursor-pointer mb-3 overflow-hidden"
        >
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Control buttons */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={togglePlay}
              className="w-10 h-10 rounded-full bg-white flex items-center justify-center hover:bg-gray-100 transition-colors"
            >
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

          <button
            onClick={toggleFullscreen}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
