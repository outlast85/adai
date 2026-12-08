// ============================================================
// VIDEO GENERATION & PLAYBACK API
// Backend service for AI video generation → api.video hosting
// ============================================================

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ============================================================
// CONFIGURATION
// ============================================================

const CONFIG = {
  API_VIDEO_KEY: process.env.API_VIDEO_KEY,
  VIDEO_GENERATOR_API_KEY: process.env.VIDEO_GENERATOR_API_KEY,
  VIDEO_GENERATOR_ENDPOINT: process.env.VIDEO_GENERATOR_ENDPOINT,
  // Example: https://api.runwayml.com/v1 or https://api.kling.ai/v1
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  TEMP_DIR: process.env.TEMP_DIR || (process.platform === 'win32' ? process.env.TEMP : '/tmp')
};

// Validate required environment variables
const requiredEnvVars = ['API_VIDEO_KEY', 'VIDEO_GENERATOR_API_KEY', 'VIDEO_GENERATOR_ENDPOINT'];
const missingVars = requiredEnvVars.filter(key => !CONFIG[key]);
if (missingVars.length > 0) {
  console.error(`Missing required environment variables: ${missingVars.join(', ')}`);
  console.error('Please check your .env file');
  process.exit(1);
}

// ============================================================
// RATE LIMITING
// ============================================================

const generateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 video generations per hour
  message: { error: 'Too many generation requests. Please try again later.' }
});

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per 15 minutes
  message: { error: 'Too many requests. Please slow down.' }
});

app.use('/api/', generalLimiter);

// ============================================================
// AUTHENTICATION MIDDLEWARE
// ============================================================

// Simple JWT-like authentication middleware
// In production, use a proper JWT library (jsonwebtoken)
const authenticateUser = (req, res, next) => {
  // Skip auth in development if JWT_SECRET not set
  if (!CONFIG.JWT_SECRET) {
    console.warn('JWT_SECRET not set - authentication disabled');
    req.userId = req.body?.userId || req.query?.userId || 'anonymous';
    return next();
  }

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required', code: 'NO_TOKEN' });
  }

  const token = authHeader.replace('Bearer ', '');

  try {
    // In production, use jwt.verify(token, CONFIG.JWT_SECRET)
    // For now, simple base64 decode for demo purposes
    const decoded = JSON.parse(Buffer.from(token, 'base64').toString());

    if (!decoded.userId || !decoded.exp || decoded.exp < Date.now()) {
      throw new Error('Invalid or expired token');
    }

    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token', code: 'INVALID_TOKEN' });
  }
};

// Optional authentication - proceeds even without token
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ') && CONFIG.JWT_SECRET) {
    const token = authHeader.replace('Bearer ', '');
    try {
      const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
      if (decoded.userId && decoded.exp && decoded.exp >= Date.now()) {
        req.userId = decoded.userId;
      }
    } catch (e) {
      // Ignore invalid tokens for optional auth
    }
  }

  req.userId = req.userId || req.body?.userId || req.query?.userId || 'anonymous';
  next();
};

// ============================================================
// DATABASE MODELS (Example with Prisma schema)
// ============================================================

/*
model VideoJob {
  id              String   @id @default(uuid())
  userId          String
  prompt          String
  status          String   // 'queued', 'processing', 'completed', 'failed'
  generatorJobId  String?
  generatorUrl    String?
  apiVideoId      String?
  playbackUrl     String?
  thumbnailUrl    String?
  duration        Float?
  errorMessage    String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}
*/

// ============================================================
// API.VIDEO INTEGRATION
// ============================================================

class ApiVideoService {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://ws.api.video';
  }

  async uploadVideo(filePath, title, options = {}) {
    let readStream = null;
    try {
      // Step 1: Create video object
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
      // Ensure stream is destroyed to prevent resource leaks
      if (readStream) {
        readStream.destroy();
      }
    }
  }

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

  async createToken(videoId) {
    // For private videos - creates a delegated token for playback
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
}

// ============================================================
// VIDEO GENERATOR INTEGRATION
// ============================================================

class VideoGeneratorService {
  constructor(apiKey, endpoint) {
    this.apiKey = apiKey;
    this.endpoint = endpoint;
  }

