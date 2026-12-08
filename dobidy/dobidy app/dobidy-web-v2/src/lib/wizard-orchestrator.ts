/**
 * WizardOrchestrator
 *
 * Centralized controller for all wizard workflow logic including:
 * - Chat with Abil (streaming)
 * - Scenario generation with Bisli
 * - Production prompt generation with Carmen (streaming)
 * - Video generation delegation
 *
 * Features:
 * - Request locking (prevents duplicate API calls)
 * - 60s overall timeout + 30s per-chunk streaming timeout
 * - EventEmitter for debugging
 */

import { EventEmitter } from 'events';
import { parseBriefRegex } from '@/lib/brief-parser.client';
import { extractFromNewMessage } from '@/lib/discovery-extractor';
import { parseCarmenOutput } from '@/lib/carmen-parser';
import { getVideoController } from '@/services/video-generation-controller';
import { getTimeouts, type TimeoutOperation } from '@/lib/config/timeout-config';
import { generateId } from '@/lib/utils/generate-id';
import type {
  Message,
  CreativeBrief,
  Scenario,
  ImageUpload,
  VideoGenerationOptions,
  DiscoveryData,
  ProductionPromptResult,
  BeatsResponse,
} from '@/lib/types';

/** Configuration for the orchestrator */
interface OrchestratorConfig {
  /** Overall timeout in ms (overrides dynamic calculation) */
  overallTimeout?: number;
  /** Streaming chunk timeout in ms (overrides dynamic calculation) */
  chunkTimeout?: number;
  /** Base URL for API calls (default: empty for relative) */
  baseUrl?: string;
}

/** Events emitted by the orchestrator */
export interface OrchestratorEvents {
  'chat:start': void;
  'chat:chunk': { content: string };
  'chat:complete': { message: Message; brief?: CreativeBrief };
  'chat:error': { error: string };
  'scenarios:start': void;
  'scenarios:complete': { scenarios: Scenario[] };
  'scenarios:error': { error: string };
  'beats:start': void;
  'beats:complete': { beatsResponse: BeatsResponse };
  'beats:error': { error: string };
  'production:start': void;
  'production:chunk': { content: string };
  'production:complete': { result: ProductionPromptResult };
  'production:error': { error: string };
}

export class WizardOrchestrator extends EventEmitter {
  private config: Required<OrchestratorConfig>;
  private lock: Promise<void> = Promise.resolve();
  private _isLocked = false;
  private activeControllers: AbortController[] = [];

  constructor(config: OrchestratorConfig = {}) {
    super();
    const defaults = getTimeouts('chat');
    this.config = {
      overallTimeout: config.overallTimeout ?? defaults.overall,
      chunkTimeout: config.chunkTimeout ?? defaults.chunk,
      baseUrl: config.baseUrl ?? '',
    };
  }

  /**
   * Get timeouts for a specific operation, falling back to config overrides.
   */
  private getOperationTimeouts(operation: TimeoutOperation) {
    const dynamic = getTimeouts(operation);
    return {
      overall: this.config.overallTimeout || dynamic.overall,
      chunk: this.config.chunkTimeout || dynamic.chunk,
    };
  }

  /**
   * Execute a function with request locking.
   * Prevents duplicate concurrent API calls.
   */
  private async withLock<T>(fn: () => Promise<T>): Promise<T> {
    const previousLock = this.lock;
    let releaseLock: () => void;
    this.lock = new Promise((resolve) => {
      releaseLock = resolve;
    });

    await previousLock;
    this._isLocked = true;
    try {
      return await fn();
    } finally {
      this._isLocked = false;
      releaseLock!();
    }
  }

  /**
   * Create an AbortController with timeout
   */
  private createTimeoutController(timeoutMs: number): {
    controller: AbortController;
    cleanup: () => void;
  } {
    const controller = new AbortController();
    this.activeControllers.push(controller);
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    return {
      controller,
      cleanup: () => {
        clearTimeout(timeoutId);
        const idx = this.activeControllers.indexOf(controller);
        if (idx !== -1) this.activeControllers.splice(idx, 1);
      },
    };
  }

