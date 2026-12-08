# Quick Reference

Fast reference guide for api.video integration, common operations, and troubleshooting.

## Table of Contents

1. [API Endpoints](#api-endpoints)
2. [api.video REST API](#apivideo-rest-api)
3. [Common Operations](#common-operations)
4. [Configuration Reference](#configuration-reference)
5. [Error Codes](#error-codes)
6. [Troubleshooting](#troubleshooting)

## API Endpoints

### Backend Endpoints (ADAI)

Base URL: `http://localhost:3000`

| Endpoint | Method | Description | Rate Limit |
|----------|--------|-------------|------------|
| `/api/videos/generate` | POST | Start video generation | 10/hour |
| `/api/videos/status/:jobId` | GET | Check generation status | 100/15min |
| `/api/videos/publish/:jobId` | POST | Publish to api.video | 100/15min |
| `/api/videos/:id` | GET | Get video details | 100/15min |
| `/api/videos/:id` | DELETE | Delete video | 100/15min |
| `/api/videos/generator-webhook` | POST | Webhook callback | None |

### Generate Video Request

**Endpoint:** `POST /api/videos/generate`

**Request Body:**
```json
{
  "userId": "user-123",
  "prompt": "A serene sunset over ocean waves",
  "options": {
    "duration": 5,
    "aspectRatio": "16:9",
    "model": "default"
  }
}
```

**Response:**
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "generatorJobId": "gen-abc123",
  "status": "processing",
  "message": "Video generation started"
}
```

**Validation Rules:**
- `userId`: Required, string
- `prompt`: Required, 1-1000 characters
- `duration`: Optional, 1-30 seconds
- `aspectRatio`: Optional, '16:9' | '9:16' | '1:1'

### Check Status Request

**Endpoint:** `GET /api/videos/status/:jobId`

**Response (Processing):**
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "processing",
  "progress": 45,
  "videoUrl": null
}
```

**Response (Completed):**
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "progress": 100,
  "videoUrl": "https://generator.example.com/videos/abc123.mp4"
}
```

**Response (Failed):**
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "failed",
  "error": "Generation timeout exceeded"
}
```

### Publish Video Request

**Endpoint:** `POST /api/videos/publish/:jobId`

**Response:**
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "videoId": "vi4k0jvEUuaTdRAEjQ4JfOyl",
  "playbackUrl": "https://embed.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl",
  "hlsUrl": "https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl/hls/manifest.m3u8",
  "thumbnailUrl": "https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl/thumbnail.jpg"
}
```

## api.video REST API

### Base URL

```
https://ws.api.video
```

### Authentication

All requests require Bearer token authentication:

```bash
Authorization: Bearer YOUR_API_KEY
```

### Create Video Object

**Endpoint:** `POST /videos`

**Request:**
```json
{
  "title": "My Video",
  "description": "Video description",
  "public": false,
  "metadata": [
    { "key": "category", "value": "marketing" },
    { "key": "userId", "value": "user-123" }
  ]
}
```

**Response:**
```json
{
  "videoId": "vi4k0jvEUuaTdRAEjQ4JfOyl",
  "title": "My Video",
  "description": "Video description",
  "public": false,
  "metadata": [
    { "key": "category", "value": "marketing" },
    { "key": "userId", "value": "user-123" }
  ],
  "createdAt": "2026-01-16T10:30:00Z",
  "updatedAt": "2026-01-16T10:30:00Z"
}
```

### Upload Video File

**Endpoint:** `POST /videos/{videoId}/source`

**Request:**
```bash
curl -X POST https://ws.api.video/videos/vi4k0jvEUuaTdRAEjQ4JfOyl/source \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -F "file=@video.mp4"
```

**Response:**
```json
{
  "videoId": "vi4k0jvEUuaTdRAEjQ4JfOyl",
  "title": "My Video",
  "assets": {
    "player": "https://embed.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl",
    "hls": "https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl/hls/manifest.m3u8",
    "mp4": "https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl/mp4/source.mp4",
    "thumbnail": "https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl/thumbnail.jpg"
  },
  "source": {
    "type": "upload",
    "uri": "/videos/vi4k0jvEUuaTdRAEjQ4JfOyl/source"
  }
}
```

### Get Video

**Endpoint:** `GET /videos/{videoId}`

**Request:**
```bash
curl https://ws.api.video/videos/vi4k0jvEUuaTdRAEjQ4JfOyl \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### Delete Video

**Endpoint:** `DELETE /videos/{videoId}`

**Request:**
```bash
curl -X DELETE https://ws.api.video/videos/vi4k0jvEUuaTdRAEjQ4JfOyl \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Response:**
```
204 No Content
```

### List Videos

**Endpoint:** `GET /videos`

**Parameters:**
- `pageSize`: Number of results per page (1-100, default 25)
- `currentPage`: Page number (default 1)
- `sortBy`: Field to sort by (publishedAt, title, createdAt, updatedAt)
- `sortOrder`: asc or desc
- `title`: Filter by title (partial match)
- `metadata[key]`: Filter by metadata

**Request:**
```bash
curl "https://ws.api.video/videos?pageSize=10&sortBy=createdAt&sortOrder=desc" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Response:**
```json
{
  "data": [
    {
      "videoId": "vi4k0jvEUuaTdRAEjQ4JfOyl",
      "title": "My Video",
      "assets": { ... },
      "createdAt": "2026-01-16T10:30:00Z"
    }
  ],
  "pagination": {
    "currentPage": 1,
    "pageSize": 10,
    "pagesTotal": 5,
    "itemsTotal": 47,
    "currentPageItems": 10,
    "links": [
      {
        "rel": "self",
        "uri": "/videos?currentPage=1&pageSize=10"
      },
      {
        "rel": "next",
        "uri": "/videos?currentPage=2&pageSize=10"
      }
    ]
  }
}
```

### Create Delegated Token (Private Videos)

**Endpoint:** `POST /videos/{videoId}/delegated-tokens`

**Request:**
```bash
curl -X POST https://ws.api.video/videos/vi4k0jvEUuaTdRAEjQ4JfOyl/delegated-tokens \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Response:**
```json
{
  "tokenId": "to4k0jvEUuaTdRAEjQ4JfOyl",
  "token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresAt": "2026-01-17T10:30:00Z"
}
```

## Common Operations

### Upload Local Video

```javascript
const fs = require('fs');
const FormData = require('form-data');
const axios = require('axios');

async function uploadVideo(filePath, title) {
  // Step 1: Create video object
  const createRes = await axios.post(
    'https://ws.api.video/videos',
    { title, public: false },
    { headers: { Authorization: `Bearer ${API_KEY}` }}
  );

  const videoId = createRes.data.videoId;

  // Step 2: Upload file
  const formData = new FormData();
  formData.append('file', fs.createReadStream(filePath));

  const uploadRes = await axios.post(
    `https://ws.api.video/videos/${videoId}/source`,
    formData,
    {
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        ...formData.getHeaders()
      }
    }
  );

  return uploadRes.data;
}
```

### Check Video Encoding Status

```javascript
async function checkEncodingStatus(videoId) {
  const response = await axios.get(
    `https://ws.api.video/videos/${videoId}`,
    {
      headers: { Authorization: `Bearer ${API_KEY}` }
    }
  );

  const video = response.data;

  return {
    videoId: video.videoId,
    encoding: video.encoding,
    // encoding.playable: true when ready for playback
    playable: video.encoding?.playable || false
  };
}
```

### Embed Player in HTML

```html
<!-- iframe Embed -->
<iframe
  src="https://embed.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl"
  width="640"
  height="360"
  frameborder="0"
  allowfullscreen
></iframe>

<!-- HLS with hls.js -->
<video id="video" controls></video>
<script src="https://cdn.jsdelivr.net/npm/hls.js@latest"></script>
<script>
  const video = document.getElementById('video');
  const hlsUrl = 'https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl/hls/manifest.m3u8';

  if (Hls.isSupported()) {
    const hls = new Hls();
    hls.loadSource(hlsUrl);
    hls.attachMedia(video);
  } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = hlsUrl;
  }
</script>
```

## Configuration Reference

### Environment Variables

```bash
# api.video Configuration
API_VIDEO_KEY=your_api_video_key_here

# AI Video Generator
VIDEO_GENERATOR_API_KEY=your_generator_key_here
VIDEO_GENERATOR_ENDPOINT=https://api.generator.com/v1

# Server Configuration
PORT=3000
NODE_ENV=production

# Security
JWT_SECRET=your_jwt_secret_here

# File Storage
TEMP_DIR=C:\temp

# Database (Optional)
DATABASE_URL=postgresql://user:password@localhost:5432/adai

# Rate Limiting
RATE_LIMIT_WINDOW=3600000
RATE_LIMIT_MAX_REQUESTS=10
```

### Video Options

| Option | Type | Values | Default | Description |
|--------|------|--------|---------|-------------|
| `duration` | number | 1-30 | 5 | Video duration in seconds |
| `aspectRatio` | string | '16:9', '9:16', '1:1' | '16:9' | Video aspect ratio |
| `public` | boolean | true, false | false | Public or private video |
| `model` | string | varies | 'default' | AI model to use |

### HLS.js Configuration

```javascript
const hls = new Hls({
  // Enable web worker for better performance
  enableWorker: true,

  // Disable low latency mode for VOD
  lowLatencyMode: false,

  // Buffer length in seconds
  maxBufferLength: 30,
  maxMaxBufferLength: 600,

  // Back buffer (already played content)
  backBufferLength: 90,

  // ABR (Adaptive Bitrate) settings
  abrEwmaDefaultEstimate: 500000,
  abrBandWidthFactor: 0.95,
  abrBandWidthUpFactor: 0.7
});
```

## Error Codes

### ADAI Backend Error Codes

| Code | HTTP Status | Description | Solution |
|------|-------------|-------------|----------|
| `INVALID_USER_ID` | 400 | Missing or invalid userId | Provide valid userId string |
| `INVALID_PROMPT` | 400 | Missing or invalid prompt | Provide prompt 1-1000 characters |
| `PROMPT_TOO_LONG` | 400 | Prompt exceeds 1000 characters | Shorten prompt |
| `INVALID_DURATION` | 400 | Duration outside 1-30 seconds | Use duration between 1-30 |
| `INVALID_ASPECT_RATIO` | 400 | Invalid aspect ratio value | Use '16:9', '9:16', or '1:1' |
| `GENERATION_FAILED` | 500 | Video generation error | Check generator logs |
| `NO_TOKEN` | 401 | Missing authentication token | Provide Bearer token |
| `INVALID_TOKEN` | 401 | Invalid or expired token | Refresh authentication |

### api.video Error Codes

| HTTP Status | Type | Description | Solution |
|-------------|------|-------------|----------|
| 400 | Bad Request | Invalid request format | Check request body format |
| 401 | Unauthorized | Invalid or missing API key | Verify API key is correct |
| 404 | Not Found | Video not found | Check videoId exists |
| 429 | Too Many Requests | Rate limit exceeded | Wait before retrying |
| 500 | Server Error | api.video internal error | Contact api.video support |

### HLS.js Error Types

| Type | Description | Recovery |
|------|-------------|----------|
| `NETWORK_ERROR` | Network-related error | `hls.startLoad()` |
| `MEDIA_ERROR` | Media/codec error | `hls.recoverMediaError()` |
| `MUX_ERROR` | Muxing/demuxing error | `hls.recoverMediaError()` |
| `OTHER_ERROR` | Other fatal error | Destroy and recreate HLS instance |

## Troubleshooting

### Video Upload Issues

#### Issue: "401 Unauthorized"

**Symptoms:** Upload fails with 401 status code

**Causes:**
- Invalid API key
- API key not in Authorization header
- Incorrect header format

**Solutions:**
```javascript
// Correct format
headers: {
  'Authorization': `Bearer ${API_VIDEO_KEY}`
}

// NOT:
headers: {
  'X-API-Key': API_VIDEO_KEY  // Wrong
}
```

#### Issue: "Video file not uploading"

**Symptoms:** Request completes but no video file uploaded

**Causes:**
- Forgot second step of upload process
- File stream not properly configured

**Solutions:**
```javascript
// Must do BOTH steps:
// 1. Create video object
const createRes = await createVideo();

// 2. Upload file with videoId
const uploadRes = await uploadFile(createRes.videoId, filePath);
```

#### Issue: "File stream error"

**Symptoms:** Stream errors during upload

**Solutions:**
```javascript
let stream = null;
try {
  stream = fs.createReadStream(filePath);
  await upload(stream);
} finally {
  if (stream) stream.destroy();  // Always cleanup
}
```

### HLS Playback Issues

#### Issue: "Video not playing"

**Symptoms:** Black screen or error in video player

**Checklist:**
1. Verify HLS.js is loaded: `window.Hls` exists
2. Check browser supports HLS: `Hls.isSupported()`
3. Verify HLS URL is accessible
4. Check for CORS errors in console
5. Ensure video encoding is complete

**Solutions:**
```javascript
if (!window.Hls) {
  console.error('HLS.js not loaded');
  // Load from CDN
}

if (!Hls.isSupported()) {
  // Use native HLS (Safari) or fallback
  if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = hlsUrl;
  } else {
    console.error('HLS not supported');
  }
}
```

#### Issue: "HLS errors in console"

**Symptoms:** Console shows HLS error events

**Solutions:**
```javascript
hls.on(Hls.Events.ERROR, (event, data) => {
  console.error('HLS Error:', data);

  if (data.fatal) {
    switch (data.type) {
      case Hls.ErrorTypes.NETWORK_ERROR:
        console.log('Recovering from network error');
        hls.startLoad();
        break;

      case Hls.ErrorTypes.MEDIA_ERROR:
        console.log('Recovering from media error');
        hls.recoverMediaError();
        break;

      default:
        console.error('Cannot recover, destroying HLS');
        hls.destroy();
        break;
    }
  }
});
```

### Status Polling Issues

#### Issue: "Polling never stops"

**Symptoms:** Status endpoint called indefinitely

**Causes:**
- Interval not cleared on completion
- Component unmounted without cleanup

**Solutions:**
```javascript
const pollRef = useRef(null);

