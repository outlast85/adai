# Code Examples

Practical code examples extracted from the ADAI implementation showing common patterns and use cases.

## Table of Contents

1. [Basic Video Upload](#basic-video-upload)
2. [Video Generation Workflow](#video-generation-workflow)
3. [HLS Video Player](#hls-video-player)
4. [Error Handling Patterns](#error-handling-patterns)
5. [Security Implementations](#security-implementations)
6. [Advanced Use Cases](#advanced-use-cases)

## Basic Video Upload

### Simple Upload to api.video

```javascript
const ApiVideoService = require('./services/ApiVideoService');

const apiVideo = new ApiVideoService(process.env.API_VIDEO_KEY);

async function uploadLocalVideo() {
  try {
    const result = await apiVideo.uploadVideo(
      '/path/to/video.mp4',
      'My Video Title',
      {
        public: false,
        metadata: [
          { key: 'source', value: 'user_upload' },
          { key: 'category', value: 'marketing' }
        ]
      }
    );

    console.log('Video uploaded successfully!');
    console.log('Video ID:', result.videoId);
    console.log('Player URL:', result.playbackUrl);
    console.log('HLS URL:', result.hlsUrl);
    console.log('Thumbnail:', result.thumbnailUrl);
  } catch (error) {
    console.error('Upload failed:', error.message);
  }
}
```

### Upload with Progress Tracking

```javascript
const fs = require('fs');
const FormData = require('form-data');
const axios = require('axios');

async function uploadWithProgress(filePath, videoId) {
  const fileSize = fs.statSync(filePath).size;
  const formData = new FormData();
  formData.append('file', fs.createReadStream(filePath));

  try {
    const response = await axios.post(
      `https://ws.api.video/videos/${videoId}/source`,
      formData,
      {
        headers: {
          'Authorization': `Bearer ${process.env.API_VIDEO_KEY}`,
          ...formData.getHeaders()
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          console.log(`Upload Progress: ${percentCompleted}%`);
        }
      }
    );

    console.log('Upload complete:', response.data);
  } catch (error) {
    console.error('Upload failed:', error.message);
  }
}
```

## Video Generation Workflow

### Complete End-to-End Workflow

```javascript
// Full workflow from generation to playback
async function generateAndPublishVideo(prompt, userId) {
  const jobId = uuidv4();
  const tempPath = path.join(os.tmpdir(), `${jobId}.mp4`);

  try {
    // Step 1: Start video generation
    console.log('Starting video generation...');
    const generatorJob = await videoGeneratorService.generateVideo(prompt, {
      duration: 5,
      aspectRatio: '16:9'
    });

    // Step 2: Poll for completion
    console.log('Waiting for generation to complete...');
    let status = 'processing';
    let videoUrl = null;

    while (status === 'processing') {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds

      const statusCheck = await videoGeneratorService.checkStatus(generatorJob.jobId);
      status = statusCheck.status;
      videoUrl = statusCheck.videoUrl;

      console.log(`Status: ${status} ${statusCheck.progress ? `(${statusCheck.progress}%)` : ''}`);
    }

    if (status !== 'completed') {
      throw new Error('Video generation failed');
    }

    // Step 3: Download generated video
    console.log('Downloading generated video...');
    await videoGeneratorService.downloadVideo(videoUrl, tempPath);

    // Step 4: Upload to api.video
    console.log('Uploading to api.video...');
    const apiVideoResult = await apiVideoService.uploadVideo(
      tempPath,
      `Generated: ${prompt.substring(0, 50)}`,
      {
        public: false,
        metadata: [
          { key: 'jobId', value: jobId },
          { key: 'userId', value: userId },
          { key: 'prompt', value: prompt },
          { key: 'generatedAt', value: new Date().toISOString() }
        ]
      }
    );

    console.log('Video published successfully!');
    return {
      jobId: jobId,
      videoId: apiVideoResult.videoId,
      playbackUrl: apiVideoResult.playbackUrl,
      hlsUrl: apiVideoResult.hlsUrl,
      thumbnailUrl: apiVideoResult.thumbnailUrl
    };

  } catch (error) {
    console.error('Workflow failed:', error.message);
    throw error;
  } finally {
    // Cleanup temp file
    fs.unlink(tempPath, (err) => {
      if (err && err.code !== 'ENOENT') {
        console.error('Failed to delete temp file:', err.message);
      }
    });
  }
}

// Usage
generateAndPublishVideo('A serene sunset over ocean waves', 'user-123')
  .then(result => console.log('Result:', result))
  .catch(error => console.error('Error:', error));
```

### Webhook-Based Workflow

```javascript
// Alternative workflow using webhooks instead of polling

// Step 1: Start generation with webhook URL
async function startGenerationWithWebhook(prompt, userId) {
  const jobId = uuidv4();

  const generatorJob = await videoGeneratorService.generateVideo(prompt, {
    duration: 5,
    aspectRatio: '16:9',
    webhookUrl: `https://yourdomain.com/api/videos/generator-webhook`
  });

  // Save job to database
  await saveVideoJob({
    id: jobId,
    userId: userId,
    prompt: prompt,
    generatorJobId: generatorJob.jobId,
    status: 'processing'
  });

  return { jobId, status: 'processing' };
}

// Step 2: Handle webhook callback
app.post('/api/videos/generator-webhook', async (req, res) => {
  const { jobId, status, videoUrl, error } = req.body;

  try {
    // Find job in database
    const videoJob = await findVideoJobByGeneratorId(jobId);

    if (!videoJob) {
      return res.status(404).json({ error: 'Job not found' });
    }

    if (status === 'completed' && videoUrl) {
      // Trigger async publish workflow
      publishVideoToApiVideo(videoJob.id, videoUrl)
        .catch(err => console.error('Publish failed:', err));

      res.json({ received: true });
    } else if (status === 'failed') {
      await updateVideoJob(videoJob.id, {
        status: 'failed',
        errorMessage: error
      });

      res.json({ received: true });
    }
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: error.message });
  }
});
```

## HLS Video Player

### Basic React HLS Player

```javascript
import React, { useRef, useEffect } from 'react';

function SimpleHLSPlayer({ hlsUrl }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && window.Hls.isSupported()) {
      const hls = new window.Hls();
      hls.loadSource(hlsUrl);
      hls.attachMedia(videoRef.current);
      hlsRef.current = hls;

      // Handle errors
      hls.on(window.Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case window.Hls.ErrorTypes.NETWORK_ERROR:
              console.error('Network error, trying to recover...');
              hls.startLoad();
              break;
            case window.Hls.ErrorTypes.MEDIA_ERROR:
              console.error('Media error, trying to recover...');
              hls.recoverMediaError();
              break;
            default:
              console.error('Fatal error, cannot recover');
              hls.destroy();
              break;
          }
        }
      });

      // Cleanup
      return () => {
        if (hlsRef.current) {
          hlsRef.current.destroy();
        }
      };
    } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      // Native HLS support (Safari)
      videoRef.current.src = hlsUrl;
    }
  }, [hlsUrl]);

  return <video ref={videoRef} controls style={{ width: '100%' }} />;
}
```

### Advanced Player with Custom Controls

```javascript
function AdvancedVideoPlayer({ video }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  // HLS setup
  useEffect(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
    }

    if (videoRef.current && video.hlsUrl && window.Hls.isSupported()) {
      const hls = new window.Hls({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 90
      });

      hls.loadSource(video.hlsUrl);
      hls.attachMedia(videoRef.current);
      hlsRef.current = hls;

      hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        console.log('HLS manifest loaded');
      });

      hls.on(window.Hls.Events.ERROR, (event, data) => {
        console.error('HLS error:', data);
      });
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
    };
  }, [video]);

  // Playback controls
  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
    }
  };

  const handleSeek = (newTime) => {
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  };

  const handleVolumeChange = (newVolume) => {
    if (videoRef.current) {
      videoRef.current.volume = newVolume;
      setVolume(newVolume);
      setIsMuted(newVolume === 0);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const changePlaybackRate = (rate) => {
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
      setPlaybackRate(rate);
    }
  };

  const toggleFullscreen = () => {
    if (videoRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        videoRef.current.requestFullscreen();
      }
    }
  };

  return (
    <div className="video-player">
      <video
        ref={videoRef}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.target.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.target.duration)}
      />

      <div className="controls">
        <button onClick={togglePlay}>
          {isPlaying ? 'Pause' : 'Play'}
        </button>

        <input
          type="range"
          min="0"
          max={duration}
          value={currentTime}
          onChange={(e) => handleSeek(parseFloat(e.target.value))}
        />

        <span>{formatTime(currentTime)} / {formatTime(duration)}</span>

        <button onClick={toggleMute}>
          {isMuted ? 'Unmute' : 'Mute'}
        </button>

        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={volume}
          onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
        />

        <select value={playbackRate} onChange={(e) => changePlaybackRate(parseFloat(e.target.value))}>
          <option value="0.5">0.5x</option>
          <option value="1">1x</option>
          <option value="1.5">1.5x</option>
          <option value="2">2x</option>
        </select>

        <button onClick={toggleFullscreen}>Fullscreen</button>
      </div>
    </div>
  );
}

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
```

## Error Handling Patterns

### Backend Error Handling

```javascript
// Centralized error handler middleware
function errorHandler(err, req, res, next) {
  console.error('Error:', err);

  // api.video specific errors
  if (err.response?.data) {
    const apiVideoError = err.response.data;
    return res.status(err.response.status || 500).json({
      error: apiVideoError.title || 'api.video error',
      details: apiVideoError.detail,
      code: apiVideoError.type
    });
  }

  // Generic errors
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    code: err.code || 'UNKNOWN_ERROR'
  });
}

