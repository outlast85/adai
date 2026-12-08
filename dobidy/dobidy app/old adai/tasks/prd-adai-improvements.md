# PRD: ADAI Application Improvements - Remaining Work

## Introduction

This PRD covers the remaining improvement work for the ADAI video advertising production system. Phases 1-3 (Test Coverage, Code Quality, Error Tracking) have been completed successfully. This document focuses on the remaining phases: Browser Automation, UX Improvements, and Documentation.

**Previous Achievements:**
- Test coverage: production-service.ts at 86%, video-generation-controller.ts at 99%
- All 350 tests passing
- ESLint runs clean (0 warnings, 0 errors)
- Sentry configured with sensitive data redaction
- Full workflow integration test implemented (14 tests)
- API timing metrics applied to all routes and Kling service

---

## Goals

- Create comprehensive E2E browser tests with Playwright
- Improve loading states with skeleton loaders
- Add error recovery UX (retry buttons)
- Display rate limit information to users
- Document testing strategy for future developers

---

## User Stories

### Phase 4: Browser Automation

#### US-001: Set up Playwright
**Description:** As a developer, I want Playwright configured so that I can write E2E browser tests.

**Acceptance Criteria:**
- [ ] Run `npm install -D @playwright/test`
- [ ] Run `npx playwright install chromium`
- [ ] Create `playwright.config.ts` with baseURL: http://localhost:3000
- [ ] Configure webServer to run `npm run dev` with USE_MOCK_VIDEOS=true
- [ ] Add scripts to package.json: test:e2e, test:e2e:ui, test:e2e:debug
- [ ] Create `e2e/` directory with helpers/ and fixtures/ subdirectories
- [ ] Add test-image.jpg to e2e/fixtures/
- [ ] `npm run test:e2e` runs without configuration errors
- [ ] Typecheck passes

---

#### US-002: E2E test - Initial page load
**Description:** As a developer, I want to verify the initial page loads correctly with all expected elements.

**Acceptance Criteria:**
- [ ] Create `e2e/initial-load.spec.ts`
- [ ] Test: Page loads at / without errors
- [ ] Test: Chat textarea is visible
- [ ] Test: Send button is visible
- [ ] Test: Sidebar shows "Discovery" stage
- [ ] Test: Abil greeting message appears within 10 seconds
- [ ] Screenshot saved to test-evidence/01-initial-load.png
- [ ] `npm run test:e2e e2e/initial-load.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

#### US-003: E2E test - Discovery flow
**Description:** As a developer, I want to verify users can complete the discovery conversation.

**Acceptance Criteria:**
- [ ] Create `e2e/discovery-flow.spec.ts`
- [ ] Test: User can type message and send
- [ ] Test: Abil responds with streaming text
- [ ] Test: Multiple back-and-forth messages work
- [ ] Test: Discovery stage indicator remains active
- [ ] Screenshot saved to test-evidence/02-discovery-flow.png
- [ ] `npm run test:e2e e2e/discovery-flow.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

#### US-004: E2E test - Creative brief review
**Description:** As a developer, I want to verify the Creative Brief is displayed for review.

**Acceptance Criteria:**
- [ ] Create `e2e/creative-brief.spec.ts`
- [ ] Test: After discovery completion, Creative Brief appears
- [ ] Test: Brief shows all required fields (brand, product, target, etc.)
- [ ] Test: User can approve or request changes
- [ ] Screenshot saved to test-evidence/03-creative-brief.png
- [ ] `npm run test:e2e e2e/creative-brief.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

#### US-005: E2E test - Scenario generation
**Description:** As a developer, I want to verify scenarios are generated and displayed.

**Acceptance Criteria:**
- [ ] Create `e2e/scenario-generation.spec.ts`
- [ ] Test: Loading state shown during generation
- [ ] Test: 3 scenario cards appear after generation
- [ ] Test: Each card shows title, concept, hook, word count
- [ ] Test: Word count badges show 80-120 word range
- [ ] Screenshot saved to test-evidence/04-scenario-generation.png
- [ ] `npm run test:e2e e2e/scenario-generation.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

#### US-006: E2E test - Scenario selection
**Description:** As a developer, I want to verify users can select a scenario.

**Acceptance Criteria:**
- [ ] Create `e2e/scenario-selection.spec.ts`
- [ ] Test: User can click to select a scenario
- [ ] Test: Selected scenario is visually highlighted
- [ ] Test: Selection triggers production stage transition
- [ ] Screenshot saved to test-evidence/05-scenario-selection.png
- [ ] `npm run test:e2e e2e/scenario-selection.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

#### US-007: E2E test - Production prompt
**Description:** As a developer, I want to verify the production prompt is generated and displayed.

**Acceptance Criteria:**
- [ ] Create `e2e/production-prompt.spec.ts`
- [ ] Test: Production prompt streams and displays
- [ ] Test: Prompt is within 1500 character limit
- [ ] Test: Generate Video button is visible
- [ ] Screenshot saved to test-evidence/06-production-prompt.png
- [ ] `npm run test:e2e e2e/production-prompt.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