// Clear on completion
if (status === 'completed' || status === 'failed') {
  clearInterval(pollRef.current);
  pollRef.current = null;
}

// Clear on unmount
useEffect(() => {
  return () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
    }
  };
}, []);
```

#### Issue: "Too many status requests"

**Symptoms:** Rate limit errors, high API usage

**Solutions:**
```javascript
// Increase polling interval
setInterval(poll, 5000);  // 5 seconds instead of 3

// Or implement exponential backoff
let interval = 1000;
const maxInterval = 30000;

function poll() {
  checkStatus().then(status => {
    if (status === 'processing') {
      interval = Math.min(interval * 1.5, maxInterval);
      setTimeout(poll, interval);
    }
  });
}
```

### File Management Issues

#### Issue: "Temp directory filling up"

**Symptoms:** Disk space running low, temp files not deleted

**Solutions:**
```javascript
// Always cleanup in finally block
try {
  await processVideo(tempPath);
} finally {
  fs.unlink(tempPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Failed to delete temp file:', err);
    }
  });
}

// Periodic cleanup job
setInterval(() => {
  cleanupOldTempFiles();
}, 3600000);  // Every hour
```

#### Issue: "Path traversal security error"

**Symptoms:** 400 error: "Invalid file path"

**Causes:**
- Malicious jobId with path traversal characters
- Incorrect path construction

**Solutions:**
```javascript
// Validate UUID format
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if (!uuidRegex.test(jobId)) {
  throw new Error('Invalid job ID');
}

