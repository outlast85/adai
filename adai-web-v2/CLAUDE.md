# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ADAI v2 is an AI-powered video advertising production system built as a multi-step wizard. Users progress through 7 steps: Discovery (chat with Abil agent) → Brief Review → Image Upload → Scenario Selection → Storyboard (Dani beats + DALL-E images) → Production Prompt → Video Generation.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS 4, Zustand (state), Zod (validation), OpenAI GPT models, Kling AI (video generation), Vitest (testing)

## Development Commands

```bash
npm run dev          # Start dev server (http://localhost:3000)
npm run build        # Production build
npm run lint         # ESLint
npm run typecheck    # TypeScript check (tsc --noEmit)
npm run test         # Run tests in watch mode
npm run test:run     # Run tests once
npm run test:coverage  # Run tests with coverage

# Run a single test file
npx vitest run src/lib/__tests__/discovery-extractor.test.ts

# Run dev server with ngrok tunnel (for mobile testing)
npm run dev:ngrok    # Start dev server + ngrok tunnel

# E2E Testing (Playwright)
npm run test:e2e        # Run Playwright E2E tests
npm run test:e2e:ui     # Run E2E tests with interactive UI
npm run test:e2e:debug  # Run E2E tests in debug mode

# Model switching (for testing with different OpenAI models)
npm run models       # Show current model configuration
npm run model:4o     # Switch to gpt-4o
npm run model:4o-mini  # Switch to gpt-4o-mini (cheap testing)
npm run model:5.2    # Switch to gpt-5.2 (quality)
npm run model:o1     # Switch to o1-preview
npm run model:o1-mini  # Switch to o1-mini
```

## Environment Variables

Required in `.env.local`:
```
OPENAI_API_KEY=          # OpenAI API key
KLING_ACCESS_KEY=        # Kling AI Access Key (JWT auth)
KLING_SECRET_KEY=        # Kling AI Secret Key (JWT auth)
KLING_API_ENDPOINT=      # Default: https://api.klingai.com/v1
```

## Architecture

### Wizard Flow (7 Steps)
```
/step/1  Discovery     - Chat with Abil agent, extracts Creative Brief
/step/2  Brief Review  - Edit/approve 9-field brief form
/step/3  Image Upload  - Optional image upload with cropping
/step/4  Scenarios     - Bisli generates 3 scripts, user picks one
/step/5  Storyboard    - Dani generates 3-4 beats, Kling AI creates images per beat
/step/6  Production    - Carmen creates video prompt from script
/step/7  Video         - Generate video via Kling AI with SSE progress
```

### Orchestration Layer

The wizard uses a centralized `WizardOrchestrator` (`src/lib/wizard-orchestrator.ts`) that handles all workflow logic:

```
┌─────────────────────────────────────────────────────────────┐
│                 Page Components (UI only)                    │
│  step/1, step/4, step/5, step/6, step/7, ChatInterface      │
└────────────────────────┬────────────────────────────────────┘
                         │ calls methods via useOrchestrator
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                   WizardOrchestrator                         │
│  - sendMessage()        - Request locking (prevents dupes)  │
│  - generateScenarios()  - 60s overall timeout               │
│  - generateBeats()      - Dani storyboard generation        │
│  - generateProduction() - 30s per-chunk streaming timeout   │
│  - generateVideo()      - EventEmitter for debugging        │
└────────────────────────┬────────────────────────────────────┘
                         │ updates
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                     Zustand Store                            │
│                  (wizard-store.ts)                           │
└─────────────────────────────────────────────────────────────┘
```

**Key Orchestrator Features:**
- **Request locking** via promise chain - prevents duplicate API calls from double-clicks
- **Streaming with timeout** - 60s overall, 30s per-chunk for streaming responses
- Emits events: `chat:start`, `chat:chunk`, `chat:complete`, `scenarios:complete`, `beats:complete`, `production:chunk`, etc.

### Hooks

