# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Dobidy v2 is an AI-powered video advertising production system built as a multi-step wizard. Users progress through 7 steps: Discovery (chat with Abil agent) → Brief Review → Image Upload → Scenario Selection → Storyboard (Dani beats + image generation) → Production Prompt → Video Generation.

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

# Run tests matching a pattern
npx vitest run --reporter=verbose -t "should extract brief"

# Run tests in a specific directory
npx vitest run src/services/__tests__/

# E2E Testing (Playwright)
npm run test:e2e        # Run Playwright E2E tests
npm run test:e2e:ui     # Run E2E tests with interactive UI

# Model switching (for testing with different OpenAI models)
npm run models          # Show current model configuration
npm run model:4o-mini   # Switch to gpt-4o-mini (cheap testing)
npm run model:4o        # Switch to gpt-4o
npm run model:5.2       # Switch to gpt-5.2 (quality)
npm run model:o1        # Switch to o1-preview
npm run model:o1-mini   # Switch to o1-mini

# Mobile testing
npm run dev:ngrok       # Start dev server + ngrok tunnel
```

## Environment Variables

Required in `.env.local`:
```
OPENAI_API_KEY=          # OpenAI API key
KLING_ACCESS_KEY=        # Kling AI Access Key (JWT auth)
KLING_SECRET_KEY=        # Kling AI Secret Key (JWT auth)
KLING_API_ENDPOINT=      # Default: https://api.klingai.com/v1
```

Optional for Multi-Shot Mode (image generation):
```
FAL_KEY=                 # fal.ai API key (Flux models)
HIGGSFIELD_ACCESS_KEY=   # Higgsfield API access key
HIGGSFIELD_SECRET_KEY=   # Higgsfield API secret key
IMAGE_PROVIDER=          # Options: fal, higgsfield (auto-detects if not set)
```

Optional:
```
API_AUTH_KEY=             # API key for auth middleware (disabled if unset)
```

## Architecture

### Wizard Flow (7 Steps)
```
/step/1  Discovery     - Chat with Abil agent, extracts Creative Brief
/step/2  Brief Review  - Edit/approve 9-field brief form
/step/3  Image Upload  - Optional image upload with cropping, locks imageType on proceed
/step/4  Scenarios     - Bisli generates 3 scripts, user picks one
/step/5  Storyboard    - Dani generates 3-4 beats, image generation per beat
/step/6  Production    - Carmen creates video prompt from script
/step/7  Video         - Generate video via Kling AI with SSE progress
```

### Orchestration Layer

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
│  - generateScenarios()  - Model-aware dynamic timeouts      │
│  - generateBeats()      - AbortController tracking          │
│  - generateProduction() - cancelAll() for cleanup           │
│  - generateVideo()      - EventEmitter for debugging        │
└────────────────────────┬────────────────────────────────────┘
                         │ updates
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                     Zustand Store                            │
│                  (wizard-store.ts)                           │
└─────────────────────────────────────────────────────────────┘
```

### Hooks

- `useOrchestrator()` — Wraps WizardOrchestrator with Zustand integration. Returns `{ sendMessage, generateScenarios, generateBeats, generateProduction, generateVideo, cancelAll, isLocked }`
- `useVideoGeneration()` — SSE/polling with beforeunload guard and cancel-on-unmount. Returns `{ status, progress, result, error, isGenerating, generateVideo, cancelGeneration }`
- `useMultiShotGeneration()` — Multi-shot with partial failure recovery. Returns `{ stage, shots, progress, seed, generate, cancel, reset, retryFailed, hasPartialFailure, ffmpegCapability }`

### State Management (Zustand)

Single store (`src/store/wizard-store.ts`) with localStorage persistence:
- `canProceedToStep(n)` — per-step data requirements (brief → approval → scenario → beats → production)
- `canNavigateToStep(from, to)` — backward always OK, forward checks all intermediates
- `lockedImageType` — immutable image type (product/logo), locked at Step 3→4 transition
- URL guard in `src/app/step/layout.tsx` redirects unauthorized direct URL navigation
- Dev-mode invariant checks via store subscription (e.g. `briefApproved && !creativeBrief`)
- Persisted (capped at 200 chat messages): chatHistory, discoveryData, creativeBrief, scenarios, selectedScenario, beatsResponse, productionPrompt, uploadedImages, lockedImageType, audioConfig, multiShotConfig

### AI Agents (4 Agents)