app.use(errorHandler);

// Custom error classes
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
    this.code = 'VALIDATION_ERROR';
  }
}

class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NotFoundError';
    this.status = 404;
    this.code = 'NOT_FOUND';
  }
}

// Usage
app.post('/api/videos/generate', async (req, res, next) => {
  try {
    if (!req.body.prompt) {
      throw new ValidationError('Prompt is required');
    }

    // Process request...
  } catch (error) {
    next(error);
  }
});
```

### Frontend Error Handling

```javascript
function VideoGenerator() {
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const maxRetries = 3;

  const handleError = (err) => {
    console.error('Error occurred:', err);

    // Parse error
    let errorMessage = 'An error occurred';
    let canRetry = false;

    if (err.message.includes('Network')) {
      errorMessage = 'Network error. Please check your connection.';
      canRetry = true;
    } else if (err.message.includes('Too many requests')) {
      errorMessage = 'Rate limit exceeded. Please try again later.';
      canRetry = false;
    } else if (err.message.includes('Invalid')) {
      errorMessage = 'Invalid input. Please check your data.';
      canRetry = false;
    } else {
      errorMessage = err.message;
      canRetry = true;
    }

    setError({
      message: errorMessage,
      canRetry: canRetry && retryCount < maxRetries
    });
  };

  const generateVideo = async () => {
    try {
      setError(null);
      const response = await fetch('/api/videos/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, userId })
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || `HTTP ${response.status}`);
      }

      const data = await response.json();
      // Success handling...

    } catch (err) {
      handleError(err);
    }
  };

  const retryGeneration = () => {
    setRetryCount(prev => prev + 1);
    generateVideo();
  };

  return (
    <div>
      {error && (
        <div className="error-banner">
          <p>{error.message}</p>
          {error.canRetry && (
            <button onClick={retryGeneration}>
              Retry ({maxRetries - retryCount} attempts left)
            </button>
          )}
          <button onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}
      {/* Rest of component */}
    </div>
  );
}
```

## Security Implementations

### Input Sanitization

```javascript
const validator = require('validator');