  /**
   * Cancel all active operations and reset the lock.
   */
  cancelAll(): void {
    for (const ctrl of this.activeControllers) {
      ctrl.abort();
    }
    this.activeControllers = [];
    this._isLocked = false;
    this.lock = Promise.resolve();
  }

  /**
   * Stream response with per-chunk timeout and cumulative overall timeout.
   * Per-chunk timeout prevents stalls between chunks.
   * Overall timeout prevents slow-drip responses from running indefinitely.
   */
  private async streamWithTimeout(
    response: Response,
    onChunk: (accumulated: string) => void,
    chunkTimeout = this.config.chunkTimeout
  ): Promise<string> {
    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let accumulated = '';
    const streamStartTime = Date.now();
    const overallTimeout = this.config.overallTimeout;

    try {
      while (true) {
        // Check cumulative overall timeout
        const elapsed = Date.now() - streamStartTime;
        if (elapsed >= overallTimeout) {
          throw new Error('Stream timeout - overall time limit exceeded');
        }

        // Per-chunk timeout (capped to remaining overall time)
        const remainingTime = overallTimeout - elapsed;
        const effectiveChunkTimeout = Math.min(chunkTimeout, remainingTime);

        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('Stream timeout - no data received')), effectiveChunkTimeout);
        });

        // Race between next chunk and timeout
        const { done, value } = await Promise.race([
          reader.read(),
          timeoutPromise,
        ]);

        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        onChunk(accumulated);
      }
    } finally {
      reader.releaseLock();
    }

    return accumulated;
  }

  /**
   * Send a chat message to Abil and stream the response.
   *
   * @param content - User message content
   * @param chatHistory - Current chat history
   * @param discoveryData - Current discovery data
   * @param callbacks - Callbacks for state updates
   * @returns Result containing assistant message and optional brief
   */
  async sendMessage(
    content: string,
    chatHistory: Message[],
    discoveryData: DiscoveryData,
    callbacks: {
      onStreamingStart: () => void;
      onStreamingContent: (content: string) => void;
      onStreamingEnd: () => void;
      onUserMessage: (message: Message) => void;
      onAssistantMessage: (message: Message) => void;
      onDiscoveryUpdate: (data: Partial<DiscoveryData>) => void;
      onBriefDetected: (brief: CreativeBrief) => void;
      onError: (error: string) => void;
    }
  ): Promise<{ message: Message; brief?: CreativeBrief }> {
    return this.withLock(async () => {
      this.emit('chat:start');

      // Create user message
      const userMessage: Message = {
        id: generateId(),
        role: 'user',
        content: content.trim(),
        timestamp: new Date(),
      };
      callbacks.onUserMessage(userMessage);

      // Extract discovery data from user message
      const newDiscoveryData = extractFromNewMessage(
        userMessage,
        chatHistory,
        discoveryData
      );
      callbacks.onDiscoveryUpdate(newDiscoveryData);

      // Start streaming
      callbacks.onStreamingStart();

      const timeouts = this.getOperationTimeouts('chat');
      const { controller, cleanup } = this.createTimeoutController(
        timeouts.overall
      );

      try {
        const response = await fetch(`${this.config.baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [...chatHistory, userMessage],
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Failed to get response: ${response.status}`);
        }

        const accumulated = await this.streamWithTimeout(response, (content) => {
          callbacks.onStreamingContent(content);
          this.emit('chat:chunk', { content });
        }, timeouts.chunk);

        // Create assistant message
        const assistantMessage: Message = {
          id: generateId(),
          role: 'assistant',
          content: accumulated,
          timestamp: new Date(),
        };
        callbacks.onAssistantMessage(assistantMessage);
        callbacks.onStreamingEnd();

        // Check for Creative Brief
        let brief: CreativeBrief | undefined;
        if (accumulated.includes('CREATIVE BRIEF')) {
          const parsedBrief = parseBriefRegex(accumulated);
          if (parsedBrief) {
            brief = parsedBrief;
            callbacks.onBriefDetected(brief);
          }
        }

        this.emit('chat:complete', { message: assistantMessage, brief });
        return { message: assistantMessage, brief };
      } catch (error) {
        const message =
          error instanceof Error
            ? error.name === 'AbortError'
              ? 'Request timed out'
              : error.message
            : 'Something went wrong';
        callbacks.onError(message);
        this.emit('chat:error', { error: message });
        throw error;
      } finally {
        cleanup();
        callbacks.onStreamingEnd();
      }
    });
  }

  /**
   * Generate scenarios with Bisli.
   *
   * @param creativeBrief - The approved creative brief
   * @param uploadedImages - Optional uploaded images for context
   * @param callbacks - Callbacks for state updates
   * @returns Array of 3 scenarios
   */
  async generateScenarios(
    creativeBrief: CreativeBrief,
    uploadedImages: ImageUpload[] = [],
    callbacks: {
      onStart: () => void;
      onComplete: (scenarios: Scenario[]) => void;
      onError: (error: string) => void;
    }
  ): Promise<Scenario[]> {
    return this.withLock(async () => {
      this.emit('scenarios:start');
      callbacks.onStart();

      const timeouts = this.getOperationTimeouts('scenarios');
      const { controller, cleanup } = this.createTimeoutController(
        timeouts.overall
      );

      try {
        const response = await fetch(`${this.config.baseUrl}/api/scenarios`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creativeBrief,
            imageContext:
              uploadedImages.length > 0
                ? {
                    count: uploadedImages.length,
                    roles: uploadedImages.map((img) => img.role),
                    images: uploadedImages.map((img) => ({
                      role: img.role,
                      imageType: img.imageType || 'product',
                      description: img.description,
                    })),
                  }
                : undefined,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(
            (typeof data.error === 'object' ? data.error.message : data.error) || `Failed to generate scenarios: ${response.status}`
          );
        }

        const data = await response.json();
        const scenarios = data.scenarios as Scenario[];

        callbacks.onComplete(scenarios);
        this.emit('scenarios:complete', { scenarios });
        return scenarios;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.name === 'AbortError'
              ? 'Request timed out'
              : error.message
            : 'Failed to generate scenarios';
        callbacks.onError(message);
        this.emit('scenarios:error', { error: message });
        throw error;
      } finally {
        cleanup();
      }
    });
  }

  /**
   * Generate beats with Dani.
   *
   * @param scenario - The selected scenario
   * @param uploadedImages - Optional uploaded images for context
   * @param callbacks - Callbacks for state updates
   * @returns BeatsResponse with beats for the scenario
   */
  async generateBeats(
    scenario: Scenario,
    uploadedImages: ImageUpload[] = [],
    callbacks: {
      onStart: () => void;
      onComplete: (beatsResponse: BeatsResponse) => void;
      onError: (error: string) => void;
    }
  ): Promise<BeatsResponse> {
    return this.withLock(async () => {
      this.emit('beats:start');
      callbacks.onStart();

      const timeouts = this.getOperationTimeouts('beats');
      const { controller, cleanup } = this.createTimeoutController(
        timeouts.overall
      );

      try {
        const response = await fetch(`${this.config.baseUrl}/api/beats`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenario,
            imageContext:
              uploadedImages.length > 0
                ? {
                    count: uploadedImages.length,
                    roles: uploadedImages.map((img) => img.role),
                    images: uploadedImages.map((img) => ({
                      role: img.role,
                      imageType: img.imageType || 'product',
                      description: img.description,
                    })),
                  }
                : undefined,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(
            (typeof data.error === 'object' ? data.error.message : data.error) || `Failed to generate beats: ${response.status}`
          );
        }

        const beatsResponse = (await response.json()) as BeatsResponse;

        callbacks.onComplete(beatsResponse);
        this.emit('beats:complete', { beatsResponse });
        return beatsResponse;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.name === 'AbortError'
              ? 'Request timed out'
              : error.message
            : 'Failed to generate beats';
        callbacks.onError(message);
        this.emit('beats:error', { error: message });
        throw error;
      } finally {
        cleanup();
      }
    });
  }

  /**
   * Generate production prompt with Carmen (streaming).
   *
   * @param scenario - The selected scenario
   * @param creativeBrief - The approved creative brief
   * @param uploadedImages - Optional uploaded images for context
   * @param callbacks - Callbacks for state updates
   * @returns Production prompt result
   */
  async generateProduction(
    scenario: Scenario,
    creativeBrief: CreativeBrief,
    uploadedImages: ImageUpload[] = [],
    callbacks: {
      onStart: () => void;
      onChunk: (content: string) => void;
      onComplete: (result: ProductionPromptResult) => void;
      onError: (error: string) => void;
    }
  ): Promise<ProductionPromptResult> {
    return this.withLock(async () => {
      this.emit('production:start');
      callbacks.onStart();

      const timeouts = this.getOperationTimeouts('production');
      const { controller, cleanup } = this.createTimeoutController(
        timeouts.overall
      );

      try {
        const response = await fetch(`${this.config.baseUrl}/api/production`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenario,
            creativeBrief,
            imageContext:
              uploadedImages.length > 0
                ? {
                    count: uploadedImages.length,
                    roles: uploadedImages.map((img) => img.role),
                    images: uploadedImages.map((img) => ({
                      role: img.role,
                      imageType: img.imageType || 'product',
                      description: img.description,
                    })),
                  }
                : undefined,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(
            (typeof data.error === 'object' ? data.error.message : data.error) || `Failed to generate production prompt: ${response.status}`
          );
        }

        const accumulated = await this.streamWithTimeout(response, (content) => {
          callbacks.onChunk(content);
          this.emit('production:chunk', { content });
        }, timeouts.chunk);

        // Parse the final output
        const result = parseCarmenOutput(accumulated);

        callbacks.onComplete(result);
        this.emit('production:complete', { result });
        return result;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.name === 'AbortError'
              ? 'Request timed out'
              : error.message
            : 'Failed to generate production prompt';
        callbacks.onError(message);
        this.emit('production:error', { error: message });
        throw error;
      } finally {
        cleanup();
      }
    });
  }

  /**
   * Generate video using the VideoGenerationController.
   * Delegates to the existing controller for SSE/polling handling.
   *
   * @param prompt - The production prompt
   * @param options - Video generation options
   * @returns The job ID
   */
  async generateVideo(
    prompt: string,
    options?: VideoGenerationOptions
  ): Promise<string> {
    // Note: Video generation uses its own lock via VideoGenerationController
    // We don't use withLock here to avoid blocking chat/scenario operations
    const controller = getVideoController();
    return controller.generate(prompt, options);
  }

  /**
   * Check if any operation is currently locked.
   */
  get isLocked(): boolean {
    return this._isLocked;
  }
}

// HMR-safe singleton using globalThis to survive Hot Module Replacement
const ORCHESTRATOR_KEY = '__dobidy_orchestrator__';
declare global {
  // eslint-disable-next-line no-var
  var __dobidy_orchestrator__: WizardOrchestrator | undefined;
}

/**
 * Get the singleton orchestrator instance
 */
export function getOrchestrator(): WizardOrchestrator {
  if (!globalThis[ORCHESTRATOR_KEY]) {
    globalThis[ORCHESTRATOR_KEY] = new WizardOrchestrator();
  }
  return globalThis[ORCHESTRATOR_KEY]!;
}

/**
 * Reset the singleton instance (for testing)
 */
export function resetOrchestrator(): void {
  if (globalThis[ORCHESTRATOR_KEY]) {
    globalThis[ORCHESTRATOR_KEY]!.removeAllListeners();
    globalThis[ORCHESTRATOR_KEY] = undefined;
  }
}
