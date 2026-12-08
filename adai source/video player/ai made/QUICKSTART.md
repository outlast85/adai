# 🚀 Quick Start Guide

Get your video generation app running in 5 minutes!

## Step 1: Install Dependencies (1 min)

```bash
npm install
```

## Step 2: Set Up Environment Variables (2 min)

1. **Get your api.video API key:**
   - Go to https://dashboard.api.video/
   - Sign up for free (includes free tier)
   - Copy your API key from the dashboard

2. **Get your video generator API key:**
   - Choose a provider (Runway, Kling, Pika, etc.)
   - Sign up and get API key
   - Note the API endpoint

3. **Create `.env` file:**

```bash
cp .env.example .env
```

Edit `.env`:
```env
API_VIDEO_KEY=apiv_YOUR_KEY_HERE
VIDEO_GENERATOR_API_KEY=your_generator_key_here
VIDEO_GENERATOR_ENDPOINT=https://api.runwayml.com/v1
DATABASE_URL=postgresql://postgres:password@localhost:5432/video_app
PORT=3000
```

## Step 3: Set Up Database (1 min)

```bash
# Install PostgreSQL if you don't have it
# macOS: brew install postgresql
# Ubuntu: sudo apt-get install postgresql

# Create database
createdb video_app

# Run migrations
npx prisma migrate dev --name init

# Generate Prisma Client
npx prisma generate
```

## Step 4: Start the Server (30 sec)

```bash
npm run dev
```

Server will start at `http://localhost:3000`

## Step 5: Test the Frontend (30 sec)

Open your browser and navigate to your React app or use the component:

```jsx
import VideoGeneratorApp from './VideoPlayerApp';

function App() {
  return <VideoGeneratorApp />;
}
```

## 🎬 First Video Generation

1. Enter a prompt: "A beautiful sunset over the ocean"
2. Click "Generate Video"
3. Wait for generation (usually 30-120 seconds)
4. Video automatically uploads to api.video
5. Watch in the player!

## 📝 API Test with cURL

```bash
# Generate a video
curl -X POST http://localhost:3000/api/videos/generate \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "test-user",
    "prompt": "A cat playing piano",
    "options": {
      "duration": 5,
      "aspectRatio": "16:9"
    }
  }'

# Response:
# {
#   "jobId": "550e8400-e29b-41d4-a716-446655440000",
#   "status": "processing"
# }

# Check status
curl http://localhost:3000/api/videos/status/550e8400-e29b-41d4-a716-446655440000

# Publish to api.video (when ready)
curl -X POST http://localhost:3000/api/videos/publish/550e8400-e29b-41d4-a716-446655440000
```

## 🎯 Expected Flow

```
1. User enters prompt
2. Backend calls generator API
3. Generator processes (30-120s)
4. Backend polls for completion
5. When done, downloads video
6. Uploads to api.video
7. Frontend displays HLS player
8. User watches video!
```

## ⚙️ Configuration Options

### Video Generator Settings

Modify in `backend-api.js`:

```javascript
const generatorJob = await videoGeneratorService.generateVideo(prompt, {
  duration: 5,          // seconds (3-10)
  aspectRatio: '16:9',  // or '9:16', '1:1'
  model: 'default',     // depends on provider
  quality: 'high'       // if supported
});
```

### api.video Settings

```javascript
const apiVideoResult = await apiVideoService.uploadVideo(
  tempPath,
  'Video Title',
  {
    public: false,        // true = anyone can view
    metadata: [           // custom metadata
      { key: 'userId', value: userId },
      { key: 'category', value: 'ai-generated' }
    ]
  }
);
```

## 🔧 Common Issues

### "Database connection failed"
```bash
# Make sure PostgreSQL is running
brew services start postgresql  # macOS
sudo service postgresql start   # Linux

# Verify DATABASE_URL in .env is correct
```

### "api.video upload failed"
```bash
# Check your API key
# Verify you have storage quota (free tier: 50GB)
# Check https://dashboard.api.video/
```

### "Generator timeout"
```bash
# Increase timeout in axios config
timeout: 300000 // 5 minutes

# Or use webhooks instead of polling
```

### "HLS not playing in browser"
```bash
# Add HLS.js script to your HTML
<script src="https://cdn.jsdelivr.net/npm/hls.js@latest"></script>

# Or install as npm package
npm install hls.js
```

## 📚 Next Steps

1. **Add Authentication**
   - Install: `npm install jsonwebtoken bcrypt`
   - Implement JWT-based auth
   - Protect video endpoints

2. **Set Up Webhooks**
   - Configure generator webhook URL
   - Handle async completion
   - Avoid polling overhead

3. **Add Queue System**
   - Install: `npm install bull`
   - Use Redis for job queue
   - Better job management

4. **Deploy to Production**
   - See `DEPLOYMENT.md` for detailed guide
   - Use Docker for consistency
   - Set up monitoring

## 🎨 Customization

### Change UI Colors

Edit in `VideoPlayerApp.jsx`:

```javascript
// Main background
background: 'linear-gradient(135deg, #0a0e27 0%, #1a1f3a 100%)'

// Accent color (change #00ff9d)
background: 'linear-gradient(90deg, #00ff9d 0%, #00b8ff 100%)'
```

### Add Your Logo

```jsx
<header>
  <img src="/logo.png" alt="Logo" style={{ height: '40px' }} />
  <h1>Your App Name</h1>
</header>
```

## 🆘 Getting Help

- Check `README.md` for detailed documentation
- See `DEPLOYMENT.md` for production setup
- Look at code comments in `backend-api.js`
- Test with the included cURL examples

## 🎉 You're Ready!

Your AI video generation platform is now running. Generate your first video and see the magic happen!

**Pro Tips:**
- Start with short videos (3-5 seconds) to test
- Use specific, descriptive prompts for best results
- Monitor your api.video dashboard for storage usage
- Check generator API pricing to avoid surprises

Enjoy creating AI videos! 🚀🎬