function sanitizeInput(input) {
  if (typeof input !== 'string') {
    throw new ValidationError('Input must be a string');
  }

  // Trim whitespace
  let sanitized = input.trim();

  // Remove potentially dangerous characters
  sanitized = validator.escape(sanitized);

  // Limit length
  if (sanitized.length > 1000) {
    throw new ValidationError('Input too long');
  }

  return sanitized;
}

// Usage in endpoint
app.post('/api/videos/generate', async (req, res) => {
  try {
    const prompt = sanitizeInput(req.body.prompt);
    // Process sanitized input...
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});
```

### Rate Limiting with Redis

```javascript
const Redis = require('ioredis');
const redis = new Redis();

async function checkRateLimit(userId, limit, window) {
  const key = `ratelimit:${userId}`;
  const current = await redis.incr(key);

  if (current === 1) {
    await redis.expire(key, window);
  }

  if (current > limit) {
    const ttl = await redis.ttl(key);
    throw new Error(`Rate limit exceeded. Try again in ${ttl} seconds.`);
  }

  return {
    remaining: limit - current,
    resetIn: await redis.ttl(key)
  };
}

// Usage
app.post('/api/videos/generate', async (req, res) => {
  try {
    const { userId } = req.body;

    // Check rate limit: 10 requests per hour
    const rateLimit = await checkRateLimit(userId, 10, 3600);

    res.setHeader('X-RateLimit-Remaining', rateLimit.remaining);
    res.setHeader('X-RateLimit-Reset', rateLimit.resetIn);

    // Process request...
  } catch (error) {
    res.status(429).json({ error: error.message });
  }
});
```

### Secure File Handling

```javascript
const path = require('path');
const crypto = require('crypto');

function getSecureTempPath(jobId, extension = '.mp4') {
  // Validate jobId is UUID format
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(jobId)) {
    throw new Error('Invalid job ID format');
  }

  // Use secure temp directory
  const tempDir = process.env.TEMP_DIR || os.tmpdir();

  // Create sanitized filename
  const filename = `${jobId}${extension}`;

  // Construct full path
  const fullPath = path.join(tempDir, filename);

  // Security check: ensure path doesn't escape temp directory
  const resolvedPath = path.resolve(fullPath);
  const resolvedTempDir = path.resolve(tempDir);

  if (!resolvedPath.startsWith(resolvedTempDir)) {
    throw new Error('Invalid file path');
  }

  return fullPath;
}