#### US-008: E2E test - Image upload
**Description:** As a developer, I want to verify the image upload and cropping workflow.

**Acceptance Criteria:**
- [ ] Create `e2e/image-upload.spec.ts`
- [ ] Test: File input accepts image upload
- [ ] Test: Crop interface appears after upload
- [ ] Test: Aspect ratio buttons work (1:1, 16:9, 9:16)
- [ ] Test: Apply crop button saves cropped image
- [ ] Test: Role selection dropdown works (reference, first_frame, end_frame)
- [ ] Test: Image counter shows "1/4"
- [ ] Test: Can upload up to 4 images
- [ ] Screenshot saved to test-evidence/07-image-upload.png
- [ ] `npm run test:e2e e2e/image-upload.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

#### US-009: E2E test - Video generation
**Description:** As a developer, I want to verify video generation starts and completes.

**Acceptance Criteria:**
- [ ] Create `e2e/video-generation.spec.ts`
- [ ] Test: Click Generate Video starts generation
- [ ] Test: Progress indicator shows status updates
- [ ] Test: Completion shows video player
- [ ] Test: Video can be played (with mock video)
- [ ] Screenshot saved to test-evidence/08-video-generation.png
- [ ] `npm run test:e2e e2e/video-generation.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

#### US-010: E2E test - State persistence
**Description:** As a developer, I want to verify conversation state persists across page reloads.

