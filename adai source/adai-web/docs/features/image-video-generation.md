# Image + Text to Video Generation

This document describes the Image + Text to Video Generation feature, implemented as part of the Kling Omni-Video API integration.

---

## Overview

ADAI supports two video generation modes:

1. **Text-to-Video** - Generate videos from text prompts only
2. **Image + Text to Video** (Omni-Video) - Generate videos using text prompts combined with reference images

The Omni-Video feature allows users to upload 1-4 images (product photos, logos, brand assets) that are incorporated into the AI-generated video alongside the production prompt.

---

## User Workflow

### Step-by-Step Process

1. User completes the conversation workflow (Discovery → Brief Review → Scenario Selection)
2. Carmen generates a production prompt based on the selected scenario
3. User sees the production prompt with an optional image upload section
4. User uploads images (optional):
   - Drag-and-drop or click to browse
   - Crop each image with aspect ratio presets
   - Assign a role to each image (reference, first_frame, end_frame)
5. User clicks "Generate Video"
6. System validates images and routes to appropriate API:
   - If images present → Kling Omni-Video API (`/v1/videos/omni-video`)
   - If no images → Kling Text2Video API (`/v1/videos/text2video`)
7. Video generation begins, user can track progress via polling or SSE

---

## Image Upload and Processing

### ImageUploader Component

**Location:** `src/components/video/ImageUploader.tsx`

The ImageUploader component provides a comprehensive image upload and processing interface:

#### Features

- **Drag-and-drop interface** - Users can drag images directly into the upload zone
- **Image cropping** - Interactive cropping with react-image-crop library
- **Aspect ratio presets** - Free, 1:1, 16:9, 9:16
- **Role assignment** - Each image can be assigned a specific role
- **Multi-image support** - Up to 4 images can be uploaded
- **Real-time validation** - Instant feedback on file size, type, and dimension errors

#### Technical Implementation

**File Upload:**
- Accepted formats: JPEG, PNG
- Max file size: 10MB per image
- Min dimensions: 300x300 pixels
- File validation occurs before cropping

**Image Cropping:**
- Uses `react-image-crop` library
- Canvas-based cropping at 92% quality
- Original image preserved for re-cropping
- Aspect ratio can be changed dynamically
- Crop can be applied, skipped, or cancelled

**Data Processing:**
- Files converted to base64 (without data URI prefix)
- Cropped images rendered to canvas, then converted to base64
- File size calculated from base64 length
- Preview URLs generated for UI display

**State Management:**
```typescript
interface ProcessedImage {
  id: string;
  data: ImageUpload;           // Validated data sent to API
  preview: string;             // data URL for display
  fileName: string;
  originalFile: File;          // Original for re-cropping
  originalPreview: string;     // Original preview for reset
  hasBeenCropped: boolean;
}
```

---

## Image Role System

Each uploaded image is assigned a role that determines how it's used in video generation.

### Role Types

#### 1. Reference (`reference`)
- **Purpose:** General reference for the AI (product, logo, brand assets)
- **Behavior:** AI uses image as visual inspiration throughout the video
- **Constraints:** Multiple images can have this role
- **Default:** All images default to `reference` role

#### 2. First Frame (`first_frame`)
- **Purpose:** Use as the opening frame of the video
- **Behavior:** Video begins with this image established
- **Constraints:**
  - Maximum 1 image can be `first_frame`
  - Required if `end_frame` is used
- **Use Case:** Product hero shot, brand logo reveal

#### 3. End Frame (`end_frame`)
- **Purpose:** Use as the closing frame of the video
- **Behavior:** Video concludes with this image
- **Constraints:**
  - Maximum 1 image can be `end_frame`
  - Requires a `first_frame` to be set
- **Use Case:** Final product shot, call-to-action with logo

### Role Validation

The system enforces these constraints:

**Client-side (ImageUploader):**
- Disables role selection buttons when constraints would be violated
- Shows validation errors when user attempts invalid role changes
- Auto-resets `end_frame` to `reference` if `first_frame` is removed

**Server-side (API route):**
- Validates role constraints in `/api/video/generate`
- Returns 400 error if constraints violated
- Ensures data integrity before calling Kling API

---

## Integration with Kling Omni-Video API

### API Routing

**KlingService** (`src/lib/video/kling-service.ts`) provides dual-endpoint support:

```typescript
// Text-to-video
async generateVideo(prompt: string, options: {...})
  → POST /v1/videos/text2video

// Image + text to video
async generateOmniVideo(prompt: string, omniOptions: {...})
  → POST /v1/videos/omni-video
```

### Request Flow

1. **Generate Route** (`/api/video/generate`)
   - Receives `{ prompt, options?, images? }`
   - Validates images array (schema, role constraints)
   - Determines `generationType`: `'text2video'` or `'omni-video'`
   - Prepends missing `<<<image_N>>>` references to prompt
   - Calls appropriate KlingService method

