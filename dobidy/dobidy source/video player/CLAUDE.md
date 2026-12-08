# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI Video Generation & Playback Platform - generates videos from text prompts using AI APIs, hosts them via api.video, and plays them in a custom React player with HLS streaming support.

## Commands

```bash
# Backend development (with auto-reload)
npm run dev

# Backend production
npm start

# React frontend development
npm run client

# Build React for production
npm run build
```

All commands run from `ai made/` directory.

## Architecture

```
User Prompt → React Frontend → Express Backend → AI Video Generator API
                                    ↓
                              api.video (hosting)
                                    ↓
                              HLS Playback
```

### Core Components

**Backend (`ai made/backend-api.js`):**
- `ApiVideoService` class - handles api.video integration (upload, get, delete, token generation)
- `VideoGeneratorService` class - communicates with AI video generators (Runway, Kling, etc.)
- Six REST endpoints under `/api/videos/`
- Rate limiting: 10 generations/hour, 100 general requests/15min
- Optional JWT authentication (enabled when `JWT_SECRET` is set)

**Frontend (`ai made/VideoPlayerApp.jsx`):**
- `VideoGeneratorApp` - main component with prompt input and video library
- `VideoPlayer` - HLS-enabled player using hls.js with custom controls
- Polls `/api/videos/status/:jobId` every 3 seconds during generation
- Uses refs for cleanup (polling intervals, HLS instances)

### Data Flow

1. POST `/api/videos/generate` - starts AI generation job
2. GET `/api/videos/status/:jobId` - poll until `status: 'completed'`
3. POST `/api/videos/publish/:jobId` - downloads from generator, uploads to api.video
4. Frontend receives playback URLs (HLS, MP4, thumbnail)

## Key Configuration

**Required environment variables** (see `ai made/.env.example`):
- `API_VIDEO_KEY` - api.video API key
- `VIDEO_GENERATOR_API_KEY` - AI generator API key
- `VIDEO_GENERATOR_ENDPOINT` - generator base URL (e.g., `https://api.runwayml.com/v1`)

**Optional:**
- `JWT_SECRET` - enables authentication (disabled if not set)
- `TEMP_DIR` - temp file location (defaults to system temp)

## Platform Notes

- Temp files: Windows uses `%TEMP%`, Unix uses `/tmp`
- File streams are cleaned up in `finally` blocks to prevent leaks
- HLS instances destroyed on component unmount/video change

## Documentation

- `ai made/README.md` - full architecture and features
- `ai made/QUICKSTART.md` - 5-minute setup guide
- `ai made/DEPLOYMENT.md` - production deployment (Docker, Vercel, AWS, DigitalOcean)
- `guide/` directory - comprehensive integration documentation
