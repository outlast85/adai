# AI Video Generation & Playback Platform

A complete solution for generating AI videos from text prompts, hosting them via api.video, and playing them in a beautiful custom player.

## 🎯 Architecture Overview

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│   Frontend  │ ───> │   Backend    │ ───> │  Generator  │
│   (React)   │      │   (Node.js)  │      │     API     │
└─────────────┘      └──────────────┘      └─────────────┘
       │                     │                      │
       │                     │                      ▼
       │                     │              ┌─────────────┐
       │                     │              │ Video Ready │
       │                     │              └─────────────┘
       │                     ▼                      │
       │             ┌──────────────┐              │
       │             │   api.video  │ <────────────┘
       │             │   (Hosting)  │
       │             └──────────────┘
       │                     │
       └─────────────────────┘
            HLS Streaming
```

## 🚀 Features

### Backend (Node.js + Express)
- ✅ Video generation job management
- ✅ Integration with video generator APIs (Runway, Kling, Sora, etc.)
- ✅ Automatic upload to api.video after generation
- ✅ Job status polling and webhook support
- ✅ Private video token generation
- ✅ Full CRUD operations for videos

### Frontend (React)
- ✅ Beautiful, futuristic UI with gradient effects
- ✅ Text-to-video prompt interface
- ✅ Real-time generation progress tracking
- ✅ Custom HLS video player with controls
- ✅ Video library management
- ✅ Thumbnail previews
- ✅ Responsive design

### Database (PostgreSQL + Prisma)
- ✅ User management
- ✅ Video job tracking
- ✅ Analytics support
- ✅ API usage monitoring

## 📦 Installation

### Prerequisites
- Node.js 18+ 
- PostgreSQL (or any Prisma-supported database)
- api.video account ([Sign up here](https://api.video))
- Video generator API key (Runway, Kling, etc.)

### 1. Clone and Install Dependencies

```bash
npm install
```

### 2. Set Up Environment Variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env`:
```env
API_VIDEO_KEY=your_api_video_key_here
VIDEO_GENERATOR_API_KEY=your_generator_key_here
VIDEO_GENERATOR_ENDPOINT=https://api.yourprovider.com/v1
DATABASE_URL=postgresql://user:password@localhost:5432/video_app
PORT=3000
```

### 3. Set Up Database

```bash
# Install Prisma CLI
npm install -g prisma

# Run migrations
npx prisma migrate dev --name init

# Generate Prisma Client
npx prisma generate
```

### 4. Start the Server

```bash
# Development mode
npm run dev

# Production mode
npm start
```

## 🎨 Frontend Setup

### Using the React Component

1. **Install HLS.js** (for HLS streaming support):

```bash
npm install hls.js
```

2. **Add to your HTML** (if not using a bundler):

```html
<script src="https://cdn.jsdelivr.net/npm/hls.js@latest"></script>
```

3. **Import and use the component**:

```jsx
import VideoGeneratorApp from './VideoPlayerApp';

function App() {
  return <VideoGeneratorApp />;
}
```

### Custom Fonts (Optional)

Add to your HTML `<head>`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
```

## 🔌 API Endpoints

### Generate Video
```http
POST /api/videos/generate
Content-Type: application/json

{
  "userId": "user-123",
  "prompt": "A serene sunset over ocean waves",
  "options": {
    "duration": 5,
    "aspectRatio": "16:9"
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

### Check Status
```http
GET /api/videos/status/:jobId
```

**Response (Processing):**
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "processing",
  "progress": 45
}
```

**Response (Completed):**
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "videoUrl": "https://generator.com/video.mp4"
}
```

### Publish to api.video
```http
POST /api/videos/publish/:jobId
```

**Response:**
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "videoId": "vi4k0jvEUuaTdRAEjQ4Jfrgz",
  "playbackUrl": "https://embed.api.video/vod/vi4k0jvEUuaTdRAEjQ4Jfrgz",
  "hlsUrl": "https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4Jfrgz/hls/manifest.m3u8",
  "thumbnailUrl": "https://cdn.api.video/vod/vi4k0jvEUuaTdRAEjQ4Jfrgz/thumbnail.jpg"
}
```

### Get Video Details
```http
GET /api/videos/:id?userId=user-123
```

### Delete Video
```http
DELETE /api/videos/:id?userId=user-123
```

## 🎬 Video Generator Integration

### Supported Providers

The backend is designed to work with any video generator API. Here's how to integrate popular providers:

#### Runway Gen-3
```javascript
// In backend-api.js, update VideoGeneratorService
VIDEO_GENERATOR_ENDPOINT=https://api.runwayml.com/v1