**Acceptance Criteria:**
- [ ] Create `e2e/state-persistence.spec.ts`
- [ ] Test: Start conversation, reload page, conversation history preserved
- [ ] Test: Stage indicator shows correct stage after reload
- [ ] Test: Scenarios remain if already generated
- [ ] Screenshot saved to test-evidence/09-state-persistence.png
- [ ] `npm run test:e2e e2e/state-persistence.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

#### US-011: E2E test - Error boundaries
**Description:** As a developer, I want to verify error boundaries catch and display errors gracefully.

**Acceptance Criteria:**
- [ ] Create `e2e/error-boundaries.spec.ts`
- [ ] Test: Simulated error triggers error boundary
- [ ] Test: Error UI is displayed with message
- [ ] Test: "Try again" button resets and re-renders
- [ ] Screenshot saved to test-evidence/10-error-boundaries.png
- [ ] `npm run test:e2e e2e/error-boundaries.spec.ts` passes
- [ ] Verify in browser using dev-browser skill

---

### Phase 5: UX Improvements

#### US-012: Create skeleton loading components
**Description:** As a user, I want skeleton loaders instead of spinners so that loading feels faster.

**Acceptance Criteria:**
- [ ] Create `src/components/ui/Skeleton.tsx` with base Skeleton component
- [ ] Add SkeletonText component for text placeholder lines
- [ ] Use Tailwind animate-pulse and bg-gray-200
- [ ] Create `src/components/scenarios/ScenarioCardSkeleton.tsx`
- [ ] Add ScenarioGridSkeleton for 3-card loading state
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

#### US-013: Integrate skeleton into scenario loading
**Description:** As a user, I want to see skeleton cards while scenarios generate.

**Acceptance Criteria:**
- [ ] Modify `src/components/chat/StructuredPrompts.tsx`
- [ ] Import ScenarioGridSkeleton
- [ ] Show skeleton when isLoading && stage === 'scenario-generation'
- [ ] Replace spinner with skeleton
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

#### US-014: Add retry button for failed scenario generation
**Description:** As a user, I want a retry button when scenario generation fails so I can try again.

**Acceptance Criteria:**
- [ ] Modify `src/components/scenarios/ScenarioCardGrid.tsx`
- [ ] Add props: onRetry?: () => void, generationFailed?: boolean
- [ ] When generationFailed, show error state with red background
- [ ] Show "Try Again" button that calls onRetry
- [ ] Button styled with red-600 background, hover state
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

#### US-015: Add retry button for failed video generation
**Description:** As a user, I want a retry button when video generation fails.

**Acceptance Criteria:**
- [ ] Modify `src/components/video/GenerationProgress.tsx`
- [ ] Add prop: onRetry?: () => void
- [ ] When status === 'failed' && onRetry, show "Retry Generation" button
- [ ] Button styled consistently with scenario retry button
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

#### US-016: Create rate limit indicator component
**Description:** As a user, I want to see how many video generations I have remaining.

**Acceptance Criteria:**
- [ ] Create `src/components/video/RateLimitIndicator.tsx`
- [ ] Props: remaining, limit, resetTime (optional)
- [ ] Show "{remaining}/{limit} generations remaining"
- [ ] Yellow text when remaining <= 2
- [ ] Red text when remaining === 0
- [ ] Show reset time when exhausted
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

#### US-017: Parse rate limit headers in useVideoGeneration
**Description:** As a developer, I want rate limit info extracted from API responses.

**Acceptance Criteria:**
- [ ] Modify `src/hooks/useVideoGeneration.ts`
- [ ] After generate() fetch, parse X-RateLimit-Remaining header
- [ ] Parse X-RateLimit-Limit header
- [ ] Store in state: { remaining, limit }
- [ ] Export rateLimitInfo from hook
- [ ] Typecheck passes

---

### Phase 6: Documentation

#### US-018: Create testing strategy documentation
**Description:** As a developer, I want a testing strategy document so that testing practices are consistent.

**Acceptance Criteria:**
- [ ] Create `docs/testing-strategy.md`
- [ ] Document coverage goals by module
- [ ] Document test file naming conventions (__tests__/*.test.ts)
- [ ] Document mock patterns (hoisted mocks, createMockStreamingResponse)
- [ ] Document E2E test setup and conventions
- [ ] Document screenshot and evidence collection
- [ ] Typecheck passes

---

## Functional Requirements

### Browser Automation
- FR-1: Playwright must be configured with chromium browser
- FR-2: E2E tests must run against localhost:3000 with mock videos enabled
- FR-3: E2E tests must generate screenshots in test-evidence/ directory
- FR-4: All 10 E2E test specs must pass

### UX Improvements
- FR-5: Skeleton loaders must use animate-pulse animation
- FR-6: Retry buttons must be visible only when generation fails
- FR-7: Rate limit indicator must show remaining/limit format
- FR-8: Rate limit indicator must change color based on remaining count

### Documentation
- FR-9: Testing strategy must document all test patterns used in the codebase
- FR-10: CLAUDE.md must include E2E test commands once implemented

---

## Non-Goals

- No changes to the core agent logic (Abil, Bisli, Carmen)
- No changes to the Kling AI integration or video generation flow
- No database or persistence layer changes
- No authentication or authorization implementation
- No mobile-specific optimizations
- No accessibility (a11y) audit or fixes in this iteration
- No internationalization (i18n)

---

## Technical Considerations

### Playwright
- Use `webServer` config to auto-start dev server
- Set `USE_MOCK_VIDEOS=true` environment variable
- Save screenshots to `test-evidence/` directory
- Use `--ui` flag for interactive debugging

### Skeleton Components
- Reuse Tailwind's animate-pulse utility
- Match existing card dimensions for seamless transition
- Support dark mode if applicable

### Rate Limiting
- Parse standard rate limit headers (X-RateLimit-*)
- Consider localStorage for persistence (optional)

### Dependencies to Add
```json
{
  "devDependencies": {
    "@playwright/test": "^1.x"
  }
}
```

---

## Success Metrics

- All 10 Playwright E2E specs pass
- Skeleton loaders visible during scenario generation
- Retry buttons functional after failures
- Rate limit info displays correctly
- Testing strategy document complete and accurate

---

## Open Questions

1. Should Playwright E2E tests run in CI, or local-only initially?
2. Should rate limit info be persisted across sessions (localStorage)?
3. What is the acceptable E2E test timeout for CI environments?

---

## Implementation Order

| # | User Story | Phase | Priority | Status |
|---|------------|-------|----------|--------|
| 1 | US-001 | 4 | High | Pending |
| 2 | US-002 | 4 | High | Pending |
| 3 | US-003 | 4 | High | Pending |
| 4 | US-004 | 4 | High | Pending |
| 5 | US-005 | 4 | High | Pending |
| 6 | US-006 | 4 | High | Pending |
| 7 | US-007 | 4 | High | Pending |
| 8 | US-008 | 4 | Medium | Pending |
| 9 | US-009 | 4 | High | Pending |
| 10 | US-010 | 4 | Medium | Pending |
| 11 | US-011 | 4 | Medium | Pending |
| 12 | US-012 | 5 | Medium | Pending |
| 13 | US-013 | 5 | Medium | Pending |
| 14 | US-014 | 5 | Medium | Pending |
| 15 | US-015 | 5 | Medium | Pending |
| 16 | US-016 | 5 | Low | Pending |
| 17 | US-017 | 5 | Low | Pending |
| 18 | US-018 | 6 | Low | Pending |

**Total User Stories:** 18

---

## Verification Checklist

After implementation, verify:

```bash
# Phase 4: E2E Tests
npm run test:e2e
# All 10 specs pass
# Screenshots in test-evidence/

# Phase 5: UX
# Visual review: skeletons appear during scenario loading
# Test: retry buttons work after simulated failures
# Verify: rate limit displays correctly

# Phase 6: Documentation
# docs/testing-strategy.md exists and is complete
# CLAUDE.md includes E2E commands

# Final
npm run build
# 0 warnings, successful build
```