Configured in `src/lib/config/ai-models.ts`, system prompts in `prompts/`:
- **Abil** (`prompts/abil.md`) — Discovery chat, extracts Creative Brief from conversation
- **Bisli** (`prompts/bisli.md`) — Generates 3 single-scene ad scenarios (10-second videos)
- **Dani** (`prompts/dani.md`) — Converts scenarios to visual beats/storyboard with image prompts
- **Carmen** (`prompts/carmen.md`, `prompts/carmen-multishot.md`) — Creates production prompts for video generation (single-shot and multi-shot variants)

**Prompt files:**
- `prompts/{agent}.md` — Main system prompts with `{{include:name}}` directives
- `prompts/lib/input-safety.md` — Shared input safety block included in all agent prompts
- `prompts/bislipromptsbase.md` — Bisli knowledge base: ad script structure, timing, hooks, platform tuning, quality checklist
- `prompts/danipromptsbase.md` — Dani knowledge base: visual beat creation reference
- `prompts/carmenpromptsbase.md` — Carmen knowledge base: production prompt writing reference

Include directives: `{{include:name}}` resolved from `prompts/lib/{name}.md` by the prompt loader.

### Services Layer

- `src/services/chat-service.ts` — Abil streaming chat
- `src/services/scenario-service.ts` — Bisli generation (uses `withRetry`)
- `src/services/beats-service.ts` — Dani beats generation (uses `withRetry`)
- `src/services/image-service.ts` — Image generation for beats (3 styles for Beat 1, auto-generate others)
- `src/services/fal-image-service.ts` — fal.ai Flux image generation (shared seeds for visual consistency)
- `src/services/production-service.ts` — Carmen streaming with image context
- `src/services/video-generation-controller.ts` — Video generation with SSE + polling fallback
- `src/services/multishot-video-controller.ts` — Multi-shot orchestration with partial failure recovery
- `src/services/image-providers/index.ts` — Provider factory: auto-selects fal.ai or Higgsfield based on env config

### Parsers & Extractors

- `src/lib/brief-parser.ts` — Server-only: parses Creative Brief using OpenAI structured outputs (GPT-3.5-turbo JSON mode), regex fallback
- `src/lib/brief-parser.client.ts` — Client-safe: parses Creative Brief using regex only (no OpenAI dependency)
- `src/lib/discovery-extractor.ts` — Extracts 7 discovery fields from chat messages via pattern matching (marketingGoal, brandName, product, industry, targetAudience, platform, tone). Supports incremental extraction from new messages.
- `src/lib/carmen-parser.ts` — Client-safe: parses Carmen's "PRODUCTION PROMPT:" and "NEGATIVE PROMPT:" output sections

### Stage Machine

`src/lib/stage-machine.ts` — Formal state machine for conversation stage transitions:
- Events: `BRIEF_DETECTED`, `BRIEF_APPROVED`, `SCENARIOS_READY`, etc.
- Functions: `canTransition(stage, event)`, `transition(stage, event)`, `getValidTransitions(stage)`
- Supports forward progression and backward flows (revisions, resets)

### Shared Infrastructure Utilities

**AI Response Handling:**
- `src/lib/services/retry.ts` — `withRetry<T>()`: Call OpenAI → extract JSON → validate → retry with feedback on failure (max 2 retries). Used by Bisli and Dani services.
- `src/lib/utils/json-extract.ts` — `extractJsonFromResponse()`: Extracts JSON from markdown code blocks, balanced brace matching, surrounding text removal.

**Concurrency & Performance:**
- `src/lib/utils/concurrency.ts` — `mapWithConcurrency()` (throws on first error) and `mapWithConcurrencySettled()` (partial failure tolerant). Semaphore-based, used for multi-shot parallel generation (limit 2).

**Configuration:**
- `src/lib/config/timeout-config.ts` — `getTimeouts(operation, model)`: Dynamic timeouts with per-operation base times and model multipliers (e.g. o1-preview: 3x, gpt-4o-mini: 1x).
- `src/lib/config/rate-limits.ts` — `getRateLimit(route)`: Centralized rate limit registry for all API routes.
- `src/lib/config/ai-models.ts` — `getAgentModel(agent)`: Model configuration per agent. Switchable via `npm run model:*` commands.

**Prompt System:**
- `src/lib/prompts/loader.ts` — `loadPrompt(name)`: Loads from `prompts/{name}.md` with `{{include:name}}` resolution. Caches in production, skips cache in dev for live editing.

**Validation:**
- `src/lib/utils/validation.ts` — `validateJobId(jobId)`: UUID v4 format validation for video job IDs. `isValidUUID(str)`: simple boolean check.

### Video Generation (Kling AI)

Two modes via `src/lib/video/kling-service.ts`:
- **Text-to-video** — `/v1/videos/text2video` endpoint
- **Image+text (Omni)** — `/v1/videos/omni-video` endpoint (up to 4 images)

