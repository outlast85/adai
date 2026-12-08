import React, { useState, useEffect, useRef } from 'react';

// Video Player Component with HLS Support
// Works with api.video and other HLS streaming platforms

export default function VideoGeneratorApp() {
  const [prompt, setPrompt] = useState('');
  const [currentJob, setCurrentJob] = useState(null);
  const [videos, setVideos] = useState([]);
  const [activeVideo, setActiveVideo] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const pollingIntervalRef = useRef(null);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, []);

  // Generate video from prompt
  const generateVideo = async () => {
    if (!prompt.trim()) return;

    setError(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/videos/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 'demo-user', // Replace with actual user ID
          prompt: prompt,
          options: {
            duration: 5,
            aspectRatio: '16:9'
          }
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Generation failed');
      }

      setCurrentJob(data);
      pollJobStatus(data.jobId);
    } catch (err) {
      console.error('Generation failed:', err);
      setError(err.message);
      setIsGenerating(false);
    }
  };

  // Poll job status until complete
  const pollJobStatus = (jobId) => {
    // Clear existing interval first
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
    }

    pollingIntervalRef.current = setInterval(async () => {
      try {
        const response = await fetch(`/api/videos/status/${jobId}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Status check failed');
        }

        setCurrentJob(data);

        if (data.status === 'completed') {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
          // Publish to api.video
          await publishVideo(jobId);
        } else if (data.status === 'failed') {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
          setError(data.error || 'Video generation failed');
          setIsGenerating(false);
        }
      } catch (err) {
        console.error('Status check failed:', err);
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
        setError(err.message);
        setIsGenerating(false);
      }
    }, 3000);
  };

  // Publish video to api.video
  const publishVideo = async (jobId) => {
    try {
      const response = await fetch(`/api/videos/publish/${jobId}`, {
        method: 'POST'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Publish failed');
      }

      setVideos(prev => [data, ...prev]);
      setActiveVideo(data);
      setIsGenerating(false);
      setPrompt('');
      setCurrentJob(null);
    } catch (err) {
      console.error('Publish failed:', err);
      setError(err.message);
      setIsGenerating(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0a0e27 0%, #1a1f3a 100%)',
      fontFamily: '"Space Mono", monospace',
      color: '#e8f4f8'
    }}>
      {/* Header */}
      <header style={{
        padding: '2rem 3rem',
        borderBottom: '2px solid rgba(0, 255, 157, 0.2)',
        background: 'rgba(0, 0, 0, 0.3)',
        backdropFilter: 'blur(10px)'
      }}>
        <h1 style={{
          margin: 0,
          fontSize: '2.5rem',
          fontWeight: 700,
          background: 'linear-gradient(90deg, #00ff9d 0%, #00b8ff 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          letterSpacing: '-0.02em'
        }}>
          AI Video Studio
        </h1>
        <p style={{
          margin: '0.5rem 0 0 0',
          opacity: 0.7,
          fontSize: '0.95rem'
        }}>
          Generate videos from text prompts • Powered by AI
        </p>
      </header>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 400px',
        gap: '2rem',
        padding: '2rem 3rem',
        maxWidth: '1800px',
        margin: '0 auto'
      }}>
        {/* Main Content - Video Player */}
        <div>
          {activeVideo ? (
            <VideoPlayer video={activeVideo} />
          ) : isGenerating ? (
            <GeneratingState currentJob={currentJob} />
          ) : (
            <EmptyState />
          )}
        </div>

        {/* Sidebar - Generator & Library */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Generator */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(0, 255, 157, 0.2)',
            borderRadius: '16px',
            padding: '1.5rem',
            boxShadow: '0 8px 32px rgba(0, 255, 157, 0.1)'
          }}>
            <h2 style={{
              margin: '0 0 1rem 0',
              fontSize: '1.2rem',
              fontWeight: 600,
              color: '#00ff9d'
            }}>
              Generate Video
            </h2>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your video... (e.g., 'A serene sunset over ocean waves')"
              disabled={isGenerating}
              style={{
                width: '100%',
                minHeight: '120px',
                padding: '1rem',
                background: 'rgba(0, 0, 0, 0.4)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                color: '#e8f4f8',
                fontFamily: '"Space Mono", monospace',
                fontSize: '0.9rem',
                resize: 'vertical',
                outline: 'none',
                transition: 'border 0.3s',
                marginBottom: '1rem'
              }}
              onFocus={(e) => e.target.style.borderColor = 'rgba(0, 255, 157, 0.5)'}
              onBlur={(e) => e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)'}
            />

            <button
              onClick={generateVideo}
              disabled={!prompt.trim() || isGenerating}
              style={{
                width: '100%',
                padding: '1rem',
                background: isGenerating 
                  ? 'rgba(100, 100, 100, 0.3)' 
                  : 'linear-gradient(135deg, #00ff9d 0%, #00b8ff 100%)',
                border: 'none',
                borderRadius: '12px',
                color: '#0a0e27',
                fontFamily: '"Space Mono", monospace',
                fontSize: '1rem',
                fontWeight: 600,
                cursor: isGenerating ? 'not-allowed' : 'pointer',
                transition: 'transform 0.2s, box-shadow 0.2s',
                boxShadow: isGenerating 
                  ? 'none' 
                  : '0 4px 20px rgba(0, 255, 157, 0.3)'
              }}
              onMouseEnter={(e) => {
                if (!isGenerating) {
                  e.target.style.transform = 'translateY(-2px)';
                  e.target.style.boxShadow = '0 6px 30px rgba(0, 255, 157, 0.5)';
                }
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = 'translateY(0)';
                e.target.style.boxShadow = '0 4px 20px rgba(0, 255, 157, 0.3)';
              }}
            >
              {isGenerating ? '⏳ Generating...' : '✨ Generate Video'}
            </button>

            {/* Error Display */}
            {error && (
              <div
                style={{
                  marginTop: '1rem',
                  padding: '0.75rem 1rem',
                  background: 'rgba(255, 68, 68, 0.1)',
                  border: '1px solid rgba(255, 68, 68, 0.3)',
                  borderRadius: '8px',
                  color: '#ff6b6b',
                  fontSize: '0.85rem'
                }}
              >
                <strong>Error:</strong> {error}
                <button
                  onClick={() => setError(null)}
                  style={{
                    float: 'right',
                    background: 'none',
                    border: 'none',
                    color: '#ff6b6b',
                    cursor: 'pointer',
                    fontSize: '1rem',
                    lineHeight: 1
                  }}
                >
                  ×
                </button>
              </div>
            )}
          </div>

          {/* Video Library */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(0, 255, 157, 0.2)',
            borderRadius: '16px',
            padding: '1.5rem',
            flex: 1,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}>
            <h2 style={{
              margin: '0 0 1rem 0',
              fontSize: '1.2rem',
              fontWeight: 600,
              color: '#00ff9d'
            }}>
              Your Videos
            </h2>

            <div style={{
              flex: 1,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem'
            }}>
              {videos.length === 0 ? (
                <p style={{
                  textAlign: 'center',
                  opacity: 0.5,
                  margin: '2rem 0',
                  fontSize: '0.9rem'
                }}>
                  No videos yet
                </p>
              ) : (
                videos.map((video) => (
                  <VideoThumbnail
                    key={video.id}
                    video={video}
                    isActive={activeVideo?.id === video.id}
                    onClick={() => setActiveVideo(video)}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Video Player Component
function VideoPlayer({ video }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);

  useEffect(() => {
    // Cleanup previous HLS instance
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (videoRef.current) {
      // Reset playback state
      setIsPlaying(false);
      setProgress(0);

      // Load HLS if needed
      if (video.hlsUrl && window.Hls && window.Hls.isSupported()) {
        const hls = new window.Hls();
        hls.loadSource(video.hlsUrl);
        hls.attachMedia(videoRef.current);
        hlsRef.current = hls;

        hls.on(window.Hls.Events.ERROR, (event, data) => {
          console.error('HLS error:', data);
        });
      } else if (video.playbackUrl) {
        videoRef.current.src = video.playbackUrl;
      }
    }

    // Cleanup on unmount or video change
    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [video]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setProgress((videoRef.current.currentTime / videoRef.current.duration) * 100);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const seek = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    if (videoRef.current) {
      videoRef.current.currentTime = percent * videoRef.current.duration;
    }
  };

  return (
    <div style={{
      background: 'rgba(0, 0, 0, 0.5)',
      border: '1px solid rgba(0, 255, 157, 0.2)',
      borderRadius: '20px',
      overflow: 'hidden',
      boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
    }}>
      {/* Video Element */}
      <div style={{ position: 'relative', paddingBottom: '56.25%', background: '#000' }}>
        <video
          ref={videoRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%'
          }}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
      </div>

      {/* Custom Controls */}
      <div style={{
        padding: '1.5rem',
        background: 'rgba(10, 14, 39, 0.95)',
        borderTop: '1px solid rgba(0, 255, 157, 0.2)'
      }}>
        {/* Progress Bar */}
        <div
          onClick={seek}
          style={{
            height: '6px',
            background: 'rgba(255, 255, 255, 0.1)',
            borderRadius: '3px',
            cursor: 'pointer',
            marginBottom: '1rem',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          <div style={{
            height: '100%',
            width: `${progress}%`,
            background: 'linear-gradient(90deg, #00ff9d 0%, #00b8ff 100%)',
            borderRadius: '3px',
            transition: 'width 0.1s'
          }} />
        </div>

        {/* Controls Row */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '1rem'
        }}>
          <button
            onClick={togglePlay}
            style={{
              width: '48px',
              height: '48px',
              background: 'linear-gradient(135deg, #00ff9d 0%, #00b8ff 100%)',
              border: 'none',
              borderRadius: '50%',
              color: '#0a0e27',
              fontSize: '1.2rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'transform 0.2s',
              flexShrink: 0
            }}
            onMouseEnter={(e) => e.target.style.transform = 'scale(1.1)'}
            onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
          >
            {isPlaying ? '⏸' : '▶'}
          </button>

          <div style={{
            fontSize: '0.85rem',
            opacity: 0.7,
            fontVariantNumeric: 'tabular-nums'
          }}>
            {formatTime(videoRef.current?.currentTime || 0)} / {formatTime(duration)}
          </div>

          <div style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <span style={{ fontSize: '1rem' }}>🔊</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={volume}
              onChange={(e) => {
                const vol = parseFloat(e.target.value);
                setVolume(vol);
                if (videoRef.current) videoRef.current.volume = vol;
              }}
              style={{
                flex: 1,
                height: '4px',
                background: 'rgba(255, 255, 255, 0.1)',
                borderRadius: '2px',
                outline: 'none',
                cursor: 'pointer'
              }}
            />
          </div>
        </div>

        {/* Video Info */}
        <div style={{
          marginTop: '1rem',
          paddingTop: '1rem',
          borderTop: '1px solid rgba(255, 255, 255, 0.05)'
        }}>
          <p style={{
            margin: 0,
            fontSize: '0.85rem',
            opacity: 0.7
          }}>
            <strong style={{ color: '#00ff9d' }}>Prompt:</strong> {video.prompt}
          </p>
        </div>
      </div>
    </div>
  );
}

// Video Thumbnail Component
function VideoThumbnail({ video, isActive, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex',
        gap: '0.75rem',
        padding: '0.75rem',
        background: isActive 
          ? 'rgba(0, 255, 157, 0.1)' 
          : 'rgba(255, 255, 255, 0.02)',
        border: `1px solid ${isActive ? 'rgba(0, 255, 157, 0.5)' : 'rgba(255, 255, 255, 0.05)'}`,
        borderRadius: '12px',
        cursor: 'pointer',
        transition: 'all 0.2s'
      }}
      onMouseEnter={(e) => {
        if (!isActive) {
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
          e.currentTarget.style.borderColor = 'rgba(0, 255, 157, 0.3)';
        }
      }}
      onMouseLeave={(e) => {
        if (!isActive) {
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.02)';
          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.05)';
        }
      }}
    >
      <div style={{
        width: '80px',
        height: '45px',
        background: video.thumbnailUrl 
          ? `url(${video.thumbnailUrl}) center/cover` 
          : 'rgba(0, 0, 0, 0.5)',
        borderRadius: '6px',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '1.5rem'
      }}>
        {!video.thumbnailUrl && '🎬'}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{
          margin: '0 0 0.25rem 0',
          fontSize: '0.85rem',
          fontWeight: 500,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }}>
          {video.prompt.substring(0, 40)}...
        </p>
        <p style={{
          margin: 0,
          fontSize: '0.75rem',
          opacity: 0.5
        }}>
          {new Date(video.createdAt || Date.now()).toLocaleDateString()}
        </p>
      </div>
    </div>
  );
}

// Empty State
function EmptyState() {
  return (
    <div style={{
      height: '600px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'rgba(0, 0, 0, 0.3)',
      border: '2px dashed rgba(0, 255, 157, 0.2)',
      borderRadius: '20px',
      textAlign: 'center',
      padding: '3rem'
    }}>
      <div>
        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🎬</div>
        <h2 style={{
          margin: '0 0 0.5rem 0',
          fontSize: '1.5rem',
          color: '#00ff9d'
        }}>
          No Video Selected
        </h2>
        <p style={{
          margin: 0,
          opacity: 0.7,
          fontSize: '0.95rem'
        }}>
          Generate a video or select one from your library
        </p>
      </div>
    </div>
  );
}

// Generating State
function GeneratingState({ currentJob }) {
  return (
    <div style={{
      height: '600px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'rgba(0, 0, 0, 0.3)',
      border: '1px solid rgba(0, 255, 157, 0.2)',
      borderRadius: '20px',
      textAlign: 'center',
      padding: '3rem'
    }}>
      <div>
        <div style={{
          width: '80px',
          height: '80px',
          margin: '0 auto 2rem',
          border: '4px solid rgba(0, 255, 157, 0.2)',
          borderTop: '4px solid #00ff9d',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        
        <h2 style={{
          margin: '0 0 0.5rem 0',
          fontSize: '1.5rem',
          color: '#00ff9d'
        }}>
          Generating Your Video
        </h2>
        
        <p style={{
          margin: 0,
          opacity: 0.7,
          fontSize: '0.95rem'
        }}>
          {currentJob?.progress 
            ? `${Math.round(currentJob.progress)}% complete` 
            : 'This may take a few moments...'}
        </p>

        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </div>
  );
}

// Utility Functions
function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
