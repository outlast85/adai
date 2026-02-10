/**
 * Stage Machine
 *
 * Formal state machine for validated transitions in the wizard workflow.
 * Ported from v1 to ensure consistent, predictable stage transitions.
 *
 * The machine defines valid transitions between conversation stages,
 * preventing invalid state changes and providing debugging support.
 */

import type { ConversationStage } from '@/lib/schemas';

/**
 * Events that can trigger stage transitions in the conversation flow.
 * These represent meaningful actions in the conversation workflow.
 */
export type TransitionEvent =
  | 'BRIEF_DETECTED'       // Creative brief found in response
  | 'BRIEF_APPROVED'       // User approved the brief
  | 'BRIEF_REVISION'       // User requested brief changes
  | 'IMAGES_CONFIRMED'     // User confirmed images (with or without uploads)
  | 'IMAGES_SKIPPED'       // User skipped image upload
  | 'GENERATE_SCENARIOS'   // Start scenario generation
  | 'SCENARIOS_READY'      // Scenarios generated successfully
  | 'SCENARIO_SELECTED'    // User selected a scenario
  | 'CONFIRM_SCENARIO'     // User confirmed their selection
  | 'GENERATE_PRODUCTION'  // Start production prompt generation
  | 'PRODUCTION_READY'     // Production prompt generated
  | 'RESET';               // Reset to initial state

/**
 * Defines a valid state transition with source, target, and triggering event.
 */
interface Transition {
  from: ConversationStage;
  to: ConversationStage;
  event: TransitionEvent;
}

/**
 * All valid state transitions in the conversation flow.
 * Includes both forward progression and backward flows (revisions, resets).
 */
const transitions: Transition[] = [
  // Forward flow: discovery -> brief-review
  { from: 'discovery', to: 'brief-review', event: 'BRIEF_DETECTED' },

  // Brief review transitions - goes to image-upload
  { from: 'brief-review', to: 'image-upload', event: 'BRIEF_APPROVED' },
  { from: 'brief-review', to: 'discovery', event: 'BRIEF_REVISION' },

  // Image upload transitions
  { from: 'image-upload', to: 'scenario-generation', event: 'IMAGES_CONFIRMED' },
  { from: 'image-upload', to: 'scenario-generation', event: 'IMAGES_SKIPPED' },
  { from: 'image-upload', to: 'discovery', event: 'RESET' },

  // Scenario generation transitions
  { from: 'scenario-generation', to: 'scenario-selection', event: 'SCENARIOS_READY' },
  { from: 'image-upload', to: 'scenario-generation', event: 'GENERATE_SCENARIOS' },

  // Scenario selection transitions
  { from: 'scenario-selection', to: 'production-generation', event: 'CONFIRM_SCENARIO' },
  { from: 'scenario-selection', to: 'scenario-generation', event: 'GENERATE_SCENARIOS' }, // Request new scenarios

  // Production generation transitions
  { from: 'production-generation', to: 'complete', event: 'PRODUCTION_READY' },
  { from: 'scenario-selection', to: 'production-generation', event: 'GENERATE_PRODUCTION' },

  // Reset transitions (can reset from any stage)
  { from: 'discovery', to: 'discovery', event: 'RESET' },
  { from: 'brief-review', to: 'discovery', event: 'RESET' },
  { from: 'scenario-generation', to: 'discovery', event: 'RESET' },
  { from: 'scenario-selection', to: 'discovery', event: 'RESET' },
  { from: 'production-generation', to: 'discovery', event: 'RESET' },
  { from: 'complete', to: 'discovery', event: 'RESET' },
];

/**
 * Checks if a transition from the current stage is valid for the given event.
 * @param currentStage - The current conversation stage
 * @param event - The event to check
 * @returns true if the transition is valid, false otherwise
 */
export function canTransition(currentStage: ConversationStage, event: TransitionEvent): boolean {
  return transitions.some(t => t.from === currentStage && t.event === event);
}

/**
 * Performs a stage transition if valid.
 * If the transition is invalid, logs a warning and returns the current stage.
 * @param currentStage - The current conversation stage
 * @param event - The event triggering the transition
 * @returns The new stage if transition is valid, or current stage if invalid
 */
export function transition(currentStage: ConversationStage, event: TransitionEvent): ConversationStage {
  const validTransition = transitions.find(t => t.from === currentStage && t.event === event);

  if (validTransition) {
    return validTransition.to;
  }

  console.warn(
    `Invalid transition: Cannot apply event "${event}" from stage "${currentStage}". ` +
    `Valid events from this stage: ${getValidTransitions(currentStage).join(', ') || 'none'}`
  );

  return currentStage;
}

/**
 * Gets all valid transition events for the current stage.
 * @param currentStage - The current conversation stage
 * @returns Array of valid events that can be applied from this stage
 */
export function getValidTransitions(currentStage: ConversationStage): TransitionEvent[] {
  return transitions
    .filter(t => t.from === currentStage)
    .map(t => t.event);
}

/**
 * Gets the target stage for a transition event from the current stage.
 * Returns null if the transition is not valid.
 * @param currentStage - The current conversation stage
 * @param event - The event to check
 * @returns The target stage or null if transition is invalid
 */
export function getTargetStage(currentStage: ConversationStage, event: TransitionEvent): ConversationStage | null {
  const validTransition = transitions.find(t => t.from === currentStage && t.event === event);
  return validTransition ? validTransition.to : null;
}

/**
 * Initial stage for a new conversation.
 */
export const INITIAL_STAGE: ConversationStage = 'discovery';