// Usage
app.post('/api/videos/publish/:jobId', async (req, res) => {
  try {
    const tempPath = getSecureTempPath(req.params.jobId);
    // Use tempPath safely...
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});
```

## Advanced Use Cases

### Batch Video Processing

```javascript
async function processBatchVideos(prompts, userId) {
  const results = [];
  const errors = [];

  // Process in batches of 3 to avoid overwhelming the generator
  const batchSize = 3;

  for (let i = 0; i < prompts.length; i += batchSize) {
    const batch = prompts.slice(i, i + batchSize);

    const batchResults = await Promise.allSettled(
      batch.map(prompt => generateAndPublishVideo(prompt, userId))
    );

    batchResults.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        results.push({
          prompt: batch[index],
          video: result.value
        });
      } else {
        errors.push({
          prompt: batch[index],
          error: result.reason.message
        });
      }
    });

    // Wait between batches
    if (i + batchSize < prompts.length) {
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }

  return { results, errors };
}

// Usage
const prompts = [
  'A serene sunset over ocean waves',
  'City lights at night from above',
  'Forest path with morning mist'
];

processBatchVideos(prompts, 'user-123')
  .then(({ results, errors }) => {
    console.log(`Processed ${results.length} videos successfully`);
    console.log(`Failed: ${errors.length}`);
  });
```

### Video Metadata Search

```javascript
async function searchVideosByMetadata(key, value) {
  try {
    const response = await axios.get(
      'https://ws.api.video/videos',
      {
        headers: {
          'Authorization': `Bearer ${process.env.API_VIDEO_KEY}`
        },
        params: {
          metadata: { [key]: value },
          pageSize: 25
        }
      }
    );

    return response.data.data.map(video => ({
      videoId: video.videoId,
      title: video.title,
      playbackUrl: video.assets.player,
      thumbnailUrl: video.assets.thumbnail,
      metadata: video.metadata
    }));
  } catch (error) {
    console.error('Search failed:', error.message);
    return [];
  }
}

// Usage
const userVideos = await searchVideosByMetadata('userId', 'user-123');
console.log(`Found ${userVideos.length} videos for user`);
```

### Progressive Upload with Chunks

```javascript
const chunkSize = 5 * 1024 * 1024; // 5MB chunks

async function uploadInChunks(filePath, videoId) {
  const fileSize = fs.statSync(filePath).size;
  const chunks = Math.ceil(fileSize / chunkSize);

  console.log(`Uploading ${chunks} chunks...`);

  for (let i = 0; i < chunks; i++) {
    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, fileSize);

    const chunk = fs.createReadStream(filePath, { start, end: end - 1 });
    const formData = new FormData();
    formData.append('file', chunk);

    try {
      await axios.post(
        `https://ws.api.video/videos/${videoId}/source`,
        formData,
        {
          headers: {
            'Authorization': `Bearer ${process.env.API_VIDEO_KEY}`,
            'Content-Range': `bytes ${start}-${end - 1}/${fileSize}`,
            ...formData.getHeaders()
          }
        }
      );

      console.log(`Chunk ${i + 1}/${chunks} uploaded`);
    } catch (error) {
      console.error(`Chunk ${i + 1} failed:`, error.message);
      throw error;
    }
  }

  console.log('All chunks uploaded successfully');
}
```

## Next Steps

- [Quick Reference](./05-quick-reference.md) - API endpoints and troubleshooting
- [Implementation Guide](./03-implementation-guide.md) - Detailed code walkthrough
- [Core Concepts](./02-core-concepts.md) - Understanding the architecture

---

**Additional Resources:**
- [api.video Code Samples](https://github.com/apivideo/api.video-nodejs-client/tree/main/examples)
- [HLS.js Examples](https://github.com/video-dev/hls.js/tree/master/demo)
