# Plan: Veo 3.1 Video Generation Integration

## Overview
Replace/supplement Kling AI with Google Veo 3.1 for video generation, enabling native multi-scene support with automatic continuity.

## Key Veo 3.1 Advantages
- **Scene Extension**: Native API to extend videos with new scenes (automatic continuity)
- **Up to 148 seconds**: 8s base + multiple 7s extensions
- **Reference Images**: Up to 3 images for character/style consistency
- **First/Last Frame Control**: Smooth transitions between images
- **Native Audio**: Synchronized sound effects and dialogue

## API Details

### Authentication
- API Key via `x-goog-api-key` header
- Base URL: `https://generativelanguage.googleapis.com/v1beta`

### Parameters
| Parameter | Values |
|-----------|--------|
| duration | 4, 6, 8 seconds |
| aspectRatio | "16:9", "9:16" |
| resolution | "720p", "1080p" |
| negativePrompt | string |

### Multi-Scene Flow (Scene Extension)
```
Scene 1: Generate 8s video with prompt
    ↓ (Veo returns video file)
Scene 2: Call generateVideos with video + new prompt
    ↓ (Veo returns 15s video: original + extension)
Scene 3: Call generateVideos with extended video + new prompt
    ↓ (Veo returns 22s video: all scenes combined)
```
**Result**: Single continuous video with all scenes - no stitching needed!

---

## Implementation Steps

### Step 1: Create Veo Service
**File**: `src/lib/video/veo-service.ts`

```typescript
interface VeoGenerateResponse {
  operationName: string;
  status: string;
}

interface VeoStatusResponse {
  done: boolean;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  videoUrl?: string;
  error?: string;
}

class VeoService {
  // Text-to-video generation
  async generateVideo(prompt: string, options: VideoOptions): Promise<VeoGenerateResponse>

  // Image-to-video generation
  async generateImageToVideo(prompt: string, image: string, options: VideoOptions): Promise<VeoGenerateResponse>

  // Scene extension (for multi-scene)
  async extendVideo(videoData: string, prompt: string, options: VideoOptions): Promise<VeoGenerateResponse>

  // Check operation status
  async checkStatus(operationName: string): Promise<VeoStatusResponse>

  // Download video
  async downloadVideo(uri: string): Promise<ArrayBuffer>
}
```

### Step 2: Create Video Provider Abstraction
**File**: `src/lib/video/video-provider.ts`

```typescript
interface VideoProvider {
  generateVideo(prompt: string, options: VideoOptions): Promise<{ jobId: string }>
  generateWithImage(prompt: string, images: ImageUpload[], options: VideoOptions): Promise<{ jobId: string }>
  checkStatus(jobId: string): Promise<VideoStatus>
}

function getVideoProvider(): VideoProvider {
  const provider = process.env.VIDEO_PROVIDER || 'kling';
  return provider === 'veo' ? new VeoService() : new KlingService();
}
```

### Step 3: Add Multi-Scene Generation Service
**File**: `src/lib/video/multi-scene-generator.ts`

```typescript
interface SceneConfig {
  prompt: string;
  duration: number;
}

async function generateMultiSceneVideo(
  scenes: SceneConfig[],
  options: VideoOptions
): Promise<{ jobId: string }> {
  // Scene 1: Generate base video
  let currentVideo = await veoService.generateVideo(scenes[0].prompt, options);
  let videoData = await waitAndDownload(currentVideo);

  // Scenes 2+: Extend with each scene prompt
  for (let i = 1; i < scenes.length; i++) {
    currentVideo = await veoService.extendVideo(videoData, scenes[i].prompt, options);
    videoData = await waitAndDownload(currentVideo);
  }

  return { jobId: currentVideo.operationName };
}
```

### Step 4: Update Environment Configuration
**File**: `.env.local`

```env
# Video Provider: 'kling' or 'veo'
VIDEO_PROVIDER=veo

# Veo 3.1 (Google Gemini API)
GOOGLE_AI_API_KEY=your_gemini_api_key
```

### Step 5: Update Video Generation Route
**File**: `src/app/api/video/generate/route.ts`

- Import `getVideoProvider()` instead of `getKlingService()`
- Add multi-scene detection from request
- If multi-scene + veo: call `generateMultiSceneVideo()`
- Else: call single video generation

### Step 6: Update Status Routes
**Files**:
- `src/app/api/video/status/[jobId]/route.ts`
- `src/app/api/video/stream/[jobId]/route.ts`

- Store provider type in job storage
- Call appropriate status check based on provider

### Step 7: Update Job Storage Schema
**File**: `src/lib/storage/job-storage.ts`

Add `provider` field to track which service generated the video:
```typescript
interface StoredJob {
  // ... existing fields
  provider: 'kling' | 'veo';
  veoOperationName?: string;
  scenes?: SceneConfig[];  // For multi-scene tracking
}
```

### Step 8: Update Types
**File**: `src/lib/types.ts`

```typescript
type VideoProvider = 'kling' | 'veo';

interface MultiSceneRequest {
  scenes: Array<{
    prompt: string;
    duration: number;
  }>;
  totalDuration: number;
}
```

---

## Files to Create
1. `src/lib/video/veo-service.ts` - Veo API client
2. `src/lib/video/video-provider.ts` - Provider abstraction
3. `src/lib/video/multi-scene-generator.ts` - Multi-scene orchestration

## Files to Modify
1. `src/app/api/video/generate/route.ts` - Add Veo support
2. `src/app/api/video/status/[jobId]/route.ts` - Add Veo status
3. `src/app/api/video/stream/[jobId]/route.ts` - Add Veo streaming
4. `src/lib/storage/job-storage.ts` - Add provider field
5. `src/lib/types.ts` - Add Veo types
6. `.env.local` - Add Veo API key

---

## Prerequisites

### Get Google AI API Key
1. Go to https://aistudio.google.com/apikey
2. Create a new API key
3. Add to `.env.local` as `GOOGLE_AI_API_KEY=your_key`

---

## Verification

### Test Single Scene (Veo)
1. Set `VIDEO_PROVIDER=veo` in .env.local
2. Add `GOOGLE_AI_API_KEY`
3. Run app, go through wizard to Step 6
4. Generate video, verify it uses Veo
5. Check video plays correctly

### Test Multi-Scene
1. Enable multi-scene mode in Step 4
2. Select 20s or 30s duration
3. Generate video
4. Verify all scenes appear in final video
5. Verify scene transitions are smooth (continuity from scene extension)

### Test Fallback
1. Set `VIDEO_PROVIDER=kling`
2. Verify Kling still works as before

---

## Estimated Effort
- Veo Service: ~100 lines
- Provider Abstraction: ~50 lines
- Multi-Scene Generator: ~80 lines
- Route Updates: ~60 lines
- Total: ~300 lines of code

## Notes
- Veo polling interval: 10 seconds (vs Kling's 5s)
- Veo max latency: 6 minutes
- Scene extension requires 720p resolution
- Videos retained on Veo servers for 2 days
