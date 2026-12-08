import { EventEmitter } from 'events';
import * as Sentry from '@sentry/nextjs';
import {
  type ConversationStage,
  type DiscoveryData,
  type CreativeBrief,
  type Scenario,
  type Message,
  type ProductionPromptResult,
  type ImageUpload,
} from '@/lib/schemas';
import { transition, canTransition, INITIAL_STAGE, type TransitionEvent } from './stage-machine';
import { parseBrief } from './brief-parser';
import { saveConversationState, clearConversationState, loadConversationState } from '@/lib/storage/conversation-storage';

// Streaming timeout in milliseconds (60 seconds)
const STREAM_TIMEOUT = 60000;

// Per-chunk read timeout in milliseconds (30 seconds)
const CHUNK_READ_TIMEOUT = 30000;

/**
 * Complete state of the conversation orchestrator
 */
export interface OrchestratorState {
  messages: Message[];
  stage: ConversationStage;
  discoveryData: DiscoveryData;
  creativeBrief: CreativeBrief | null;
  uploadedImages: ImageUpload[];
  scenarios: Scenario[];
  selectedScenario: Scenario | null;
  productionPrompt: ProductionPromptResult | null;
  isStreaming: boolean;
  error: string | null;
  scenarioGenerationFailed: boolean;
}

/**
 * Events emitted by the orchestrator
 */
export type OrchestratorEventType =
  | 'state_changed'
  | 'message_added'
  | 'stream_chunk'
  | 'error';

/**
 * Event payload types
 */
export interface OrchestratorEvents {
  state_changed: OrchestratorState;
  message_added: Message;
  stream_chunk: string;
  error: string;
}

/**
 * Initial state factory function
 */
function createInitialState(): OrchestratorState {
  return {
    messages: [],
    stage: INITIAL_STAGE,
    discoveryData: {},
    creativeBrief: null,
    uploadedImages: [],
    scenarios: [],
    selectedScenario: null,
    productionPrompt: null,
    isStreaming: false,
    error: null,
    scenarioGenerationFailed: false,
  };
}

/**
 * Helper function to read a single chunk with timeout
 */