- `useOrchestrator()` - Wraps WizardOrchestrator with Zustand integration. Returns `{ sendMessage, generateScenarios, generateBeats, generateProduction, generateVideo, isLocked }`
- `useVideoGeneration()` - Wraps VideoGenerationController for SSE/polling. Returns `{ status, progress, result, error, isGenerating, generateVideo, cancelGeneration }`

### State Management (Zustand)

Single store (`src/store/wizard-store.ts`) with localStorage persistence:
- `canProceedToStep(n)` enforces navigation rules
- Persisted: chatHistory, discoveryData, creativeBrief, scenarios, selectedScenario, beatsResponse, productionPrompt, uploadedImages, audioConfig

### AI Agents (4 Agents)

Configured in `src/lib/config/ai-models.ts`, system prompts in `prompts/`:
- **Abil** (`prompts/abil.md`) - Discovery chat, extracts Creative Brief from conversation
- **Bisli** (`prompts/bisli.md`) - Generates 3 single-scene ad scenarios (10-second videos)
- **Dani** (`prompts/dani.md`) - Converts scenarios to visual beats/storyboard with image prompts
- **Carmen** (`prompts/carmen.md`) - Creates production prompts for video generation

### Services Layer

- `src/services/chat-service.ts` - Abil streaming chat
- `src/services/scenario-service.ts` - Bisli single-scene generation
- `src/services/beats-service.ts` - Dani beats/storyboard generation
- `src/services/image-service.ts` - Kling AI image generation for beats (3 styles for Beat 1, auto-generate others)
- `src/services/production-service.ts` - Carmen streaming with image context
- `src/services/video-generation-controller.ts` - Video generation with SSE + polling fallback

### Audio Services (`src/lib/audio/`)

- `tts-service.ts` - OpenAI TTS integration (voices: alloy, echo, fable, onyx, nova, shimmer)
- `music-service.ts` - Curated background music library (styles: upbeat, dramatic, calm, corporate, energetic, emotional)

### Video Generation (Kling AI)

Two modes via `src/lib/video/kling-service.ts`:
- **Text-to-video** - `/v1/videos/text2video` endpoint
- **Image+text (Omni)** - `/v1/videos/omni-video` endpoint (up to 4 images)

Image roles: `reference`, `first_frame`, `end_frame`
Image syntax in prompts: `@image_1`, `@image_2`, etc. (Carmen outputs, Kling consumes)

**SSE Streaming:** Real-time progress via Server-Sent Events with automatic fallback to polling

### Video Pipeline

Single-scene video generation (10 seconds):

```
CreativeBrief → Bisli (single-scene) → Dani (storyboard) → Carmen (prompt) → Kling AI
                      ↓                       ↓                   ↓
                  Scenario          Beats + Kling images    Production Prompt
                                          ↓                       ↓
                              Beat 1: 3 styles          Audio Composition
                              (Cinematic/Lifestyle/     ├── TTS (OpenAI) → narrationDataUrl
                               Commercial) → user       └── Music Library → musicUrl + volume
                              selects → other beats
                              auto-generate
```

**Video Composer** (`src/lib/video/video-composer.ts`):
- Generates TTS narration as data URLs for client-side sync
- Provides music track URLs with volume settings

### API Routes

Thin handlers delegating to services:
- `/api/chat` - Abil streaming
- `/api/scenarios` - Bisli generation
- `/api/beats` - Dani beats generation
- `/api/beats/images` - Kling AI image generation for beats
- `/api/production` - Carmen streaming
- `/api/video/generate` - Start video job
- `/api/video/status/[jobId]` - Poll job status
- `/api/video/stream/[jobId]` - SSE real-time status updates
- `/api/audio/tts` - OpenAI TTS generation (POST: text → audio/mpeg)
- `/api/audio/music` - Music track listing by style

### Key Type Schemas

All types defined as Zod schemas in `src/lib/schemas/index.ts`:
- `CreativeBriefSchema` - 9 required fields
- `ScenarioSchema` - Single-scene format (sceneDescription, spokenLine, onScreenText)
- `BeatSchema` - beatNumber, timestamp, visualDescription, imagePrompt, cameraAngle, mood, keyElements
- `BeatsResponseSchema` - scenarioId, beats array, styleNotes
- `ProductionPromptResultSchema` - prompt (max 1700 chars), negativePrompt (max 1000 chars)
- `AudioConfigSchema` - TTS voice/speed, music track/volume settings
- `ImageUploadSchema` - base64, mimeType, fileName, fileSize, role
- `VideoStatusSchema` - idle, queued, processing, uploading, completed, failed

