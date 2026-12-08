# PRD: Critical Bug Fixes for ADAI Web App

## Introduction

This PRD addresses 7 bugs identified during a code audit of the ADAI video advertising platform. These bugs range from critical resource leaks that can crash the application to race conditions that can corrupt data. Fixing these issues will improve application stability, prevent memory leaks, and ensure data integrity.

## Goals

- Eliminate resource leaks in VideoPlayer HLS component
- Prevent infinite loops in stream reading operations
- Fix race conditions in message sending and video generation
- Resolve file I/O race conditions in job storage
- Correct schema validation mismatches
- Add regression tests for critical fixes

## User Stories

### US-001: Fix VideoPlayer HLS cleanup on unmount
**Description:** As a user, I want the video player to cleanly handle video URL changes so that I don't experience crashes or memory leaks when navigating between videos.

**Acceptance Criteria:**
- [ ] Add `mounted` flag to track component lifecycle in `VideoPlayer.tsx`
- [ ] Check `mounted` flag before calling `setLoadError` in error handlers
- [ ] Check `mounted` flag after async HLS import completes
- [ ] Verify HLS instance is destroyed on URL change
- [ ] No "Can't perform state update on unmounted component" errors in console
- [ ] Typecheck passes (`npx tsc --noEmit`)

### US-002: Fix infinite loop risk in readStream
**Description:** As a user, I want chat streaming to timeout gracefully if the connection hangs, so that the app doesn't freeze indefinitely.

**Acceptance Criteria:**
- [ ] Add per-chunk timeout (30 seconds) in `conversation-orchestrator.ts` readStream function
- [ ] Use `Promise.race()` between `reader.read()` and timeout promise
- [ ] Throw descriptive error when chunk read times out
- [ ] Existing streaming behavior unchanged when connection is healthy
- [ ] Typecheck passes

### US-003: Fix sendMessage race condition
**Description:** As a user, I want my messages to be processed in order even if I accidentally double-click send, so that conversation state isn't corrupted.

**Acceptance Criteria:**
- [ ] Add `sendMessageLock` promise field to ConversationOrchestrator class
- [ ] Await any existing lock before processing new message
- [ ] Release lock in finally block after message processing completes
- [ ] Concurrent sendMessage calls are serialized, not dropped
- [ ] Messages appear in correct order in conversation
- [ ] Typecheck passes
- [ ] Add unit test for concurrent sendMessage calls

### US-004: Fix VideoGenerationController memory leak
**Description:** As a developer, I want the VideoGenerationController singleton to not accumulate event listeners over time, so that app performance doesn't degrade.

**Acceptance Criteria:**
- [ ] Remove unstable dependencies from useEffect in `useVideoGeneration.ts`
- [ ] Effect should only run once on mount (empty dependency array)
- [ ] Verify cleanup function properly removes all listeners
- [ ] No duplicate event subscriptions after multiple component remounts
- [ ] Typecheck passes

### US-005: Fix ConversationOrchestrator memory leak
**Description:** As a developer, I want the ConversationOrchestrator singleton to not accumulate event listeners over time, so that app performance doesn't degrade.

**Acceptance Criteria:**
- [ ] Audit useEffect dependencies in `useConversation.ts`
- [ ] Ensure effect only runs once on mount
- [ ] Verify cleanup function properly removes all listeners
- [ ] No duplicate event subscriptions after multiple component remounts
- [ ] Typecheck passes

### US-006: Fix SSE/Polling race condition
**Description:** As a user, I want video generation status updates to come from a single source, so that I don't receive duplicate or conflicting progress updates.

**Acceptance Criteria:**
- [ ] Clear EventSource reference immediately in onerror handler before checking isPolling
- [ ] Ensure EventSource is fully closed before starting polling fallback
- [ ] Only one status update mechanism active at a time
- [ ] Video generation progress displays correctly when SSE fails and falls back to polling
- [ ] Typecheck passes

### US-007: Fix job storage file I/O race condition
**Description:** As a developer, I want job storage operations to be atomic, so that concurrent API requests don't cause data loss.

**Acceptance Criteria:**
- [ ] Add in-memory lock mechanism to `job-storage.ts`
- [ ] Wrap `get`, `set`, `update`, `delete` methods with lock acquire/release
- [ ] Concurrent operations queue and execute sequentially
- [ ] No data loss when multiple requests hit job storage simultaneously
- [ ] Typecheck passes
- [ ] Add unit test for concurrent job updates

### US-008: Fix GeneratedVideoSchema thumbnailUrl validation
**Description:** As a developer, I want the schema to accept empty thumbnail URLs, so that Kling API responses pass validation.

**Acceptance Criteria:**
- [ ] Update `GeneratedVideoSchema` in `schemas/index.ts` to allow empty string for thumbnailUrl
- [ ] Use `.or(z.literal(''))` pattern for optional URL validation
- [ ] Existing valid URLs still pass validation
- [ ] Empty string passes validation
- [ ] Typecheck passes
- [ ] Add unit test for schema with empty thumbnailUrl

## Functional Requirements

- FR-1: VideoPlayer must track mounted state and prevent state updates after unmount
- FR-2: Stream reading must timeout after 30 seconds of no data per chunk
- FR-3: sendMessage must serialize concurrent calls using async lock pattern
- FR-4: EventEmitter subscriptions in hooks must only register once per component lifecycle
- FR-5: SSE and polling must be mutually exclusive - never run simultaneously
- FR-6: File-based job storage must use locking to prevent concurrent write corruption
- FR-7: GeneratedVideoSchema must accept both valid URLs and empty strings for thumbnailUrl

## Non-Goals

- No refactoring of singleton patterns to different architecture
- No migration from file-based storage to database
- No changes to the HLS.js library or its configuration
- No changes to Kling AI integration beyond schema fix
- No performance optimizations beyond fixing leaks

## Technical Considerations

### Files to Modify
1. `src/components/video/VideoPlayer.tsx` - HLS cleanup fix
2. `src/orchestration/conversation-orchestrator.ts` - readStream timeout, sendMessage lock
3. `src/hooks/useVideoGeneration.ts` - useEffect dependencies
4. `src/hooks/useConversation.ts` - useEffect dependencies
5. `src/services/video-generation-controller.ts` - SSE/polling race fix
6. `src/lib/storage/job-storage.ts` - file I/O locking
7. `src/lib/schemas/index.ts` - thumbnailUrl validation

### Testing Files to Create/Modify
1. `src/orchestration/__tests__/conversation-orchestrator.test.ts` - concurrent sendMessage test
2. `src/lib/storage/__tests__/job-storage.test.ts` - concurrent update test
3. `src/lib/schemas/__tests__/schemas.test.ts` - thumbnailUrl validation test

### Dependencies
- No new dependencies required
- All fixes use native JavaScript/TypeScript patterns

## Success Metrics

- Zero "unmounted component" warnings in console during video navigation
- Chat streaming recovers gracefully from network hangs (30s timeout)
- No message ordering issues with rapid user input
- Memory usage remains stable after extended use (no listener accumulation)
- Video generation status updates are consistent (no duplicates)
- No job data loss under concurrent API load
- All Kling API responses pass schema validation

## Open Questions

None - all decisions made based on code audit findings.