2. **Image Transformation**
   ```typescript
   const imageList = validatedImages.map(img => ({
     image_url: img.base64,  // Base64 data
     type: img.role === 'first_frame' || img.role === 'end_frame'
       ? img.role
       : undefined
   }));
   ```

3. **Kling API Request**
   ```json
   {
     "prompt": "<<<image_1>>> emerges from soft mist...",
     "duration": 5,
     "aspect_ratio": "9:16",
     "mode": "std",
     "image_list": [
       { "image_url": "base64data...", "type": "first_frame" },
       { "image_url": "base64data..." }
     ]
   }
   ```

### Status Polling

**Job Storage** tracks generation type:

```typescript
interface StoredJob {
  id: string;
  klingJobId: string;
  prompt: string;
  status: VideoStatus;
  generationType?: 'text2video' | 'omni-video';  // New field
  // ... other fields
}
```

**Status Routes** check `generationType` and poll correct endpoint:
- Text2video jobs → `GET /v1/videos/text2video/{jobId}`
- Omni-video jobs → `GET /v1/videos/omni-video/{jobId}`

---

## Carmen Image Reference Syntax

Carmen (Production Prompt Creator) uses special syntax to reference uploaded images in production prompts.

### Syntax Format

```
<<<image_N>>>
```

Where `N` is the image number (1-4).

### Carmen Prompt Instructions

From `prompts/carmen.md`:

**Guidelines:**
1. **Describe HOW the image appears/moves, not just that it exists**
   - Good: `"<<<image_1>>> emerges from soft morning mist, rotating slowly to reveal product details"`
   - Bad: `"Show <<<image_1>>> in the video"`

2. **Integrate images naturally into the visual narrative**
   - Place references where they make cinematic sense
   - Describe the visual treatment: lighting, movement, transitions

3. **Consider image roles:**
   - Reference images: Use throughout where product/logo should appear
   - First frame images: Begin the scene with this image established
   - End frame images: Conclude with this image as the final visual

### Examples from Carmen

**Product reveal with logo:**
```
<<<image_1>>> glides into frame on a sleek marble surface, soft studio lighting
accentuating texture. Slow dolly-in as <<<image_2>>> (brand logo) materializes
with subtle glow, lower third.
```

**First frame to product feature:**
```
Open on <<<image_1>>> (product hero shot) with cinematic shallow depth of field.
Camera pulls back to reveal lifestyle context, warm golden hour lighting.
```

**Brand integration:**
```
Dynamic montage: <<<image_1>>> (product) in motion against minimalist backdrop,
<<<image_2>>> (logo) watermark subtly present. High-contrast commercial aesthetic.
```

### Production Service Integration

**ProductionService** (`src/services/production-service.ts`) passes image context to Carmen:

```typescript
export interface ImageContext {
  count: number;
  roles: ImageRole[];
}

export interface ProductionInput {
  scenario: Scenario;
  creativeBrief: CreativeBrief;
  imageContext?: ImageContext;  // Optional image context
}
```

When images are uploaded, the service:
1. Builds an image context section for Carmen's prompt
2. Lists each image with its role
3. Instructs Carmen to use `<<<image_N>>>` syntax
4. Provides role-specific guidance (reference, first_frame, end_frame)

---

## API Contract

### POST /api/video/generate

Generate a video from text prompt with optional images.

**Request Body:**
```typescript
{
  prompt: string;              // Video generation prompt (max 2000 chars)
  options?: {
    duration?: number;         // 5 or 10 seconds
    aspectRatio?: string;      // '16:9' | '9:16' | '1:1'
  };
  images?: ImageUpload[];      // Max 4 images
}
```

**ImageUpload Schema:**
```typescript
{
  base64: string;              // Base64 data (without data URI prefix)
  mimeType: 'image/jpeg' | 'image/png';
  fileName: string;
  fileSize: number;            // In bytes, max 10MB
  role?: 'reference' | 'first_frame' | 'end_frame';  // Default: 'reference'
}
```

**Response (Success):**
```json
{
  "jobId": "uuid-v4",
  "status": "queued",
  "message": "Video generation with 2 image(s) started"
}
```

**Response (Error - Validation):**
```json
{
  "error": "Only one image can be the first frame"
}
```
Status: 400 Bad Request

**Response (Error - Server):**
```json
{
  "error": "Video service not configured"
}
```
Status: 503 Service Unavailable

---

## Technical Implementation Details

### File Structure

```
src/
├── components/video/
│   └── ImageUploader.tsx          # Image upload, crop, role selection
├── lib/
│   ├── schemas/index.ts           # ImageRoleSchema, ImageUploadSchema
│   ├── storage/job-storage.ts     # StoredJob with generationType
│   └── video/kling-service.ts     # KlingService with dual endpoints
├── services/
│   └── production-service.ts      # ProductionInput with imageContext
└── app/api/video/
    ├── generate/route.ts          # Image validation and routing
    ├── status/[jobId]/route.ts    # Status polling with generationType
    └── stream/[jobId]/route.ts    # SSE with generationType
```

