# Dobidy - AI-Powered Video Advertising Production System

## What It Is

Dobidy is a web app that automates video ad creation using AI. Users go through a 7-step wizard that takes them from an initial chat conversation all the way to a finished 10-second video ad. The system uses 4 specialized AI agents, image generation, and video generation to produce professional video advertisements.

## Tech Stack

- **Framework:** Next.js 16 + React 19 + TypeScript
- **Styling:** Tailwind CSS 4 (dark "Studio Neon" theme with glass-morphism)
- **State:** Zustand 5 (persisted to localStorage)
- **Validation:** Zod 4
- **AI Models:** OpenAI GPT (switchable between gpt-4o, gpt-4o-mini, gpt-5.2, o1)
- **Video Generation:** Kling AI (text-to-video & image+text-to-video)
- **Image Generation:** fal.ai (Flux models) / Higgsfield / Kling AI (pluggable providers)
- **Client-Side Video Stitching:** FFmpeg WebAssembly
- **Audio:** OpenAI TTS + music track library
- **Testing:** Vitest + Playwright (E2E)

## The 7-Step Wizard Flow

```
Step 1: Discovery      -> Chat with "Abil" AI agent to understand the client's brand/product
                          Extracts a 9-field Creative Brief from the conversation
Step 2: Brief Review   -> User reviews and edits the auto-generated brief
Step 3: Image Upload   -> Optional product/logo image upload with cropping
Step 4: Scenarios      -> "Bisli" agent generates 3 ad script options, user picks one
Step 5: Storyboard     -> "Dani" agent creates 3-4 visual beats + AI image generation per beat
Step 6: Production     -> "Carmen" agent writes the final video generation prompt
Step 7: Video          -> Kling AI generates the 10-second video with real-time progress
```

## 4 AI Agents

Each agent has its own system prompt, knowledge base, and specialized role:

| Agent | Role | What It Does |
|-------|------|-------------|
| **Abil** | Discovery Chat | Conducts a conversational interview to extract marketing requirements into a 9-field Creative Brief |
| **Bisli** | Scenario Writer | Generates 3 single-scene ad scripts (10s videos) with 25-30 word spoken lines, validates with retry |
| **Dani** | Storyboard Creator | Converts selected script into 3-4 visual beats with image generation prompts |
| **Carmen** | Production Prompter | Writes the final video generation prompt (max 1700 chars) + negative prompt (max 1000 chars) |

All agents include prompt injection protection via shared input-safety directives.

## Two Video Modes

**Single-Shot Mode:** One continuous 10-second video
```
Brief -> Bisli (3 scripts) -> Dani (beats) -> Carmen (1 prompt) -> Kling AI (1x 10s video)
```

**Multi-Shot Mode:** Multiple segments stitched together with transitions
```
Brief -> Bisli -> Dani (3-4 beats) -> Image Gen -> Carmen (3 prompts) -> Kling (3x 3s) -> FFmpeg stitch
```
- Client-side FFmpeg WebAssembly stitching with transitions (fade, dissolve, wipe, slide)
- Supports partial failure recovery (continues if 2+ videos succeed, can retry failed shots)

## Project Structure

