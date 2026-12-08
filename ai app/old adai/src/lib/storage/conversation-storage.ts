import type { OrchestratorState } from '@/orchestration/conversation-orchestrator';
import type {
  Message,
  ConversationStage,
  DiscoveryData,
  CreativeBrief,
  Scenario,
  ProductionPromptResult,
} from '@/lib/types';

/**
 * Persisted conversation state structure
 */
export interface PersistedConversationState {
  messages: Message[];
  stage: ConversationStage;
  discoveryData: DiscoveryData;
  creativeBrief: CreativeBrief | null;
  scenarios: Scenario[];
  selectedScenario: Scenario | null;
  productionPrompt: ProductionPromptResult | null;
  scenarioGenerationFailed: boolean;
  persistedAt: string; // ISO timestamp
}

/**
 * localStorage key for conversation state
 */
export const STORAGE_KEY = 'adai-conversation-state';

/**
 * Save conversation state to localStorage
 */
export function saveConversationState(state: OrchestratorState): void {
  // Only run in browser environment
  if (typeof window === 'undefined') return;

  try {
    const persistedState: PersistedConversationState = {
      messages: state.messages,
      stage: state.stage,
      discoveryData: state.discoveryData,
      creativeBrief: state.creativeBrief,
      scenarios: state.scenarios,
      selectedScenario: state.selectedScenario,
      productionPrompt: state.productionPrompt,
      scenarioGenerationFailed: state.scenarioGenerationFailed,
      persistedAt: new Date().toISOString(),
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(persistedState));
  } catch (error) {
    // localStorage might be unavailable (private browsing, quota exceeded, etc.)
    console.warn('Failed to save conversation state:', error);
  }
}

/**
 * Load conversation state from localStorage
 * Returns null if unavailable or invalid
 */
export function loadConversationState(): PersistedConversationState | null {
  // Only run in browser environment
  if (typeof window === 'undefined') return null;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return null;
    }

    const parsed = JSON.parse(stored) as PersistedConversationState;
    return parsed;
  } catch (error) {
    // Invalid JSON or localStorage unavailable
    console.warn('Failed to load conversation state:', error);
    return null;
  }
}

/**
 * Clear conversation state from localStorage
 */
export function clearConversationState(): void {
  // Only run in browser environment
  if (typeof window === 'undefined') return;

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn('Failed to clear conversation state:', error);
  }
}