async function readChunkWithTimeout(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  timeoutMs: number
): Promise<ReadableStreamReadResult<Uint8Array>> {
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Stream chunk read timed out after ${timeoutMs / 1000} seconds. The connection may have stalled.`));
    }, timeoutMs);
  });

  return Promise.race([reader.read(), timeoutPromise]);
}

/**
 * Helper function to read streaming response with proper error handling
 */
async function readStream(
  response: Response,
  onChunk: (content: string) => void,
  signal?: AbortSignal
): Promise<string> {
  if (!response.ok) {
    let errorMessage = `API error: ${response.status} ${response.statusText}`;
    try {
      const contentType = response.headers.get('content-type');
      if (contentType?.includes('application/json')) {
        const errorData = await response.json();
        errorMessage = errorData.error || errorMessage;
      } else {
        // Try to read as text for better error messages
        const text = await response.text();
        console.error('Non-JSON error response:', text.substring(0, 200));
        errorMessage = text.substring(0, 100) || errorMessage;
      }
    } catch (parseError) {
      console.error('Failed to parse error response:', parseError);
    }
    throw new Error(errorMessage);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Response body is not readable');
  }

  const decoder = new TextDecoder();
  let fullContent = '';
  let streamError: Error | null = null;

  try {
    while (true) {
      if (signal?.aborted) {
        throw new Error('Stream aborted');
      }

      const { done, value } = await readChunkWithTimeout(reader, CHUNK_READ_TIMEOUT);
      if (done) break;

      const chunk = decoder.decode(value);
      fullContent += chunk;
      onChunk(fullContent);
    }

    return fullContent;
  } catch (err) {
    streamError = err as Error;
    throw err;
  } finally {
    // Cancel the stream on errors before releasing lock to prevent resource leak
    if (streamError) {
      try {
        await reader.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
    reader.releaseLock();
  }
}

/**
 * ConversationOrchestrator - Central manager for conversation state and API calls.
 *
 * This class extends EventEmitter to notify listeners of state changes, new messages,
 * streaming chunks, and errors. It integrates the stage machine for valid transitions
 * and the brief parser for detecting Creative Briefs in responses.
 *
 * Events:
 * - 'state_changed': Emitted when any state property changes
 * - 'message_added': Emitted when a new message is added
 * - 'stream_chunk': Emitted during streaming with accumulated content
 * - 'error': Emitted when an error occurs
 */
export class ConversationOrchestrator extends EventEmitter {
  private state: OrchestratorState;
  private abortController: AbortController | null = null;
  private streamTimeoutId: NodeJS.Timeout | null = null;
  private sendMessageLock: Promise<void> = Promise.resolve();

  constructor() {
    super();
    this.state = createInitialState();

    // Restore persisted state from localStorage
    const persistedState = loadConversationState();
    if (persistedState) {
      this.state = {
        ...this.state,
        ...persistedState,
        // Never restore streaming or error state
        isStreaming: false,
        error: null,
      };
    }
  }

  /**
   * Get a read-only snapshot of the current state
   */
  getState(): Readonly<OrchestratorState> {
    return { ...this.state };
  }

  /**
   * Update state and emit state_changed event
   */
  private setState(updates: Partial<OrchestratorState>): void {
    this.state = { ...this.state, ...updates };
    this.emit('state_changed', this.getState());
    saveConversationState(this.getState());
  }

  /**
   * Add a message and emit both message_added and state_changed events
   */
  private addMessage(message: Message): void {
    this.state = {
      ...this.state,
      messages: [...this.state.messages, message],
    };
    this.emit('message_added', message);
    this.emit('state_changed', this.getState());
  }

  /**
   * Attempt a stage transition using the state machine
   */
  private tryTransition(event: TransitionEvent): boolean {
    const fromStage = this.state.stage;
    if (canTransition(fromStage, event)) {
      const newStage = transition(fromStage, event);
      this.setState({ stage: newStage });

      Sentry.addBreadcrumb({
        category: 'stage-transition',
        message: `${fromStage} -> ${newStage} (${event})`,
        level: 'info',
      });

      return true;
    }

    Sentry.addBreadcrumb({
      category: 'stage-transition',
      message: `${fromStage} -> ${fromStage} (${event})`,
      level: 'info',
    });

    return false;
  }

  /**
   * Set up abort controller and timeout for streaming operations
   */
  private setupStreamingAbort(): AbortController {
    this.cleanup();
    this.abortController = new AbortController();
    this.streamTimeoutId = setTimeout(() => {
      this.abortController?.abort();
    }, STREAM_TIMEOUT);
    return this.abortController;
  }

  /**
   * Clean up abort controller and timeout
   */
  private cleanup(): void {
    if (this.streamTimeoutId) {
      clearTimeout(this.streamTimeoutId);
      this.streamTimeoutId = null;
    }
    // Abort any in-flight requests before nulling the controller
    if (this.abortController) {
      this.abortController.abort();
    }
    this.abortController = null;
  }

  /**
   * Handle errors from API operations
   */
  private handleError(err: unknown, fallbackMessage: string): void {
    console.error('Orchestrator error:', err);
    const errorMessage =
      err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out. Please try again.'
        : err instanceof Error
        ? err.message
        : fallbackMessage;

    this.setState({ error: errorMessage, isStreaming: false });
    this.emit('error', errorMessage);
  }

  /**
   * Start a new conversation with an initial greeting from Abil.
   */
  async startConversation(): Promise<void> {
    if (this.state.isStreaming) {
      console.warn('Cannot start conversation while streaming');
      return;
    }

    this.setState({ isStreaming: true, error: null });
    const controller = this.setupStreamingAbort();

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Hello, I want to create a video ad.' }],
          discoveryData: {},
        }),
        signal: controller.signal,
      });

      const fullContent = await readStream(
        response,
        (content) => this.emit('stream_chunk', content),
        controller.signal
      );

      this.addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: fullContent,
        timestamp: new Date(),
      });
    } catch (err) {
      this.handleError(err, 'Failed to start conversation. Please refresh and try again.');
    } finally {
      this.cleanup();
      this.setState({ isStreaming: false });
    }
  }

  /**
   * Send a user message and get an AI response.
   * Automatically detects Creative Brief in responses and transitions to brief-review stage.
   * Uses a lock to serialize concurrent calls - messages are processed in order, not dropped.
   */
  async sendMessage(content: string): Promise<void> {
    // Wait for any previous sendMessage call to complete
    const previousLock = this.sendMessageLock;
    let releaseLock!: () => void;
    this.sendMessageLock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    try {
      // Wait for previous message to finish (catch rejections to prevent deadlock)
      await previousLock.catch(() => {});

      if (this.state.isStreaming) {
        console.warn('Cannot send message while streaming');
        return;
      }

      // Clear failure flag if user is modifying the brief
      const clearFailure = this.state.stage === 'brief-review' && this.state.scenarioGenerationFailed;
      this.setState({ isStreaming: true, error: null, ...(clearFailure && { scenarioGenerationFailed: false }) });
      const controller = this.setupStreamingAbort();

      // Add user message
      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: 'user',
        content,
        timestamp: new Date(),
      };
      this.addMessage(userMessage);

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: this.state.messages,
            discoveryData: this.state.discoveryData,
          }),
          signal: controller.signal,
        });

        const fullContent = await readStream(
          response,
          (content) => this.emit('stream_chunk', content),
          controller.signal
        );

        // Add assistant message
        this.addMessage({
          id: crypto.randomUUID(),
          role: 'assistant',
          content: fullContent,
          timestamp: new Date(),
        });

        // Check for Creative Brief and parse it
        if (fullContent.includes('CREATIVE BRIEF')) {
          const parseResult = await parseBrief(fullContent);
          if (parseResult.success && parseResult.brief) {
            // Update discovery data from the parsed brief
            this.setState({
              creativeBrief: parseResult.brief,
              discoveryData: {
                brandName: parseResult.brief.brandName,
                industry: parseResult.brief.industry,
                product: parseResult.brief.product,
                valueProposition: parseResult.brief.valueProposition,
                targetAudience: parseResult.brief.targetAudience,
                marketingGoal: parseResult.brief.marketingGoal,
                platform: parseResult.brief.platform,
                tone: parseResult.brief.tone,
                additionalNotes: parseResult.brief.additionalNotes,
              },
            });
            this.tryTransition('BRIEF_DETECTED');
          }
        }
      } catch (err) {
        this.handleError(err, 'Failed to send message. Please try again.');
      } finally {
        this.cleanup();
        this.setState({ isStreaming: false });
      }
    } finally {
      // Release lock so next queued message can proceed
      releaseLock();
    }
  }

  /**
   * Generate 3 ad scenarios using the Bisli agent.
   * Optionally accepts feedback and previous scenarios for revisions.
   */
  async generateScenarios(feedback?: string, previousScenarios?: Scenario[]): Promise<void> {
    const creativeBrief = this.state.creativeBrief;
    if (!creativeBrief) {
      this.handleError(new Error('No creative brief available'), 'Cannot generate scenarios without a creative brief');
      return;
    }

    if (this.state.isStreaming) {
      console.warn('Cannot generate scenarios while streaming');
      return;
    }

    // Transition to scenario-generation stage based on current stage
    if (!previousScenarios) {
      const currentStage = this.state.stage;
      if (currentStage === 'brief-review') {
        // From brief-review, go through image-upload to scenario-generation
        this.tryTransition('BRIEF_APPROVED'); // brief-review → image-upload
        this.tryTransition('IMAGES_SKIPPED'); // image-upload → scenario-generation
      } else if (currentStage === 'image-upload') {
        // From image-upload, transition to scenario-generation
        this.tryTransition('IMAGES_CONFIRMED');
      }
      // If already in scenario-generation (e.g., from confirmImages/skipImages), no transition needed
    } else {
      // Add feedback messages for revisions
      this.addMessage({
        id: crypto.randomUUID(),
        role: 'user',
        content: `I'd like different scenarios. ${feedback || ''}`,
        timestamp: new Date(),
      });

      this.addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Got it! I'm generating 3 new ad scripts based on your feedback${feedback ? `: "${feedback}"` : ''}`,
        timestamp: new Date(),
      });
    }

    this.setState({ isStreaming: true, error: null, selectedScenario: null, scenarioGenerationFailed: false });
    const controller = this.setupStreamingAbort();

    try {
      // Build image context if images were uploaded
      const imageContext = this.state.uploadedImages.length > 0
        ? {
            count: this.state.uploadedImages.length,
            roles: this.state.uploadedImages.map(img => img.role),
          }
        : undefined;

      const response = await fetch('/api/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creativeBrief,
          feedback,
          previousScenarios,
          imageContext,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `API error: ${response.status}`);
      }

      const data = await response.json();

      if (data.scenarios && Array.isArray(data.scenarios)) {
        this.setState({ scenarios: data.scenarios });
        this.tryTransition('SCENARIOS_READY');

        this.addMessage({
          id: crypto.randomUUID(),
          role: 'assistant',
          content: previousScenarios
            ? "Here are 3 new ad scripts based on your feedback. Take a look!"
            : "Great! I've generated 3 unique video ad scripts for you. Take a look at the options below and select the one that resonates most with your vision.",
          timestamp: new Date(),
        });
      } else if (data.error) {
        throw new Error(data.error);
      } else {
        throw new Error('Invalid response format');
      }
    } catch (err) {
      this.handleError(err, 'Failed to generate ad scripts. Please try again.');
      this.setState({ scenarioGenerationFailed: true });
      // Revert to brief-review if not a revision request
      if (!previousScenarios) {
        this.tryTransition('BRIEF_REVISION');
      }
    } finally {
      this.cleanup();
      this.setState({ isStreaming: false });
    }
  }

  /**
   * Select a scenario for production.
   */
  selectScenario(scenario: Scenario | null): void {
    this.setState({ selectedScenario: scenario });
  }

  /**
   * Set uploaded images from the image upload stage.
   */
  setUploadedImages(images: ImageUpload[]): void {
    this.setState({ uploadedImages: images });
  }

  /**
   * Confirm images and proceed to scenario generation.
   * Called when user clicks "Continue" in the image upload stage.
   */
  async confirmImages(): Promise<void> {
    this.tryTransition('IMAGES_CONFIRMED');
    // Automatically start scenario generation
    await this.generateScenarios();
  }

  /**
   * Skip image upload and proceed to scenario generation.
   * Called when user clicks "Skip" in the image upload stage.
   */
  async skipImages(): Promise<void> {
    this.setState({ uploadedImages: [] });
    this.tryTransition('IMAGES_SKIPPED');
    // Automatically start scenario generation
    await this.generateScenarios();
  }

  /**
   * Confirm the selected scenario and generate the production prompt using Carmen.
   */
  async confirmScenario(): Promise<void> {
    const { selectedScenario, creativeBrief } = this.state;

    if (!selectedScenario || !creativeBrief) {
      this.handleError(
        new Error('No scenario selected or brief available'),
        'Please select a scenario first'
      );
      return;
    }

    if (this.state.isStreaming) {
      console.warn('Cannot confirm scenario while streaming');
      return;
    }

    this.tryTransition('CONFIRM_SCENARIO');
    this.setState({ isStreaming: true, error: null });
    const controller = this.setupStreamingAbort();

    this.addMessage({
      id: crypto.randomUUID(),
      role: 'assistant',
      content: `Excellent choice! I'm now creating your production-ready AI video prompt based on the ad script "${selectedScenario.title}"...`,
      timestamp: new Date(),
    });

    try {
      // Build image context if images were uploaded
      const imageContext = this.state.uploadedImages.length > 0
        ? {
            count: this.state.uploadedImages.length,
            roles: this.state.uploadedImages.map(img => img.role),
          }
        : undefined;

      const response = await fetch('/api/production', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario: selectedScenario,
          creativeBrief,
          imageContext,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `API error: ${response.status}`);
      }

      // Parse JSON response containing ProductionPromptResult
      const result = await response.json() as ProductionPromptResult;

      this.setState({ productionPrompt: result });
      this.tryTransition('PRODUCTION_READY');

      this.addMessage({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: "Your production prompt is ready! You can copy it below and use it directly in your AI video generation tool.",
        timestamp: new Date(),
      });
    } catch (err) {
      this.handleError(err, 'Failed to generate production prompt. Please try again.');
      // Revert to scenario-selection on error
      this.setState({ stage: 'scenario-selection' });
    } finally {
      this.cleanup();
      this.setState({ isStreaming: false });
    }
  }

  /**
   * Reset all state to initial values.
   */
  reset(): void {
    this.cleanup();
    this.state = createInitialState();
    clearConversationState();
    this.emit('state_changed', this.getState());
  }

  /**
   * Update discovery data during the conversation
   */
  updateDiscovery(data: Partial<DiscoveryData>): void {
    this.setState({
      discoveryData: { ...this.state.discoveryData, ...data },
    });
  }

  /**
   * Clear the current error
   */
  clearError(): void {
    this.setState({ error: null });
  }

  /**
   * Clear the scenario generation failed flag
   */
  clearScenarioGenerationFailed(): void {
    this.setState({ scenarioGenerationFailed: false });
  }
}

// Singleton instance
let orchestratorInstance: ConversationOrchestrator | null = null;

/**
 * Get the singleton orchestrator instance.
 * Creates a new instance if one doesn't exist.
 */
export function getOrchestrator(): ConversationOrchestrator {
  if (!orchestratorInstance) {
    orchestratorInstance = new ConversationOrchestrator();
  }
  return orchestratorInstance;
}

/**
 * Reset the singleton instance (useful for testing)
 */
export function resetOrchestrator(): void {
  if (orchestratorInstance) {
    orchestratorInstance.reset();
  }
  orchestratorInstance = null;
}