  async generateVideo(prompt, options = {}) {
    try {
      // This is a generic template - adjust based on your actual generator API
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
}

// ============================================================
// INITIALIZE SERVICES
// ============================================================

const apiVideoService = new ApiVideoService(CONFIG.API_VIDEO_KEY);
const videoGeneratorService = new VideoGeneratorService(
  CONFIG.VIDEO_GENERATOR_API_KEY,
  CONFIG.VIDEO_GENERATOR_ENDPOINT
);

// ============================================================
// API ENDPOINTS
// ============================================================

// 1. Generate Video - Start the generation job
app.post('/api/videos/generate', generateLimiter, async (req, res) => {
  try {
    const { userId, prompt, options } = req.body;

    // Input validation
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'Valid userId is required', code: 'INVALID_USER_ID' });
    }

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Valid prompt is required', code: 'INVALID_PROMPT' });
    }

    if (prompt.length > 1000) {
      return res.status(400).json({ error: 'Prompt must be 1000 characters or less', code: 'PROMPT_TOO_LONG' });
    }

    // Validate options if provided
    if (options) {
      if (options.duration !== undefined && (options.duration < 1 || options.duration > 30)) {
        return res.status(400).json({ error: 'Duration must be between 1 and 30 seconds', code: 'INVALID_DURATION' });
      }
      if (options.aspectRatio && !['16:9', '9:16', '1:1'].includes(options.aspectRatio)) {
        return res.status(400).json({ error: 'Invalid aspect ratio. Use 16:9, 9:16, or 1:1', code: 'INVALID_ASPECT_RATIO' });
      }
    }

    // Start video generation
    const generatorJob = await videoGeneratorService.generateVideo(prompt.trim(), options);

    // Save to database
    const videoJob = {
      id: uuidv4(),
      userId: userId,
      prompt: prompt.trim(),
      status: 'processing',
      generatorJobId: generatorJob.jobId,
      createdAt: new Date()
    };

    // TODO: Save to your database
    // await db.videoJob.create({ data: videoJob });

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

// 2. Check Generation Status
app.get('/api/videos/status/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;

    // TODO: Get from your database
    // const videoJob = await db.videoJob.findUnique({ where: { id: jobId } });
    
    // Mock response - replace with actual DB query
    const videoJob = {
      id: jobId,
      status: 'processing',
      generatorJobId: 'mock-generator-id'
    };

    if (!videoJob) {
      return res.status(404).json({ error: 'Job not found' });
    }

    // Check status with generator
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

// 3. Webhook for Generator Completion (optional, alternative to polling)
app.post('/api/videos/generator-webhook', async (req, res) => {
  try {
    const { jobId, status, videoUrl } = req.body;

    // TODO: Find job in database
    // const videoJob = await db.videoJob.findFirst({
    //   where: { generatorJobId: jobId }
    // });

    if (status === 'completed' && videoUrl) {
      // Trigger the publish flow
      // You can do this async or queue it
      publishVideoToApiVideo(videoJob.id, videoUrl);
    } else if (status === 'failed') {
      // TODO: Update database
      // await db.videoJob.update({
      //   where: { id: videoJob.id },
      //   data: { status: 'failed', errorMessage: req.body.error }
      // });
    }

    res.json({ received: true });

  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: error.message });
  }
});

// 4. Publish Video to api.video
app.post('/api/videos/publish/:jobId', async (req, res) => {
  const { jobId } = req.params;

  // Validate jobId format (UUID)
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(jobId)) {
    return res.status(400).json({ error: 'Invalid job ID format' });
  }

  // Safe temp path construction
  const tempPath = path.join(CONFIG.TEMP_DIR, `${jobId}.mp4`);

  // Validate path doesn't escape temp directory
  if (!tempPath.startsWith(CONFIG.TEMP_DIR)) {
    return res.status(400).json({ error: 'Invalid file path' });
  }

  try {
    // TODO: Get from database
    // const videoJob = await db.videoJob.findUnique({ where: { id: jobId } });

    // Mock - replace with actual DB query
    const videoJob = {
      id: jobId,
      generatorUrl: 'https://example.com/video.mp4',
      prompt: 'A beautiful sunset'
    };

    if (!videoJob || !videoJob.generatorUrl) {
      return res.status(400).json({ error: 'Video not ready for publishing' });
    }

    // Download video from generator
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

    // TODO: Update database
    // await db.videoJob.update({
    //   where: { id: jobId },
    //   data: {
    //     status: 'completed',
    //     apiVideoId: apiVideoResult.videoId,
    //     playbackUrl: apiVideoResult.playbackUrl,
    //     thumbnailUrl: apiVideoResult.thumbnailUrl
    //   }
    // });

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
    // Clean up temp file (async, non-blocking)
    fs.promises.unlink(tempPath).catch((err) => {
      if (err.code !== 'ENOENT') {
        console.error(`Failed to delete temp file ${tempPath}:`, err.message);
      }
    });
  }
});