Image roles: `reference`, `first_frame`, `end_frame`
Image syntax in prompts: `@image_1`, `@image_2`, etc. (Carmen outputs, Kling consumes)

### Video Composition

`src/lib/video/video-composer.ts` — `VideoComposer` class composes video with audio tracks:
- `compose(input)` — Generates TTS narration via `/api/audio/tts` + music track URL
- `generateAudioTracks(input)` — Returns raw audio buffers for client-side mixing
- Client-side audio playback synchronized with video using HTML5 audio elements

### Job Storage

`src/lib/storage/job-storage.ts` — File-based persistent video job storage:
- Stores jobs in `.data/video-jobs.json` to survive server restarts
- In-memory Promise queue prevents concurrent file I/O race conditions
- Automatic 24-hour TTL cleanup on read operations
- Singleton `jobStorage` with: `get(id)`, `set(job)`, `update(id, updates)`, `delete(id)`, `list()`, `create(jobData)`

### Video Pipeline

**Single-Shot Mode** (10-second continuous video):
```
CreativeBrief → Bisli → Dani (beats) → Carmen (1 prompt) → Kling AI (1×10s video)
                              ↓
                    Beat 1: 3 styles → user selects → other beats auto-generate
```

**Multi-Shot Mode** (stitched video with transitions):
```
CreativeBrief → Bisli → Dani (3-4 beats) → Image Gen → Carmen (3 prompts) → Kling (3×3s) → FFmpeg stitch
                                               ↓
                              fal.ai (Flux) / Higgsfield / Kling AI
```

Multi-shot controller supports partial failure: continues if 2+ videos succeed, `retryFailed()` re-runs only failed shots.

### FFmpeg WebAssembly (`src/lib/ffmpeg/`)

Client-side video stitching using `@ffmpeg/ffmpeg`:
- `stitchVideosWithAudio()` — Combines video + TTS + music
- `checkFFmpegCapability()` — Returns `'supported'` | `'degraded'` | `'unsupported'` (checks SharedArrayBuffer, WebAssembly, iOS, crossOriginIsolated, deviceMemory)
- `cleanupFFmpeg()` — Resets singleton, called on hook unmount
- Runs entirely in browser, no server-side processing

**Transition types:** fade, cut, dissolve, wipeleft, wiperight, slideup, slidedown

### API Routes

All routes use `withRateLimit()` middleware with centralized config from `getRateLimit()`. Request bodies validated with Zod via `validateRequest()`. Errors use standardized `apiError()` format from `src/lib/api/error-response.ts`.

- `/api/chat` — Abil streaming
- `/api/scenarios` — Bisli generation
- `/api/beats` — Dani beats generation
- `/api/beats/images` — Image generation (Kling/fal/Higgsfield)
- `/api/beats/providers` — List available image providers
- `/api/production` — Carmen streaming
- `/api/video/generate` — Start video job (strict rate limit: 10/hour)
- `/api/video/status/[jobId]` — Poll job status
- `/api/video/stream/[jobId]` — SSE real-time status updates
- `/api/audio/tts` — OpenAI TTS generation
- `/api/audio/music` — Music track listing by style
- `/api/multishot/images` — Multi-shot image generation
- `/api/multishot/generate` — Multi-shot video generation
- `/api/multishot/status/[jobId]` — Multi-shot job status polling
- `/api/multishot/stitch` — FFmpeg video stitching trigger
- `/api/multishot/providers` — List available multi-shot image providers
- `/api/multishot/prompts` — Multi-shot Carmen prompt generation

### Image Providers (`src/services/image-providers/`)

Factory pattern in `src/services/image-providers/index.ts`: `getDefaultProvider()` auto-selects based on env (prefers Higgsfield, falls back to fal.ai).

| Provider | Models | Reference Images | Use Case |
|----------|--------|------------------|----------|
| **Kling AI** | default | Yes | Step 5 storyboard (with product/logo) |
| **fal.ai** | flux-dev, flux-pro, flux-schnell | No | Fast, high-quality multi-shot |
| **Higgsfield** | kling-3.0, nano, banana-pro | No | Alternative models |

### Key Type Schemas

All types defined as Zod schemas in `src/lib/schemas/index.ts`, re-exported via `src/lib/types/index.ts`:
- `CreativeBriefSchema` — 9 required fields
- `ScenarioSchema` — Single-scene format (sceneDescription, spokenLine, onScreenText)
- `BeatSchema` / `BeatsResponseSchema` — Visual beat storyboard structure
- `ProductionPromptResultSchema` — prompt (max 1700 chars), negativePrompt (max 1000 chars)
- `ImageUploadSchema`, `AudioConfigSchema`, `VideoStatusSchema`, `MultiShotConfigSchema`

