# Core Concepts - api.video VOD Integration

Understanding the fundamental concepts and architecture of the api.video integration.

## Table of Contents

1. [Video Lifecycle](#video-lifecycle)
2. [System Architecture](#system-architecture)
3. [API Integration Patterns](#api-integration-patterns)
4. [Key Concepts](#key-concepts)
5. [Data Flow](#data-flow)

## Video Lifecycle

The complete journey of a video through the ADAI system:

### Stage 1: Generation Request

```
Client Request → Backend Validation → AI Generator API
```

1. User submits a text prompt
2. Backend validates input (length, format, user permissions)
3. Request forwarded to AI video generator
4. Generator returns job ID for tracking

### Stage 2: Processing

```
AI Generator → Background Processing → Status Polling
```

1. AI generator processes the video creation
2. Backend polls for status updates (every 3 seconds on frontend)
3. Progress updates displayed to user
4. Completion triggers automatic publish workflow

### Stage 3: Publishing

```
Download from Generator → Upload to api.video → Return Playback URLs
```

1. Backend downloads generated video to temporary storage
2. Video uploaded to api.video with metadata
3. api.video encodes video for streaming
4. Playback URLs returned (HLS, MP4, player embed)
5. Temporary file cleaned up

### Stage 4: Playback

```
Client Requests Video → api.video CDN → HLS Streaming
```

1. Frontend requests video playback
2. api.video serves video via global CDN
3. HLS.js handles adaptive streaming
4. Custom controls provide playback management

## System Architecture

### Three-Tier Architecture

```
┌─────────────────────────────────────┐
│         Frontend Layer              │
│   (React Component - Browser)       │
│                                     │
│  - Video Player with HLS Support    │
│  - Generation Interface             │
│  - Video Library Management         │
└──────────┬──────────────────────────┘
           │
           │ REST API (HTTP/JSON)
           ▼
┌─────────────────────────────────────┐
│        Backend Layer                │
│    (Node.js + Express Server)       │
│                                     │
│  ┌─────────────────────────────┐   │
│  │  API Endpoints              │   │
│  │  - POST /api/videos/generate│   │
│  │  - GET  /api/videos/status  │   │
│  │  - POST /api/videos/publish │   │
│  └─────────────────────────────┘   │
│                                     │
│  ┌──────────────┐  ┌──────────┐   │
│  │Video Gen     │  │api.video │   │
│  │Service       │  │Service   │   │
│  └──────────────┘  └──────────┘   │
└──────────┬──────────────┬───────────┘
           │              │
           ▼              ▼
┌────────────────┐  ┌──────────────┐
│ AI Video Gen   │  │  api.video   │
│ External API   │  │  REST API    │
└────────────────┘  └──────────────┘
```

### Component Responsibilities

#### Frontend (VideoPlayerApp.jsx)

**Responsibilities:**
- User interface for video generation
- Video playback with custom controls
- Status polling and progress updates
- Video library management

**Key Features:**
- HLS streaming support via hls.js
- Automatic cleanup of HLS instances
- Progress tracking and seeking
- Volume controls
- Video thumbnail generation

#### Backend (backend-api.js)

**Responsibilities:**
- API request handling and validation
- Integration with external services
- File management (download/upload/cleanup)
- Rate limiting and security
- Error handling and logging

**Key Services:**
- `ApiVideoService` - api.video integration
- `VideoGeneratorService` - AI generator integration

## API Integration Patterns

### Pattern 1: Two-Step Video Creation (api.video)

api.video requires a two-step process for video uploads:

```javascript
// Step 1: Create video object (metadata only)
POST https://ws.api.video/videos
{
  "title": "Video Title",
  "public": false,
  "metadata": [...]
}
// Returns: { videoId: "vi123...", ... }

// Step 2: Upload video file
POST https://ws.api.video/videos/{videoId}/source
Content-Type: multipart/form-data
// File in request body
```

**Why Two Steps?**
- Separates metadata from file upload
- Allows pre-allocation of video ID
- Enables upload resumption
- Better error handling

### Pattern 2: Status Polling

The frontend polls for status updates using a polling interval:

```javascript
// Start polling when generation begins
setInterval(async () => {
  const status = await fetch(`/api/videos/status/${jobId}`);
  // Update UI with status
  if (status === 'completed') {
    clearInterval(); // Stop polling
  }
}, 3000); // Poll every 3 seconds
```

**Alternative: Webhooks**

The backend also supports webhook-based updates:

```javascript
// Generator calls this when video is ready
POST /api/videos/generator-webhook
{
  "jobId": "gen123",
  "status": "completed",
  "videoUrl": "https://..."
}
```

### Pattern 3: Temporary File Management

Videos are temporarily stored during the publish process:

```javascript
const tempPath = path.join(CONFIG.TEMP_DIR, `${jobId}.mp4`);

try {
  // Download from generator
  await downloadVideo(generatorUrl, tempPath);

  // Upload to api.video
  await uploadVideo(tempPath, title);

} finally {
  // Always cleanup temp file
  fs.unlink(tempPath).catch(err => {
    if (err.code !== 'ENOENT') console.error(err);
  });
}
```

## Key Concepts

### Video Object Structure

A video object in our system contains:

```typescript
interface VideoJob {
  id: string;                    // Our internal job ID (UUID)
  userId: string;                // User who created the video
  prompt: string;                // Original text prompt
  status: string;                // 'queued', 'processing', 'completed', 'failed'

  // Generator fields
  generatorJobId: string;        // External generator job ID
  generatorUrl: string;          // URL to download generated video

  // api.video fields
  apiVideoId: string;            // api.video video ID (vi...)
  playbackUrl: string;           // Embed player URL
  hlsUrl: string;                // HLS streaming URL
  mp4Url: string;                // Direct MP4 URL
  thumbnailUrl: string;          // Video thumbnail URL

  // Metadata
  duration: number;              // Video duration in seconds
  errorMessage: string;          // Error details if failed
  createdAt: Date;               // Creation timestamp
  updatedAt: Date;               // Last update timestamp
}
```

### Video States

Videos progress through these states:

1. **queued** - Generation request submitted, waiting to start
2. **processing** - AI generator is creating the video
3. **completed** - Video generated, uploaded to api.video, ready for playback
4. **failed** - Error occurred during generation or upload

### Authentication Methods

#### Backend-to-api.video

Uses Bearer token authentication:

```javascript
headers: {
  'Authorization': `Bearer ${API_VIDEO_KEY}`
}
```

#### Client-to-Backend

Supports optional JWT authentication:

```javascript
headers: {
  'Authorization': `Bearer ${userToken}`
}
```

If JWT_SECRET is not set, authentication is disabled for development.

### Private vs Public Videos

#### Public Videos

- Anyone with the URL can access
- No authentication required for playback
- Suitable for marketing content, public galleries

```javascript
await apiVideoService.uploadVideo(filePath, title, {
  public: true
});
```

#### Private Videos

- Require delegated tokens for playback
- Token expires after set duration
- Suitable for user-generated content, protected media

```javascript
// Upload as private
await apiVideoService.uploadVideo(filePath, title, {
  public: false
});

// Generate token for playback
const token = await apiVideoService.createToken(videoId);
```

### Metadata System

api.video supports custom metadata as key-value pairs:

```javascript
metadata: [
  { key: 'jobId', value: 'abc-123' },
  { key: 'prompt', value: 'A beautiful sunset' },
  { key: 'userId', value: 'user-456' },
  { key: 'aspectRatio', value: '16:9' }
]
```

**Use Cases:**
- Link api.video videos back to your database
- Store generation parameters
- Track video source/origin
- Enable filtering and search

## Data Flow

### Complete Request Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant B as Backend
    participant G as AI Generator
    participant A as api.video

    C->>B: POST /api/videos/generate
    B->>G: Generate video request
    G-->>B: Job ID
    B-->>C: Job ID + status

    loop Polling
        C->>B: GET /api/videos/status/{id}
        B->>G: Check status
        G-->>B: Status update
        B-->>C: Status + progress
    end

    G-->>B: Video URL (completed)
    B->>G: Download video
    G-->>B: Video file

    B->>A: Create video object
    A-->>B: Video ID
    B->>A: Upload video file
    A-->>B: Playback URLs

    B-->>C: Video ready + URLs
    C->>A: Request HLS stream
    A-->>C: Video stream
```

### Error Handling Flow

```
Request → Validation → Try Operation
                           │
                           ├─ Success → Return data
                           │
                           └─ Error → Catch
                                       │
                                       ├─ Log error
                                       ├─ Cleanup resources
                                       └─ Return error response
```

## Performance Considerations

### Rate Limiting

Our implementation includes two rate limiters:

1. **Generation Limiter**: 10 videos per hour per IP
2. **General Limiter**: 100 requests per 15 minutes per IP

```javascript
const generateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10
});
```

### Polling Frequency

Frontend polls every 3 seconds:

```javascript
setInterval(pollStatus, 3000);
```

**Considerations:**
- Balance between responsiveness and server load
- Could implement exponential backoff for long-running jobs
- Webhooks eliminate polling overhead

### Resource Cleanup

Critical for preventing:
- Disk space exhaustion
- Memory leaks
- File handle exhaustion

```javascript
// Always cleanup in finally block
finally {
  fs.unlink(tempPath).catch(handleError);
  if (readStream) readStream.destroy();
}
```

## Security Considerations

### API Key Protection

- Never expose API keys in frontend code
- Store in environment variables
- Use different keys for dev/prod
- Rotate keys periodically

### File Path Validation

```javascript
// Prevent path traversal attacks
if (!tempPath.startsWith(CONFIG.TEMP_DIR)) {
  return res.status(400).json({ error: 'Invalid file path' });
}
```

### Input Validation

All user inputs are validated:
- Prompt length limits (max 1000 characters)
- Duration constraints (1-30 seconds)
- Aspect ratio whitelist
- UUID format validation

### Rate Limiting

Prevents abuse and DoS attacks:
- Per-endpoint limits
- IP-based tracking
- Configurable thresholds

## Next Steps

- [Implementation Guide](./03-implementation-guide.md) - Deep dive into the code
- [Code Examples](./04-code-examples.md) - Practical implementation examples
- [Quick Reference](./05-quick-reference.md) - API endpoints and common tasks

---

**See Also:**
- [api.video Video Object Reference](https://docs.api.video/reference/api/Videos#video-object)
- [HLS Streaming Specification](https://datatracker.ietf.org/doc/html/rfc8216)
