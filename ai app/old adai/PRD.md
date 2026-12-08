# ADAI Remaining Improvements

Complete all remaining tasks from the improvement plan: API timing, Playwright E2E tests, UX improvements, and documentation.

---

## Phase 1: Apply API Timing (Already Created, Just Apply)

### Task 1: Apply withTiming to API routes
The `src/lib/monitoring/timing.ts` utility exists. Apply it to all API routes.

**Acceptance Criteria:**
- [x] Import `withTiming` in `src/app/api/chat/route.ts`
- [x] Wrap the POST handler logic with `withTiming('api.chat', async () => { ... })`
- [x] Import `withTiming` in `src/app/api/scenarios/route.ts`
- [x] Wrap the POST handler with `withTiming('api.scenarios', async () => { ... })`
- [x] Import `withTiming` in `src/app/api/production/route.ts`
- [x] Wrap the POST handler with `withTiming('api.production', async () => { ... })`
- [x] Import `withTiming` in `src/app/api/video/generate/route.ts`
- [x] Wrap the POST handler with `withTiming('api.video.generate', async () => { ... })`
- [x] Verify timing logs appear in console: `[Timing] api.chat: XXms`
- [x] `npm run lint` passes
- [x] `npx tsc --noEmit` passes

---

## Phase 2: Playwright Setup

### Task 2: Install and configure Playwright
Set up Playwright for E2E browser testing.

**Acceptance Criteria:**
- [x] Run `npm install -D @playwright/test`
- [x] Run `npx playwright install chromium`
- [x] Create `playwright.config.ts` with this config:
  ```typescript
  import { defineConfig, devices } from '@playwright/test';

  export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: 'html',
    use: {
      baseURL: 'http://localhost:3000',
      trace: 'on-first-retry',
      screenshot: 'only-on-failure',
    },
    projects: [
      { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    ],
    webServer: {
      command: 'npm run dev',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
    },
  });
  ```
- [x] Add scripts to `package.json`:
  - `"test:e2e": "playwright test"`
  - `"test:e2e:ui": "playwright test --ui"`
  - `"test:e2e:debug": "playwright test --debug"`
- [x] Create `e2e/` directory
- [x] Create `e2e/fixtures/` directory
- [x] Add a test image to `e2e/fixtures/test-image.jpg` (can be any small JPEG)
- [x] `npx tsc --noEmit` passes

---

## Phase 3: E2E Browser Tests (10 specs)

### Task 3: E2E test - Initial page load
**File:** `e2e/initial-load.spec.ts`

**Acceptance Criteria:**
- [x] Test: Page loads at `/` without errors
- [x] Test: Chat textarea with placeholder is visible
- [x] Test: Send button is visible
- [x] Test: Sidebar shows "Discovery" stage indicator
- [x] Take screenshot and save to `test-evidence/01-initial-load.png`
- [x] `npm run test:e2e e2e/initial-load.spec.ts` passes

### Task 4: E2E test - Discovery flow
**File:** `e2e/discovery-flow.spec.ts`

**Acceptance Criteria:**
- [x] Test: User can type a message in the textarea
- [x] Test: Clicking send button submits the message
- [x] Test: User message appears in chat
- [x] Test: Abil responds with streaming text (wait for response)
- [x] Test: Can send multiple messages back and forth
- [ ] Take screenshot and save to `test-evidence/02-discovery-flow.png`
- [ ] `npm run test:e2e e2e/discovery-flow.spec.ts` passes

### Task 5: E2E test - Creative brief review
**File:** `e2e/creative-brief.spec.ts`

**Acceptance Criteria:**
- [ ] Test: After sufficient discovery messages, Creative Brief section appears
- [ ] Test: Brief displays brand name field
- [ ] Test: Brief displays product/service field
- [ ] Test: Brief displays target audience field
- [ ] Test: User can approve the brief (look for approve button/action)
- [ ] Take screenshot and save to `test-evidence/03-creative-brief.png`
- [ ] `npm run test:e2e e2e/creative-brief.spec.ts` passes

### Task 6: E2E test - Scenario generation
**File:** `e2e/scenario-generation.spec.ts`

**Acceptance Criteria:**
- [ ] Test: After brief approval, loading state shows during scenario generation
- [ ] Test: 3 scenario cards appear after generation completes
- [ ] Test: Each card has a title
- [ ] Test: Each card shows concept/description text
- [ ] Test: Each card shows word count badge
- [ ] Take screenshot and save to `test-evidence/04-scenario-generation.png`
- [ ] `npm run test:e2e e2e/scenario-generation.spec.ts` passes