// The generateVideo method works with:
// - prompt
// - duration (3-10 seconds)
// - model ("gen3a_turbo")
```

#### Kling AI
```javascript
VIDEO_GENERATOR_ENDPOINT=https://api.kling.ai/v1

// Supports:
// - prompt
// - duration (5-10 seconds)
// - aspect_ratio ("16:9", "9:16", "1:1")
```

#### Custom Provider
Simply update the `VideoGeneratorService` class to match your provider's API format.

## 🔐 Security Best Practices

### API Keys
- Never commit `.env` to version control
- Use environment variables in production
- Rotate keys regularly

### Video Privacy
- Set `public: false` in api.video uploads for private videos
- Use delegated tokens for private video access
- Implement user authentication before video access

### Rate Limiting
Add rate limiting to prevent abuse:

```javascript
npm install express-rate-limit

const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10 // limit each IP to 10 requests per windowMs
});

app.use('/api/videos/generate', limiter);
```

## 📊 Monitoring & Analytics

### Track Video Performance

Use the `VideoAnalytics` model to track:
- Views and unique views
- Watch time and completion rate
- Engagement metrics

Example:

```javascript
// After video playback
await prisma.videoAnalytics.update({
  where: { videoJobId: videoId },
  data: {
    views: { increment: 1 },
    totalPlayTime: { increment: watchTimeInSeconds }
  }
});
```

### Monitor API Costs

Track API usage:

```javascript
await prisma.apiUsage.create({
  data: {
    userId: userId,
    apiProvider: 'runway',
    endpoint: '/generate',
    creditsUsed: 1,
    estimatedCost: 0.05
  }
});
```

## 🎨 Customization

### Changing the UI Theme

Edit the color scheme in `VideoPlayerApp.jsx`:

```javascript
// Main gradient
background: 'linear-gradient(135deg, #0a0e27 0%, #1a1f3a 100%)'

// Accent color
color: '#00ff9d' // Change this to your brand color

// Secondary accent
color: '#00b8ff'
```

### Adding More Video Sources

To support multiple video sources (YouTube, Vimeo, etc.):

```javascript
// In VideoPlayer component
if (video.source === 'youtube') {
  // Use YouTube iframe API
} else if (video.source === 'vimeo') {
  // Use Vimeo player SDK
} else {
  // Use HLS for api.video
}
```

## 🐛 Troubleshooting

### HLS Not Playing
- Ensure HLS.js is loaded: `console.log(window.Hls)`
- Check browser compatibility (Safari has native HLS)
- Verify CORS headers on api.video

### Video Generation Stuck
- Check generator API status
- Verify API key is valid
- Check generator API rate limits
- Look for error messages in job status

### Database Connection Issues
- Verify DATABASE_URL is correct
- Ensure PostgreSQL is running
- Check Prisma schema matches DB

## 📈 Scaling Considerations

### For Production

1. **Use a Queue System**
   - Bull/BullMQ for job processing
   - Redis for job state management

2. **Implement Caching**
   - Cache video metadata
   - Use CDN for thumbnails
   - Cache generator status checks

3. **Add Load Balancing**
   - Multiple backend instances
   - Nginx or HAProxy

4. **Database Optimization**
   - Add indexes for common queries
   - Use connection pooling
   - Consider read replicas

## 📝 License

MIT License - feel free to use this in your projects!

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📧 Support

For issues or questions:
- Check the [api.video documentation](https://docs.api.video)
- Open an issue in this repository
- Contact your video generator API support

---

**Built with ❤️ using Node.js, React, api.video, and AI**
