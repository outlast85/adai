# PRD: Resend Button for Failed Scenario Generation

## Introduction

Add a "Resend" button that appears when scenario generation fails after the user approves the Creative Brief. This allows users to retry generation without losing context or re-doing the discovery flow. The feature includes progress indicators during generation, state persistence across page refreshes, and clear options to restart if desired.

## Goals

- Allow users to retry scenario generation after any failure (API errors, validation errors, timeouts)
- Provide clear visual feedback during generation with progress indicator and estimated time
- Persist failure state across page refreshes so users can retry without re-doing discovery
- Give users explicit options to restart the discovery flow when desired
- Maintain unlimited retry attempts without artificial limits

## User Stories

### US-001: Add scenarioGenerationFailed state to orchestrator
**Description:** As a developer, I need to track when scenario generation fails so the UI can show appropriate retry options.

**Acceptance Criteria:**
- [ ] Add `scenarioGenerationFailed: boolean` to `OrchestratorState` interface
- [ ] Initialize as `false` in `createInitialState()`
- [ ] Set to `true` when `generateScenarios()` fails
- [ ] Clear flag when starting new generation attempt
- [ ] Clear flag when user sends a message in `brief-review` stage (user is modifying brief)
- [ ] Add `clearScenarioGenerationFailed()` method for manual clearing
- [ ] Typecheck passes

### US-002: Expose failure state in useConversation hook
**Description:** As a developer, I need access to the failure state in React components.

**Acceptance Criteria:**
- [ ] Add `scenarioGenerationFailed` to `UseConversationReturn` interface
- [ ] Add `clearScenarioGenerationFailed` callback to hook
- [ ] Both are included in the hook's return value
- [ ] Typecheck passes

### US-003: Display failure UI with resend button
**Description:** As a user, I want to see a clear message when generation fails and have an easy way to retry.

**Acceptance Criteria:**
- [ ] Amber warning box appears when `scenarioGenerationFailed` is true
- [ ] Warning message: "Ad script generation failed. Would you like to try again?"
- [ ] "Resend to Generate Scripts" button with retry icon
- [ ] "Make Changes" button remains visible
- [ ] "Start Over" button visible in failure state
- [ ] Original "Confirm & Generate" button is hidden when in failure state
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-004: Show progress indicator during generation
**Description:** As a user, I want to see generation progress so I know the system is working.

**Acceptance Criteria:**
- [ ] Progress indicator appears during initial generation (when user first confirms brief)
- [ ] Progress indicator appears during retry attempts
- [ ] Shows spinner animation
- [ ] Shows "Generating..." text with estimated time (e.g., "Generating... ~30 seconds")
- [ ] Both Resend and Make Changes buttons are disabled during generation
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-005: Clear failure state when user modifies brief
**Description:** As a user, when I choose to make changes to the brief, the failure state should reset so I see the normal confirm button after my changes.

**Acceptance Criteria:**
- [ ] Clicking "Make Changes" clears the failure state
- [ ] Sending any message in `brief-review` stage clears the failure state
- [ ] After clearing, normal "Confirm & Generate" flow is restored
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-006: Persist conversation state to localStorage
**Description:** As a user, I want my progress to be saved so I can retry after a page refresh without starting over.

**Acceptance Criteria:**
- [ ] Save orchestrator state to localStorage on state changes
- [ ] Restore state from localStorage on app initialization
- [ ] Include `scenarioGenerationFailed` flag in persisted state
- [ ] Include `creativeBrief`, `stage`, `messages`, and `discoveryData` in persisted state
- [ ] Handle localStorage unavailable gracefully (fall back to in-memory only)
- [ ] Typecheck passes

### US-007: Add Start Over button to failure UI
**Description:** As a user, I want to be able to start fresh even when I have a failed generation, in case I want to create a different ad.

**Acceptance Criteria:**
- [ ] "Start Over" button appears in failure UI alongside Resend and Make Changes
- [ ] Button styled as secondary/destructive action (not primary)
- [ ] Clicking clears all persisted state from localStorage
- [ ] Clicking resets orchestrator to initial state
- [ ] User sees fresh Abil greeting after clicking
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-008: Add Start Over link to sidebar
**Description:** As a user, I want to be able to restart the discovery flow at any point, not just when generation fails.

**Acceptance Criteria:**
- [ ] "Start Over" link visible in DiscoveryProgress sidebar
- [ ] Link positioned at bottom of sidebar, visually separated from progress
- [ ] Shows confirmation dialog before resetting (to prevent accidental clicks)
- [ ] Clicking confirmed clears localStorage and resets orchestrator
- [ ] Link is always visible regardless of current stage
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

## Functional Requirements