## Security

- **CSP headers** in `next.config.ts` — Restricts script/connect/frame sources, X-Frame-Options DENY
- **Prompt injection protection** (`src/lib/security/prompt-sanitizer.ts`) — `sanitizeForPrompt()` strips injection phrases + wraps in `<<<USER_INPUT>>>` delimiters. All agent prompts include `## Input Safety` section via `{{include:input-safety}}`.
- **Server-side image validation** (`src/lib/image-validation/`) — MIME type, dimensions (min 300x300), file size via sharp
- **Session management** (`src/lib/session/`) — `ISessionStore` interface with `MemorySessionStore` implementation. Cookie-based sessions for job ownership (IDOR protection). Factory `createSessionStore()` ready for Redis backend.
- **Rate limiting** (`src/lib/middleware/rate-limit.ts`) — `IRateLimiter` interface with `MemoryRateLimiter` implementation. Factory `createRateLimiter()` ready for Redis backend. All routes use centralized config.
- **API authentication** (`src/lib/middleware/auth.ts`) — `withAuth()` middleware checks `x-api-key` header against `API_AUTH_KEY` env var. Disabled when env var not set. `getUserId(req)` and `isAuthenticated(req)` helpers.
- **API error responses** (`src/lib/api/error-response.ts`) — Standardized `{ error: { code, message, retryable, details } }` format across all routes
- **Request validation** (`src/lib/api/validate-request.ts`) — Zod schema validation with structured error details
- **Job ID validation** (`src/lib/utils/validation.ts`) — UUID v4 format validation for all job ID parameters
- **Error boundaries** — 4 React components for graceful error handling (Root, Discovery, Video, Generic)

## Testing

Tests use Vitest with @testing-library/react. Test files are in `__tests__` directories colocated with source.

**Test Setup** (`src/test/setup.ts`) configures jsdom, @testing-library/jest-dom matchers, mock EventSource/fetch/crypto.

**Test Factories** (`src/test/factories.ts`) — Shared factory functions for creating test data:
- `createMessage()`, `createDiscoveryData()`, `createCreativeBrief()`, `createScenario()`, `createScenarios(count)`
- `createImageUpload()`, `createImageUploads(roles)`, `createImageContext()`
- `createProductionPromptResult()`, `createConversation(count)`
- `createBeat()`, `createBeats(count)`, `createBeatsResponse()`

**Test Mocks** (`src/test/mocks/openai.ts`) — Mock OpenAI module:
- `createMockCompletion(content)`, `createMockStreamingResponse(chunks)`, `createMockOpenAI()`
- `createValidScenariosJson()`, `createInvalidScenariosJson()` — for scenario validation testing
- Video mocks: `createMockVideoJob`, `createMockVideoStatusResponse`, `createMockVideoSSEStream`

**Known pre-existing type errors** (do not block tests): `cameraControl` in video route, `messageFlow` in orchestrator test, `Uint8Array` in ffmpeg service, `MultiSceneScenario` in production service.

## Content Requirements

- Video duration: **10 seconds** (fixed), **ONE continuous scene**
- Spoken lines: **25-30 words** (Bisli validates with retry)
- Production prompts: **max 1700 characters**, negative prompts: **max 1000 characters**
- Default aspect ratio: **9:16** (vertical)
- Image limits: max 4 images, max 10MB each, min 300x300px

## Image Type Auto-Detection

Auto-detected from marketing goal (Step 1), locked at Step 3→4 via `lockedImageType`:
- "Brand Awareness" → `logo` → `end_frame` (video end)
- "Promote a Product/Service" → `product` → `first_frame` (video start)

## Demo Pages

Theme demos at `/demos` (index page linking to variants):
- `/demo-a` — Dark Cinema Premium: gold accents, glass-morphism, cinematic feel
- `/demo-b` — Theme variant B
- `/demo-c` — Theme variant C

These are client-side only UI demos, not connected to backend logic.

## UI Theme: Studio Neon

Dark theme with glass-morphism. Centralized variants in `src/lib/ui/class-variants.ts`.
- **Backgrounds**: `#0f0f1a`, `#1a1a2e`, `#12121f` (sidebar)
- **Accent**: Pink gradient (`from-pink-500 to-fuchsia-500`)
- **Glass pattern**: `bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg`
- **CSS variables** in `src/app/globals.css` (e.g. `--neon-bg-primary`, `--neon-accent-pink`)