```
dobidy-web-v2/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── step/[1-7]/        # 7 wizard step pages
│   │   ├── api/               # 18 API routes
│   │   │   ├── chat/          # Abil streaming endpoint
│   │   │   ├── scenarios/     # Bisli generation
│   │   │   ├── beats/         # Dani generation + image gen
│   │   │   ├── production/    # Carmen streaming
│   │   │   ├── video/         # Video generate/status/stream
│   │   │   ├── multishot/     # Multi-shot orchestration
│   │   │   └── audio/         # TTS & music tracks
│   │   └── demos/             # UI theme demo pages
│   │
│   ├── components/            # React components
│   │   ├── discovery/         # Chat interface & progress
│   │   ├── beats/             # Beat cards & image selection
│   │   ├── scenarios/         # Scenario card display
│   │   ├── video/             # Video player & generation UI
│   │   ├── wizard/            # Navigation & progress bar
│   │   ├── audio/             # Audio config panel
│   │   └── ui/                # Reusable primitives (Button, Card, etc.)
│   │
│   ├── hooks/                 # Custom React hooks
│   │   ├── useOrchestrator    # Wizard orchestration
│   │   ├── useVideoGeneration # SSE/polling video status
│   │   └── useMultiShotGeneration # Multi-shot orchestration
│   │
│   ├── services/              # Business logic
│   │   ├── chat-service.ts    # Abil streaming
│   │   ├── scenario-service.ts # Bisli + retry
│   │   ├── beats-service.ts   # Dani + retry
│   │   ├── image-service.ts   # Beat image generation
│   │   ├── production-service.ts # Carmen streaming
│   │   ├── video-generation-controller.ts # Single-shot
│   │   ├── multishot-video-controller.ts  # Multi-shot
│   │   └── image-providers/   # Pluggable provider factory
│   │
│   ├── lib/                   # Core utilities
│   │   ├── wizard-orchestrator.ts # Main flow controller
│   │   ├── stage-machine.ts   # State machine for conversation flow
│   │   ├── brief-parser.ts    # Creative Brief extraction (OpenAI + regex)
│   │   ├── discovery-extractor.ts # Chat field extraction
│   │   ├── carmen-parser.ts   # Production prompt parsing
│   │   ├── config/            # AI models, timeouts, rate limits
│   │   ├── schemas/           # Zod validation schemas
│   │   ├── security/          # Prompt injection sanitizer
│   │   ├── middleware/        # Auth + rate limiting
│   │   ├── session/           # Cookie-based sessions
│   │   ├── storage/           # File-based job persistence
│   │   ├── video/             # Kling AI service + video composer
│   │   ├── audio/             # TTS + music services
│   │   ├── ffmpeg/            # Client-side video stitching
│   │   ├── prompts/           # Prompt file loader with {{include}} directives
│   │   └── api/               # Standardized error responses + validation
│   │
│   └── store/
│       └── wizard-store.ts    # Zustand global state (persisted to localStorage)
│
├── prompts/                   # AI agent system prompts
│   ├── abil.md                # Discovery agent prompt
│   ├── bisli.md               # Scenario agent prompt
│   ├── dani.md                # Storyboard agent prompt
│   ├── carmen.md              # Production agent (single-shot)
│   ├── carmen-multishot.md    # Production agent (multi-shot)
│   ├── *promptsbase.md        # Knowledge bases per agent
│   └── lib/input-safety.md   # Shared security directives
│
└── e2e/                       # Playwright E2E tests
```

## Key Architecture Decisions

- **Orchestration Layer:** `WizardOrchestrator` class manages all AI calls with request locking (prevents duplicate requests), AbortController tracking, and dynamic timeouts per model
- **State Machine:** Formal `stage-machine.ts` manages conversation stages with valid transitions
- **Retry with Feedback:** `withRetry<T>()` calls OpenAI, extracts JSON, validates with Zod, and retries with error feedback on failure (max 2 retries). Used by Bisli and Dani
- **Streaming:** Abil (chat) and Carmen (production) use Server-Sent Events for real-time responses
- **Image Provider Factory:** Auto-selects between fal.ai, Higgsfield, and Kling AI based on env config
- **Job Persistence:** File-based `.data/video-jobs.json` survives server restarts, with in-memory Promise queue preventing race conditions and 24-hour TTL cleanup
- **Navigation Guards:** `canProceedToStep()` and `canNavigateToStep()` enforce wizard data requirements + URL guard prevents direct URL jumping

## Security Features

- CSP headers restricting script/connect/frame sources
- Prompt injection sanitization (strips injection phrases, wraps user input in delimiters)
- Server-side image validation (MIME type, dimensions, file size)
- Cookie-based sessions for job ownership (IDOR protection)
- Rate limiting on all routes (10 video generations/hour, 100 general/15min)
- Optional API key authentication
- Standardized error responses across all endpoints
- UUID validation on all job IDs
- React error boundaries for graceful failure handling

## Content Rules

- Video: 10 seconds, one continuous scene
- Spoken lines: 25-30 words (validated with retry)
- Production prompts: max 1700 characters
- Negative prompts: max 1000 characters
- Default aspect ratio: 9:16 (vertical)
- Images: max 4, max 10MB each, min 300x300px

## Image Type Auto-Detection

Based on marketing goal from Step 1:
- "Brand Awareness" -> `logo` type -> placed at video end frame
- "Promote a Product/Service" -> `product` type -> placed at video first frame
- Locked at Step 3->4 transition (immutable after that)

## Stats

- ~158 TypeScript source files in active project
- 18 API routes
- 25+ React components
- 4 AI agents with dedicated prompts + knowledge bases
- ~15,000+ lines of code