- FR-1: Add `scenarioGenerationFailed` boolean to orchestrator state, initialized as `false`
- FR-2: Set `scenarioGenerationFailed` to `true` when `generateScenarios()` catches any error
- FR-3: Clear `scenarioGenerationFailed` when starting a new generation attempt
- FR-4: Clear `scenarioGenerationFailed` when user sends message in `brief-review` stage
- FR-5: Display amber warning box with failure message when `scenarioGenerationFailed` is true
- FR-6: Show "Resend to Generate Scripts" button (with retry icon) in failure state
- FR-7: Hide "Confirm & Generate" button when in failure state
- FR-8: Show "Make Changes" button in both normal and failure states
- FR-9: Show "Start Over" button in failure state
- FR-10: Display progress indicator with spinner and estimated time during generation
- FR-11: Disable all action buttons during generation
- FR-12: Persist orchestrator state to localStorage on every state change
- FR-13: Restore orchestrator state from localStorage on app initialization
- FR-14: Add "Start Over" link to DiscoveryProgress sidebar (always visible)
- FR-15: Show confirmation dialog when "Start Over" is clicked from sidebar
- FR-16: Clear localStorage and reset orchestrator when "Start Over" is confirmed
- FR-17: Allow unlimited retry attempts (no artificial limit)

## Non-Goals

- No automatic retry (user must explicitly click Resend)
- No error categorization or different messages for different error types
- No retry count display or "attempt X of Y" messaging
- No offline support or queue for retries when connection is restored
- No analytics tracking of failure/retry rates (can be added later)

## Design Considerations

### Failure State UI
```
┌─────────────────────────────────────────────────────────┐
│ ⚠️  Ad script generation failed. Would you like to     │
│     try again?                                          │
│                                                         │
│  [🔄 Resend to Generate Scripts]  [✎ Make Changes]     │
│                                                         │
│  [↩ Start Over]                                         │
└─────────────────────────────────────────────────────────┘
```

### Progress Indicator UI
```
┌─────────────────────────────────────────────────────────┐
│  [Spinner] Generating... ~30 seconds                    │
│                                                         │
│  [Resend - disabled]  [Make Changes - disabled]         │
└─────────────────────────────────────────────────────────┘
```

### Sidebar Start Over
```
Progress Sidebar:
├── Discovery ✓
├── Brief Review (current)
├── ...
│
└── [↩ Start Over] (link at bottom)
```

### Color Scheme
- Amber/yellow for warning box (Tailwind: `bg-amber-50 border-amber-200`)
- Blue for primary Resend button (existing `bg-blue-600`)
- Gray for secondary Make Changes button (existing `bg-gray-100`)
- Red/muted for Start Over button (`text-red-600` or `text-gray-500`)

## Technical Considerations

### Files to Modify
1. `src/orchestration/conversation-orchestrator.ts` - Add failure state tracking
2. `src/hooks/useConversation.ts` - Expose failure state and clear method
3. `src/components/chat/StructuredPrompts.tsx` - Add failure UI and progress indicator
4. `src/components/chat/ChatContainer.tsx` - Pass new props to StructuredPrompts
5. `src/components/chat/DiscoveryProgress.tsx` - Add Start Over link

### New File (Optional)
- `src/lib/storage/conversation-storage.ts` - localStorage persistence utilities

### localStorage Schema
```typescript
interface PersistedConversationState {
  messages: Message[];
  stage: ConversationStage;
  discoveryData: DiscoveryData;
  creativeBrief: CreativeBrief | null;
  scenarios: Scenario[];
  selectedScenario: Scenario | null;
  productionPrompt: string | null;
  scenarioGenerationFailed: boolean;
  persistedAt: string; // ISO timestamp
}
```

### localStorage Key
- Key: `adai-conversation-state`
- Consider adding version field for future migrations

### State Restoration Logic
1. On app init, check localStorage for persisted state
2. If found and valid, restore to orchestrator
3. If stage is `brief-review` and `scenarioGenerationFailed` is true, show failure UI
4. If localStorage is unavailable or data is corrupted, start fresh

## Success Metrics

- Users can retry failed generation in 1 click
- Failure state clearly communicates what happened and available actions
- Progress indicator reduces user anxiety during generation (~30 second wait)
- Users can refresh page and continue where they left off
- Users can explicitly choose to start over at any point

## Open Questions

1. Should we add a TTL (time-to-live) for persisted state? (e.g., expire after 24 hours)
2. Should the estimated time in progress indicator be dynamic based on API response times?
3. Should we debounce localStorage writes to avoid excessive writes during streaming?
4. Should "Start Over" from sidebar require confirmation but "Start Over" from failure UI not require it (since user is already in a "stuck" state)?