// 5. Get Video Details
app.get('/api/videos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.query;

    // TODO: Get from database and check permissions
    // const videoJob = await db.videoJob.findUnique({
    //   where: { id: id }
    // });
    
    // if (videoJob.userId !== userId) {
    //   return res.status(403).json({ error: 'Unauthorized' });
    // }

    // Mock response
    const videoJob = {
      id: id,
      status: 'completed',
      playbackUrl: 'https://embed.api.video/vod/vi123',
      thumbnailUrl: 'https://cdn.api.video/vod/vi123/thumbnail.jpg',
      prompt: 'Example prompt'
    };

    // For private videos, generate a token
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

// 6. Delete Video
app.delete('/api/videos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.query;

    // TODO: Get from database and check permissions
    // const videoJob = await db.videoJob.findUnique({
    //   where: { id: id }
    // });
    
    // if (videoJob.userId !== userId) {
    //   return res.status(403).json({ error: 'Unauthorized' });
    // }

    // Delete from api.video if exists
    // if (videoJob.apiVideoId) {
    //   await apiVideoService.deleteVideo(videoJob.apiVideoId);
    // }

    // Delete from database
    // await db.videoJob.delete({ where: { id: id } });

    res.json({ success: true, message: 'Video deleted' });

  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================================
// BACKGROUND JOBS / POLLING
// ============================================================

async function publishVideoToApiVideo(jobId, videoUrl) {
  const tempPath = path.join(CONFIG.TEMP_DIR, `${jobId}.mp4`);

  try {
    // Download video
    await videoGeneratorService.downloadVideo(videoUrl, tempPath);

    // Upload to api.video
    const apiVideoResult = await apiVideoService.uploadVideo(
      tempPath,
      `Generated Video ${jobId}`
    );

    // Update database
    // await db.videoJob.update({
    //   where: { id: jobId },
    //   data: {
    //     status: 'completed',
    //     apiVideoId: apiVideoResult.videoId,
    //     playbackUrl: apiVideoResult.playbackUrl,
    //     thumbnailUrl: apiVideoResult.thumbnailUrl
    //   }
    // });

    console.log(`Video ${jobId} published successfully`);
    return apiVideoResult;
  } catch (error) {
    console.error(`Failed to publish video ${jobId}:`, error);

    // Update database with error
    // await db.videoJob.update({
    //   where: { id: jobId },
    //   data: {
    //     status: 'failed',
    //     errorMessage: error.message
    //   }
    // });
    throw error;
  } finally {
    // Clean up temp file (async, non-blocking)
    fs.promises.unlink(tempPath).catch((err) => {
      if (err.code !== 'ENOENT') {
        console.error(`Failed to delete temp file ${tempPath}:`, err.message);
      }
    });
  }
}

// Poll for completed generator jobs (alternative to webhooks)
async function pollGeneratorJobs() {
  // TODO: Get all processing jobs from database
  // const processingJobs = await db.videoJob.findMany({
  //   where: { status: 'processing' }
  // });

  // for (const job of processingJobs) {
  //   try {
  //     const status = await videoGeneratorService.checkStatus(job.generatorJobId);
  //     
  //     if (status.status === 'completed' && status.videoUrl) {
  //       await publishVideoToApiVideo(job.id, status.videoUrl);
  //     } else if (status.status === 'failed') {
  //       await db.videoJob.update({
  //         where: { id: job.id },
  //         data: { status: 'failed', errorMessage: status.error }
  //       });
  //     }
  //   } catch (error) {
  //     console.error(`Error polling job ${job.id}:`, error);
  //   }
  // }
}

// Run polling every 30 seconds (only if not using webhooks)
// setInterval(pollGeneratorJobs, 30000);

// ============================================================
// START SERVER
// ============================================================

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Video API server running on port ${PORT}`);
});

module.exports = app;