### Task 7: E2E test - Scenario selection
**File:** `e2e/scenario-selection.spec.ts`

**Acceptance Criteria:**
- [ ] Test: User can click on a scenario card to select it
- [ ] Test: Selected scenario shows visual highlight/selection state
- [ ] Test: Selection triggers transition to production stage
- [ ] Take screenshot and save to `test-evidence/05-scenario-selection.png`
- [ ] `npm run test:e2e e2e/scenario-selection.spec.ts` passes

### Task 8: E2E test - Production prompt
**File:** `e2e/production-prompt.spec.ts`

**Acceptance Criteria:**
- [ ] Test: After scenario selection, production prompt starts generating
- [ ] Test: Production prompt text appears (Carmen's output)
- [ ] Test: "Generate Video" button becomes visible
- [ ] Take screenshot and save to `test-evidence/06-production-prompt.png`
- [ ] `npm run test:e2e e2e/production-prompt.spec.ts` passes

### Task 9: E2E test - Image upload
**File:** `e2e/image-upload.spec.ts`

**Acceptance Criteria:**
- [ ] Test: File input accepts image upload from `e2e/fixtures/test-image.jpg`
- [ ] Test: After upload, crop interface appears
- [ ] Test: Aspect ratio buttons (Free, 1:1, 16:9, 9:16) are clickable
- [ ] Test: "Apply Crop" button saves the cropped image
- [ ] Test: Role dropdown allows selection (reference, first_frame, end_frame)
- [ ] Test: Image counter shows "1/4" after first upload
- [ ] Take screenshot and save to `test-evidence/07-image-upload.png`
- [ ] `npm run test:e2e e2e/image-upload.spec.ts` passes

### Task 10: E2E test - Video generation
**File:** `e2e/video-generation.spec.ts`

**Acceptance Criteria:**
- [ ] Test: Clicking "Generate Video" button starts generation
- [ ] Test: Progress indicator appears showing status
- [ ] Test: On completion, video player component appears
- [ ] Take screenshot and save to `test-evidence/08-video-generation.png`
- [ ] `npm run test:e2e e2e/video-generation.spec.ts` passes

### Task 11: E2E test - Error handling
**File:** `e2e/error-handling.spec.ts`

**Acceptance Criteria:**
- [ ] Test: Network error during chat shows error message
- [ ] Test: Error message is user-friendly (not raw error)
- [ ] Test: User can recover/retry after error
- [ ] Take screenshot and save to `test-evidence/09-error-handling.png`
- [ ] `npm run test:e2e e2e/error-handling.spec.ts` passes

### Task 12: E2E test - Responsive layout
**File:** `e2e/responsive.spec.ts`

**Acceptance Criteria:**
- [ ] Test: Page renders correctly at mobile viewport (375x667)
- [ ] Test: Page renders correctly at tablet viewport (768x1024)
- [ ] Test: Page renders correctly at desktop viewport (1920x1080)
- [ ] Test: Chat input remains usable at all sizes
- [ ] Take screenshots at each size to `test-evidence/10-responsive-*.png`
- [ ] `npm run test:e2e e2e/responsive.spec.ts` passes

---

## Phase 4: UX Improvements

### Task 13: Create Skeleton base components
**File:** `src/components/ui/Skeleton.tsx`

**Acceptance Criteria:**
- [ ] Create `Skeleton` component with `className` prop
- [ ] Use Tailwind: `animate-pulse rounded-md bg-gray-200`
- [ ] Create `SkeletonText` component with `lines` prop (default 3)
- [ ] SkeletonText renders multiple Skeleton bars, last one shorter (w-2/3)
- [ ] Export both components
- [ ] `npx tsc --noEmit` passes

### Task 14: Create ScenarioCardSkeleton
**File:** `src/components/scenarios/ScenarioCardSkeleton.tsx`

**Acceptance Criteria:**
- [ ] Import `Skeleton` and `SkeletonText` from `@/components/ui/Skeleton`
- [ ] Create `ScenarioCardSkeleton` matching ScenarioCard layout:
  - Skeleton for title (h-6 w-3/4)
  - SkeletonText for concept (2 lines)
  - Gray background area with SkeletonText for hook
  - Skeleton for word count badge (h-5 w-20)
- [ ] Create `ScenarioGridSkeleton` that renders 3 ScenarioCardSkeleton in a grid
- [ ] Export both components
- [ ] `npx tsc --noEmit` passes

### Task 15: Integrate skeleton into scenario loading
**File:** Modify `src/components/chat/StructuredPrompts.tsx` (or wherever scenarios are rendered)

**Acceptance Criteria:**
- [ ] Import `ScenarioGridSkeleton`
- [ ] When loading scenarios (isLoading && stage === 'scenario-generation'), show `ScenarioGridSkeleton`
- [ ] Replace any existing spinner with the skeleton
- [ ] `npx tsc --noEmit` passes
- [ ] `npm test -- --run` passes

### Task 16: Add retry button for failed scenario generation
**File:** Modify `src/components/scenarios/ScenarioCardGrid.tsx`

**Acceptance Criteria:**
- [ ] Add props: `onRetry?: () => void` and `generationFailed?: boolean`
- [ ] When `generationFailed` is true, render error state:
  - Red background (`bg-red-50 border-red-200`)
  - Error message text (`text-red-600`)
  - "Try Again" button if `onRetry` provided
  - Button styled: `bg-red-600 text-white hover:bg-red-700 rounded-lg px-4 py-2`
- [ ] `npx tsc --noEmit` passes

### Task 17: Add retry button for failed video generation
**File:** Modify `src/components/video/GenerationProgress.tsx`

**Acceptance Criteria:**
- [ ] Add prop: `onRetry?: () => void`
- [ ] When `status === 'failed'` and `onRetry` exists, show "Retry Generation" button
- [ ] Button styled consistently with scenario retry button
- [ ] `npx tsc --noEmit` passes

### Task 18: Create RateLimitIndicator component
**File:** `src/components/video/RateLimitIndicator.tsx`

**Acceptance Criteria:**
- [ ] Props: `remaining: number`, `limit: number`, `resetTime?: Date`
- [ ] Display: "{remaining}/{limit} generations remaining"
- [ ] Text color: normal when > 2, yellow (`text-amber-600`) when <= 2, red (`text-red-600`) when 0
- [ ] When exhausted and resetTime provided, show "(resets in X minutes)"
- [ ] `npx tsc --noEmit` passes

### Task 19: Parse rate limit headers in useVideoGeneration
**File:** Modify `src/hooks/useVideoGeneration.ts`

**Acceptance Criteria:**
- [ ] After `fetch('/api/video/generate')`, parse response headers:
  - `X-RateLimit-Remaining`
  - `X-RateLimit-Limit`
- [ ] Store in state: `rateLimitInfo: { remaining: number, limit: number } | null`
- [ ] Export `rateLimitInfo` from the hook
- [ ] `npx tsc --noEmit` passes
- [ ] `npm test -- --run` passes

---

## Phase 5: Documentation

### Task 20: Update CLAUDE.md with testing commands
**File:** Modify `CLAUDE.md` in project root

**Acceptance Criteria:**
- [ ] Add "## Testing" section if not exists
- [ ] Document: `npm test` - Run unit tests in watch mode
- [ ] Document: `npm test -- --run` - Run unit tests once
- [ ] Document: `npm run test:coverage` - Run with coverage report
- [ ] Document: `npm run test:e2e` - Run Playwright E2E tests
- [ ] Document: `npm run test:e2e:ui` - Run E2E with interactive UI
- [ ] Document: `npm run test:e2e:debug` - Debug E2E tests

### Task 21: Create testing strategy documentation
**File:** Create `docs/testing-strategy.md`

**Acceptance Criteria:**
- [ ] Create `docs/` directory if not exists
- [ ] Document coverage goals: services 70%+, orchestration 80%+, components 60%+
- [ ] Document test file naming: `__tests__/*.test.ts` adjacent to source
- [ ] Document mock patterns: hoisted mocks, `createMockStreamingResponse`
- [ ] Document E2E conventions: `e2e/*.spec.ts`, fixtures in `e2e/fixtures/`
- [ ] Document screenshot evidence collection in `test-evidence/`
- [ ] `npx tsc --noEmit` passes (no TS errors from any changes)

---

## Final Verification

After all tasks complete, verify:

```bash
# All unit tests pass
npm test -- --run

# Lint passes
npm run lint

# Type check passes
npx tsc --noEmit

# E2E tests pass
npm run test:e2e

# Build succeeds
npm run build
```

---

## Task Dependencies

```
Task 1 (timing) → independent
Task 2 (playwright setup) → required before Tasks 3-12
Tasks 3-12 (E2E tests) → depend on Task 2, can run in parallel
Task 13 (Skeleton base) → required before Tasks 14-15
Task 14 (ScenarioCardSkeleton) → depends on Task 13
Task 15 (integrate skeleton) → depends on Task 14
Tasks 16-17 (retry buttons) → independent
Task 18 (RateLimitIndicator) → independent
Task 19 (parse rate limit) → independent, could use Task 18
Tasks 20-21 (docs) → independent, do last
```
