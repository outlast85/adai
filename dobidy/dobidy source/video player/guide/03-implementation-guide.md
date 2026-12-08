# Implementation Guide

Detailed explanation of the backend and frontend implementation code.

## Table of Contents

1. [Backend Implementation](#backend-implementation)
2. [Frontend Implementation](#frontend-implementation)
3. [Service Classes](#service-classes)
4. [API Endpoints](#api-endpoints)
5. [Error Handling](#error-handling)

## Backend Implementation

The backend is implemented in `backend-api.js` as an Express server with two main service classes.

### Server Configuration

#### Core Dependencies

```javascript
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
```

#### Security Middleware

```javascript
// Helmet adds security headers
app.use(helmet());

// CORS allows cross-origin requests
app.use(cors());

// Parse JSON bodies with size limit
app.use(express.json({ limit: '10mb' }));
```

#### Environment Configuration

```javascript
const CONFIG = {
  API_VIDEO_KEY: process.env.API_VIDEO_KEY,
  VIDEO_GENERATOR_API_KEY: process.env.VIDEO_GENERATOR_API_KEY,
  VIDEO_GENERATOR_ENDPOINT: process.env.VIDEO_GENERATOR_ENDPOINT,
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  TEMP_DIR: process.env.TEMP_DIR || (process.platform === 'win32' ? process.env.TEMP : '/tmp')
};
```

**Platform-Specific Temp Directory:**
- Windows: Uses `process.env.TEMP` (e.g., `C:\Users\...\AppData\Local\Temp`)
- Unix/Linux: Uses `/tmp`

### Service Classes

#### ApiVideoService Class

Handles all interactions with api.video REST API.

##### Constructor

```javascript
class ApiVideoService {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://ws.api.video';
  }
}
```

##### Upload Video Method

Implements the two-step upload process:

```javascript
async uploadVideo(filePath, title, options = {}) {
  let readStream = null;

  try {
    // Step 1: Create video object with metadata
    const createResponse = await axios.post(
      `${this.baseUrl}/videos`,
      {
        title: title,
        public: options.public || false,
        metadata: options.metadata || []
      },
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const videoId = createResponse.data.videoId;

    // Step 2: Upload the actual video file
    const formData = new FormData();
    readStream = fs.createReadStream(filePath);
    formData.append('file', readStream);

    const uploadResponse = await axios.post(
      `${this.baseUrl}/videos/${videoId}/source`,
      formData,
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          ...formData.getHeaders()
        }
      }
    );

    // Return standardized response with all URLs
    return {
      videoId: uploadResponse.data.videoId,
      playbackUrl: uploadResponse.data.assets.player,
      hlsUrl: uploadResponse.data.assets.hls,
      mp4Url: uploadResponse.data.assets.mp4,
      thumbnailUrl: uploadResponse.data.assets.thumbnail
    };
  } catch (error) {
    console.error('api.video upload error:', error.response?.data || error.message);
    throw new Error(`Failed to upload to api.video: ${error.message}`);
  } finally {
    // Critical: Always cleanup stream to prevent resource leaks
    if (readStream) {
      readStream.destroy();
    }
  }
}
```

**Key Implementation Details:**

1. **Stream Management**: Uses `fs.createReadStream()` for efficient file handling
2. **Resource Cleanup**: `finally` block ensures stream is destroyed
3. **Error Details**: Extracts detailed error info from api.video response
4. **URL Extraction**: Returns all available playback URLs from api.video response

##### Get Video Method

Retrieves video metadata:

```javascript
async getVideo(videoId) {
  try {
    const response = await axios.get(
      `${this.baseUrl}/videos/${videoId}`,
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      }
    );
    return response.data;
  } catch (error) {
    throw new Error(`Failed to get video: ${error.message}`);
  }
}
```

##### Delete Video Method

Removes video from api.video:

```javascript
async deleteVideo(videoId) {
  try {
    await axios.delete(
      `${this.baseUrl}/videos/${videoId}`,
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      }
    );
    return true;
  } catch (error) {
    throw new Error(`Failed to delete video: ${error.message}`);
  }
}
```

##### Create Token Method

Generates delegated token for private video access:

```javascript
async createToken(videoId) {
  try {
    const response = await axios.post(
      `${this.baseUrl}/videos/${videoId}/delegated-tokens`,
      {},
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      }
    );
    return response.data.token;
  } catch (error) {
    throw new Error(`Failed to create token: ${error.message}`);
  }
}
```

**Use Case**: Private videos require a token parameter in the playback URL.

#### VideoGeneratorService Class

Handles integration with AI video generation APIs (Runway ML, Kling AI, etc.).

##### Constructor

```javascript
class VideoGeneratorService {
  constructor(apiKey, endpoint) {
    this.apiKey = apiKey;
    this.endpoint = endpoint;
  }
}
```

##### Generate Video Method

Initiates video generation:

```javascript
async generateVideo(prompt, options = {}) {
  try {
    const response = await axios.post(
      `${this.endpoint}/generate`,
      {
        prompt: prompt,
        duration: options.duration || 5,
        aspect_ratio: options.aspectRatio || '16:9',
        model: options.model || 'default',
        ...options
      },
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return {
      jobId: response.data.id || response.data.job_id,
      status: response.data.status
    };
  } catch (error) {
    console.error('Video generator error:', error.response?.data || error.message);
    throw new Error(`Failed to start video generation: ${error.message}`);
  }
}
```

**Note**: This is a generic implementation. Actual field names vary by provider.

##### Check Status Method

Polls generation progress:

```javascript
async checkStatus(jobId) {
  try {
    const response = await axios.get(
      `${this.endpoint}/jobs/${jobId}`,
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      }
    );

    return {
      status: response.data.status,
      videoUrl: response.data.output?.url || response.data.video_url,
      progress: response.data.progress,
      error: response.data.error
    };
  } catch (error) {
    throw new Error(`Failed to check job status: ${error.message}`);
  }
}
```

##### Download Video Method

Downloads generated video to local storage:

```javascript
async downloadVideo(url, outputPath) {
  const response = await axios({
    method: 'get',
    url: url,
    responseType: 'stream'
  });

  const writer = fs.createWriteStream(outputPath);

  return new Promise((resolve, reject) => {
    let error = null;

    writer.on('error', (err) => {
      error = err;
      writer.close();
      reject(err);
    });

    writer.on('close', () => {
      if (!error) resolve();
    });

    response.data.on('error', (err) => {
      error = err;
      writer.close();
      reject(err);
    });

    response.data.pipe(writer);
  });
}
```

**Implementation Notes:**

1. **Stream Processing**: Efficiently handles large video files
2. **Error Handling**: Monitors both write stream and response stream
3. **Promise-based**: Converts callback-based streams to Promises

### API Endpoints

#### 1. Generate Video

Starts a new video generation job.

```javascript
app.post('/api/videos/generate', generateLimiter, async (req, res) => {
  try {
    const { userId, prompt, options } = req.body;

    // Input validation
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({
        error: 'Valid userId is required',
        code: 'INVALID_USER_ID'
      });
    }

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({
        error: 'Valid prompt is required',
        code: 'INVALID_PROMPT'
      });
    }

    if (prompt.length > 1000) {
      return res.status(400).json({
        error: 'Prompt must be 1000 characters or less',
        code: 'PROMPT_TOO_LONG'
      });
    }

    // Validate options
    if (options) {
      if (options.duration !== undefined && (options.duration < 1 || options.duration > 30)) {
        return res.status(400).json({
          error: 'Duration must be between 1 and 30 seconds',
          code: 'INVALID_DURATION'
        });
      }
      if (options.aspectRatio && !['16:9', '9:16', '1:1'].includes(options.aspectRatio)) {
        return res.status(400).json({
          error: 'Invalid aspect ratio. Use 16:9, 9:16, or 1:1',
          code: 'INVALID_ASPECT_RATIO'
        });
      }
    }

    // Start video generation
    const generatorJob = await videoGeneratorService.generateVideo(prompt.trim(), options);

    // Create internal job record
    const videoJob = {
      id: uuidv4(),
      userId: userId,
      prompt: prompt.trim(),
      status: 'processing',
      generatorJobId: generatorJob.jobId,
      createdAt: new Date()
    };

    // TODO: Save to database

    res.json({
      jobId: videoJob.id,
      generatorJobId: generatorJob.jobId,
      status: 'processing',
      message: 'Video generation started'
    });

  } catch (error) {
    console.error('Generate error:', error);
    res.status(500).json({ error: error.message, code: 'GENERATION_FAILED' });
  }
});
```

**Validation Rules:**

| Field | Validation |
|-------|------------|
| userId | Required, must be string |
| prompt | Required, 1-1000 characters |
| duration | Optional, 1-30 seconds |
| aspectRatio | Optional, must be '16:9', '9:16', or '1:1' |

**Rate Limiting**: 10 requests per hour per IP.

#### 2. Check Status

Retrieves the current status of a generation job.

```javascript
app.get('/api/videos/status/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;

    // TODO: Get from database
    const videoJob = await getVideoJob(jobId);

    if (!videoJob) {
      return res.status(404).json({ error: 'Job not found' });
    }

    // Check generator status if still processing
    if (videoJob.generatorJobId && videoJob.status === 'processing') {
      const generatorStatus = await videoGeneratorService.checkStatus(
        videoJob.generatorJobId
      );

      res.json({
        jobId: videoJob.id,
        status: generatorStatus.status,
        progress: generatorStatus.progress,
        videoUrl: generatorStatus.videoUrl,
        error: generatorStatus.error
      });
    } else {
      // Return stored data for completed jobs
      res.json({
        jobId: videoJob.id,
        status: videoJob.status,
        playbackUrl: videoJob.playbackUrl,
        thumbnailUrl: videoJob.thumbnailUrl
      });
    }

  } catch (error) {
    console.error('Status check error:', error);
    res.status(500).json({ error: error.message });
  }
});
```

**Response Fields:**

| Field | Type | Description |
|-------|------|-------------|
| jobId | string | Internal job identifier |
| status | string | 'queued', 'processing', 'completed', 'failed' |
| progress | number | 0-100 (if available from generator) |
| videoUrl | string | Download URL when completed |
| playbackUrl | string | api.video player URL (after publish) |
| thumbnailUrl | string | Video thumbnail URL (after publish) |
| error | string | Error message if failed |

#### 3. Publish Video

Downloads generated video and uploads to api.video.

```javascript
app.post('/api/videos/publish/:jobId', async (req, res) => {
  const { jobId } = req.params;

  // Validate UUID format
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(jobId)) {
    return res.status(400).json({ error: 'Invalid job ID format' });
  }

  // Construct safe temp path
  const tempPath = path.join(CONFIG.TEMP_DIR, `${jobId}.mp4`);

  // Security: Validate path doesn't escape temp directory
  if (!tempPath.startsWith(CONFIG.TEMP_DIR)) {
    return res.status(400).json({ error: 'Invalid file path' });
  }

  try {
    // Get job from database
    const videoJob = await getVideoJob(jobId);

    if (!videoJob || !videoJob.generatorUrl) {
      return res.status(400).json({ error: 'Video not ready for publishing' });
    }

    // Download from generator
    await videoGeneratorService.downloadVideo(videoJob.generatorUrl, tempPath);

    // Upload to api.video
    const apiVideoResult = await apiVideoService.uploadVideo(
      tempPath,
      `Generated: ${videoJob.prompt.substring(0, 50)}`,
      {
        public: false,
        metadata: [
          { key: 'jobId', value: jobId },
          { key: 'prompt', value: videoJob.prompt }
        ]
      }
    );

    // TODO: Update database with api.video IDs

    res.json({
      jobId: jobId,
      status: 'completed',
      videoId: apiVideoResult.videoId,
      playbackUrl: apiVideoResult.playbackUrl,
      hlsUrl: apiVideoResult.hlsUrl,
      thumbnailUrl: apiVideoResult.thumbnailUrl
    });

  } catch (error) {
    console.error('Publish error:', error);
    res.status(500).json({ error: error.message });
  } finally {
    // Cleanup temp file (non-blocking)
    fs.promises.unlink(tempPath).catch((err) => {
      if (err.code !== 'ENOENT') {
        console.error(`Failed to delete temp file ${tempPath}:`, err.message);
      }
    });
  }
});
```

**Security Features:**

1. **UUID Validation**: Prevents path traversal via malicious jobId
2. **Path Validation**: Ensures temp file stays within TEMP_DIR
3. **Automatic Cleanup**: Removes temp file in finally block

#### 4. Get Video

Retrieves video details and generates playback token.

```javascript
app.get('/api/videos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.query;

    // TODO: Get from database and check permissions
    const videoJob = await getVideoJob(id);

    if (!videoJob) {
      return res.status(404).json({ error: 'Video not found' });
    }

    if (videoJob.userId !== userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Generate delegated token for private videos
    let token = null;
    if (videoJob.apiVideoId) {
      token = await apiVideoService.createToken(videoJob.apiVideoId);
    }

    res.json({
      id: videoJob.id,
      status: videoJob.status,
      playbackUrl: videoJob.playbackUrl,
      thumbnailUrl: videoJob.thumbnailUrl,
      prompt: videoJob.prompt,
      token: token
    });

  } catch (error) {
    console.error('Get video error:', error);
    res.status(500).json({ error: error.message });
  }
});
```

#### 5. Delete Video

Removes video from both api.video and internal database.

```javascript
app.delete('/api/videos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.query;

    // TODO: Get from database and check permissions
    const videoJob = await getVideoJob(id);

    if (!videoJob) {
      return res.status(404).json({ error: 'Video not found' });
    }

    if (videoJob.userId !== userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Delete from api.video if exists
    if (videoJob.apiVideoId) {
      await apiVideoService.deleteVideo(videoJob.apiVideoId);
    }

    // TODO: Delete from database

    res.json({ success: true, message: 'Video deleted' });

  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: error.message });
  }
});
```

## Frontend Implementation

The frontend is implemented in `VideoPlayerApp.jsx` as a React component.

### Component Structure

```
VideoGeneratorApp (Main)
├── GeneratingState (Status display)
├── EmptyState (No video selected)
├── VideoPlayer (Main player)
│   ├── HLS streaming
│   ├── Custom controls
│   └── Progress bar
└── VideoThumbnail (Library items)
```

### State Management

```javascript
const [prompt, setPrompt] = useState('');              // Current prompt input
const [currentJob, setCurrentJob] = useState(null);    // Active generation job
const [videos, setVideos] = useState([]);              // User's video library
const [activeVideo, setActiveVideo] = useState(null);  // Currently playing video
const [isGenerating, setIsGenerating] = useState(false); // Generation in progress
const [error, setError] = useState(null);              // Error message
const pollingIntervalRef = useRef(null);               // Polling interval reference
```

### Video Generation Flow

```javascript
const generateVideo = async () => {
  if (!prompt.trim()) return;

  setError(null);
  setIsGenerating(true);

  try {
    const response = await fetch('/api/videos/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'demo-user',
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
    pollJobStatus(data.jobId);  // Start polling
  } catch (err) {
    console.error('Generation failed:', err);
    setError(err.message);
    setIsGenerating(false);
  }
};
```

### Status Polling Implementation

```javascript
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
        await publishVideo(jobId);  // Trigger publish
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
  }, 3000);  // Poll every 3 seconds
};
```

**Cleanup on Unmount:**

```javascript
useEffect(() => {
  return () => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  };
}, []);
```

### Video Player Component

#### HLS Integration

```javascript
const videoRef = useRef(null);
const hlsRef = useRef(null);

useEffect(() => {
  // Cleanup previous HLS instance
  if (hlsRef.current) {
    hlsRef.current.destroy();
    hlsRef.current = null;
  }

  if (videoRef.current) {
    // Load HLS if supported
    if (video.hlsUrl && window.Hls && window.Hls.isSupported()) {
      const hls = new window.Hls();
      hls.loadSource(video.hlsUrl);
      hls.attachMedia(videoRef.current);
      hlsRef.current = hls;

      hls.on(window.Hls.Events.ERROR, (event, data) => {
        console.error('HLS error:', data);
      });
    } else if (video.playbackUrl) {
      // Fallback to direct playback
      videoRef.current.src = video.playbackUrl;
    }
  }

  // Cleanup on unmount
  return () => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
  };
}, [video]);
```

**HLS.js Features:**

- Adaptive bitrate streaming
- Automatic quality switching
- Cross-browser compatibility
- Error recovery

#### Custom Controls

```javascript
const [isPlaying, setIsPlaying] = useState(false);
const [progress, setProgress] = useState(0);
const [duration, setDuration] = useState(0);
const [volume, setVolume] = useState(1);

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

const seek = (e) => {
  const rect = e.currentTarget.getBoundingClientRect();
  const percent = (e.clientX - rect.left) / rect.width;
  if (videoRef.current) {
    videoRef.current.currentTime = percent * videoRef.current.duration;
  }
};
```

## Error Handling

### Backend Error Patterns

```javascript
try {
  // Operation
} catch (error) {
  console.error('Operation failed:', error);
  res.status(500).json({
    error: error.message,
    code: 'OPERATION_FAILED'
  });
}
```

### Frontend Error Display

```javascript
{error && (
  <div style={{ /* error styling */ }}>
    <strong>Error:</strong> {error}
    <button onClick={() => setError(null)}>×</button>
  </div>
)}
```

## Next Steps

- [Code Examples](./04-code-examples.md) - Practical examples and use cases
- [Quick Reference](./05-quick-reference.md) - API reference and troubleshooting

---

**See Also:**
- [Express.js Routing](https://expressjs.com/en/guide/routing.html)
- [React Hooks Reference](https://react.dev/reference/react)
- [HLS.js API Documentation](https://github.com/video-dev/hls.js/blob/master/docs/API.md)