// Validate path stays within temp directory
const fullPath = path.resolve(tempDir, `${jobId}.mp4`);
if (!fullPath.startsWith(path.resolve(tempDir))) {
  throw new Error('Invalid file path');
}
```

### Rate Limiting Issues

#### Issue: "429 Too Many Requests"

**Symptoms:** Requests rejected with 429 status

**Solutions:**
```javascript
// Implement exponential backoff
async function retryWithBackoff(fn, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (error.response?.status === 429 && i < maxRetries - 1) {
        const delay = Math.pow(2, i) * 1000;
        console.log(`Rate limited. Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        throw error;
      }
    }
  }
}

// Usage
await retryWithBackoff(() => generateVideo(prompt));
```

### Memory Leak Issues

#### Issue: "Server memory increasing over time"

**Symptoms:** Node.js process memory grows continuously

**Causes:**
- File streams not destroyed
- HLS instances not destroyed
- Intervals not cleared

**Solutions:**
```javascript
// Always destroy streams
if (readStream) readStream.destroy();

// Always destroy HLS instances
if (hls) hls.destroy();

// Always clear intervals
if (intervalRef.current) {
  clearInterval(intervalRef.current);
  intervalRef.current = null;
}

// Monitor memory
setInterval(() => {
  const used = process.memoryUsage();
  console.log('Memory:', Math.round(used.heapUsed / 1024 / 1024), 'MB');
}, 60000);
```

## Useful Commands

### Check api.video Connection

```bash
curl https://ws.api.video/videos \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### Download Video from api.video

```bash
curl -o video.mp4 "https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl/mp4/source.mp4"
```

### Test HLS URL

```bash
curl "https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4JfOyl/hls/manifest.m3u8"
```

### Check Server Status

```bash
# Check if server is running
curl http://localhost:3000/api/videos

# Check with verbose output
curl -v http://localhost:3000/api/videos/status/test-id
```

## Additional Resources

- [api.video API Reference](https://docs.api.video/reference)
- [api.video Dashboard](https://dashboard.api.video)
- [HLS.js Documentation](https://github.com/video-dev/hls.js/blob/master/docs/API.md)
- [Express.js Best Practices](https://expressjs.com/en/advanced/best-practice-security.html)

---

**Need More Help?**
- Review [Implementation Guide](./03-implementation-guide.md) for detailed code explanations
- Check [Code Examples](./04-code-examples.md) for practical implementations
- See [Core Concepts](./02-core-concepts.md) for architecture understanding