### Data Flow

```
User uploads images
  ↓
ImageUploader processes (crop, validate, convert to base64)
  ↓
Images stored in React state
  ↓
User clicks "Generate Video"
  ↓
POST /api/video/generate { prompt, images }
  ↓
API validates images (schema, role constraints)
  ↓
Determine generationType based on images presence
  ↓
Auto-prepend missing <<<image_N>>> references
  ↓
Call KlingService.generateOmniVideo() or generateVideo()
  ↓
Create job in storage with generationType
  ↓
Return jobId to client
  ↓
Client polls /api/video/status/[jobId]
  ↓
API checks generationType and calls correct Kling endpoint
  ↓
Return video URL when completed
```

### Prompt Transformation

The API automatically prepends missing image references:

**Input prompt (from Carmen):**
```
Sleek product shot with studio lighting. Camera dollies in slowly.
```

**With 2 images uploaded:**
```
<<<image_1>>> <<<image_2>>> Sleek product shot with studio lighting. Camera dollies in slowly.
```

**If references already present:**
```
<<<image_1>>> emerges from mist, rotating slowly. <<<image_2>>> (logo) appears in lower third.
```
No transformation needed - references already in prompt.

---

## Validation Rules

### Client-Side Validation

**ImageUploader Component:**
- File type: JPEG or PNG only
- File size: Max 10MB per image
- Dimensions: Min 300x300 pixels
- Image count: Max 4 images
- Role constraints:
  - Only one `first_frame`
  - Only one `end_frame`
  - `end_frame` requires `first_frame`

**Error Display:**
- File upload errors shown immediately
- Role constraint violations shown on button click
- Validation state persists until corrected

### Server-Side Validation

**API Route (`/api/video/generate`):**

1. **Schema Validation:**
   ```typescript
   for (const image of images) {
     const result = ImageUploadSchema.safeParse(image);
     if (!result.success) {
       return 400 error with specific message
     }
   }
   ```

2. **Role Constraint Validation:**
   ```typescript
   const firstFrameCount = images.filter(img => img.role === 'first_frame').length;
   const endFrameCount = images.filter(img => img.role === 'end_frame').length;

   if (firstFrameCount > 1) return 400 "Only one image can be the first frame"
   if (endFrameCount > 1) return 400 "Only one image can be the end frame"
   if (endFrameCount > 0 && firstFrameCount === 0)
     return 400 "End frame requires a first frame image"
   ```

3. **Image Count Validation:**
   ```typescript
   if (images.length > MAX_IMAGES)
     return 400 "Maximum 4 images allowed"
   ```

---

## Limitations and Constraints

### Image Limitations

- **Formats:** JPEG and PNG only
- **File Size:** 10MB maximum per image
- **Dimensions:** 300x300 pixels minimum
- **Count:** 4 images maximum per video
- **Processing:** Client-side canvas rendering may not support all edge cases

### AI Video Generation Limitations

- **Text in Images:** AI cannot reliably generate readable text or preserve exact logo details
- **Image Fidelity:** Reference images are used as inspiration, not exact replication
- **Complex Movements:** AI may not perfectly interpret all image reference instructions
- **Role Interpretation:** `first_frame` and `end_frame` guide AI but don't guarantee exact frame matching

### Recommended Workflow

1. **Use high-quality images** - Clear, well-lit, high-resolution
2. **Describe movement explicitly** - Don't rely on AI to infer transitions
3. **Plan for post-production** - Add text overlays, captions, CTAs in editing
4. **Test and iterate** - Generate multiple variations to find best results
5. **Combine with strong prompts** - Image references enhance, don't replace, good prompt writing

---

## Future Enhancements

**Potential improvements:**
- Support for additional image formats (WebP, AVIF)
- Bulk image upload with reordering
- Image editing tools (brightness, contrast, filters)
- Preset templates for common use cases (product reveal, brand story, testimonial)
- Video preview with image placeholders before generation
- Cost estimation based on image count and generation mode
- A/B testing with image variations

---

## Related Documentation

- **CLAUDE.md** - Main project documentation
- **prompts/carmen.md** - Carmen agent prompt with image reference guidelines
- **src/lib/schemas/index.ts** - Schema definitions
- **src/components/video/ImageUploader.tsx** - Component implementation
- **src/lib/video/kling-service.ts** - Kling API integration

---

## Changelog

### v1.0.0 - 2026-01-18
- Initial implementation of Image + Text to Video Generation
- ImageUploader component with drag-drop, cropping, and role selection
- Dual-endpoint routing (text2video vs. omni-video)
- Carmen image reference syntax (`<<<image_N>>>`)
- Comprehensive validation (client and server)
- Job storage with `generationType` field