## Testing

Tests use Vitest with @testing-library/react. Test files are in `__tests__` directories.

**Test Setup** (`src/test/setup.ts`) configures:
- jsdom environment
- @testing-library/jest-dom matchers
- Mock EventSource for SSE testing
- Mock fetch, crypto.randomUUID, window.confirm

### Running Specific Tests
```bash
# Run tests matching a pattern
npx vitest run --reporter=verbose -t "should extract brief"

# Run tests in a specific directory
npx vitest run src/services/__tests__/
```

## Security

- **Server-side image validation** (`src/lib/image-validation/`) - Validates MIME type, dimensions (min 300x300), file size via sharp
- **Session management** (`src/lib/session/`) - Cookie-based sessions for job ownership (IDOR protection)
- **Rate limiting** - Status endpoint limited to 100 requests/minute
- **Error boundaries** - 4 components for graceful error handling (Root, Discovery, Video, Generic)

## Content Requirements

### Single-Scene Video (10 seconds)
- Video duration: **10 seconds** (fixed)
- **ONE continuous scene** (no cuts, no transitions)
- Spoken lines: **25-30 words** (Bisli validates)
- Production prompts: **max 1700 characters**
- Negative prompts: **max 1000 characters**
- Default aspect ratio: **9:16** (vertical)
- Image limits: max 4 images, max 10MB each, min 300x300px
- TTS voices: alloy, echo, fable, onyx, nova, shimmer (speed: 0.25x-4.0x)
- Music styles: upbeat, dramatic, calm, corporate, energetic, emotional

## Beat Image Style System

Beat 1 generates 3 images with different visual styles defined in `src/services/image-service.ts`:
- **Cinematic** - Film-like quality with dramatic lighting and depth
- **Lifestyle** - Natural and authentic with warm, candid feel
- **Commercial** - Clean, polished, and professional

User selects preferred style from Beat 1. Remaining beats (2, 3, 4) auto-generate with the selected style for visual consistency. Only Beat 1 is selectable; other beats show single auto-generated image.

## Image Type Auto-Detection

Image types are auto-detected from marketing goal (Step 1):
- "Brand Awareness" → `logo` → `end_frame` (video end)
- "Promote a Product" / "Promote a Service" → `product` → `first_frame` (video start)

## UI Theme: Studio Neon

The app uses a dark "Studio Neon" theme with glass-morphism styling:

### Color Palette
- **Backgrounds**: `#0f0f1a` (primary), `#1a1a2e` (secondary), `#12121f` (sidebar)
- **Accent**: Pink gradient (`from-pink-500 to-fuchsia-500`)
- **Text**: `text-white` (primary), `text-gray-400` (secondary), `text-gray-500` (muted)
- **Borders**: `border-white/10` (subtle), `border-white/20` (emphasized)

### Glass-Morphism Pattern
Cards and containers use: `bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg`

### Centralized Variants
UI styling is centralized in `src/lib/ui/class-variants.ts`:
- `buttonVariants` - primary (pink gradient), secondary, danger, success, ghost
- `badgeVariants` - primary, success, warning, danger, info, neutral
- `cardVariants` - default, elevated, outlined, interactive
- `alertVariants` - success, warning, error, info
- `inputVariants` - default, error
- `focusRing` - Consistent pink focus ring with dark offset

### CSS Variables
Theme variables defined in `src/app/globals.css`:
```css
:root {
  --neon-bg-primary: #0f0f1a;
  --neon-bg-secondary: #1a1a2e;
  --neon-accent-pink: #ec4899;
  --neon-accent-fuchsia: #d946ef;
  --neon-glass-bg: rgba(255, 255, 255, 0.05);
  --neon-glass-border: rgba(255, 255, 255, 0.1);
}
```
