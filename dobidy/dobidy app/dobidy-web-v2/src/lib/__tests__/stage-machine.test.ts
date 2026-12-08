import { describe, it, expect, vi } from 'vitest';
import {
  canTransition,
  transition,
  getValidTransitions,
  getTargetStage,
  INITIAL_STAGE,
} from '../stage-machine';
import type { ConversationStage } from '@/lib/schemas';

describe('stage-machine', () => {
  describe('INITIAL_STAGE', () => {
    it('should be set to discovery', () => {
      expect(INITIAL_STAGE).toBe('discovery');
    });
  });

  describe('canTransition', () => {
    it('should return true for valid forward transitions', () => {
      // Discovery to brief-review
      expect(canTransition('discovery', 'BRIEF_DETECTED')).toBe(true);
      // Brief-review to image-upload
      expect(canTransition('brief-review', 'BRIEF_APPROVED')).toBe(true);
      // Image-upload to scenario-generation
      expect(canTransition('image-upload', 'IMAGES_CONFIRMED')).toBe(true);
      // Scenario-generation to scenario-selection
      expect(canTransition('scenario-generation', 'SCENARIOS_READY')).toBe(true);
      // Scenario-selection to production-generation
      expect(canTransition('scenario-selection', 'CONFIRM_SCENARIO')).toBe(true);
      // Production-generation to complete
      expect(canTransition('production-generation', 'PRODUCTION_READY')).toBe(true);
    });

    it('should return true for valid backward transitions', () => {
      // Brief-review back to discovery
      expect(canTransition('brief-review', 'BRIEF_REVISION')).toBe(true);
    });

    it('should return true for RESET from any stage', () => {
      const stages: ConversationStage[] = [
        'discovery',
        'brief-review',
        'image-upload',
        'scenario-generation',
        'scenario-selection',
        'production-generation',
        'complete',
      ];

      stages.forEach((stage) => {
        expect(canTransition(stage, 'RESET')).toBe(true);
      });
    });

    it('should return false for invalid transitions', () => {
      // Cannot go directly from discovery to complete
      expect(canTransition('discovery', 'PRODUCTION_READY')).toBe(false);
      // Cannot go from complete to scenario-selection
      expect(canTransition('complete', 'SCENARIO_SELECTED')).toBe(false);
      // Cannot use BRIEF_DETECTED from scenario-selection
      expect(canTransition('scenario-selection', 'BRIEF_DETECTED')).toBe(false);
    });
  });

  describe('transition', () => {
    it('should return the correct target stage for valid transitions', () => {
      expect(transition('discovery', 'BRIEF_DETECTED')).toBe('brief-review');
      expect(transition('brief-review', 'BRIEF_APPROVED')).toBe('image-upload');
      expect(transition('image-upload', 'IMAGES_CONFIRMED')).toBe('scenario-generation');
      expect(transition('image-upload', 'IMAGES_SKIPPED')).toBe('scenario-generation');
      expect(transition('scenario-generation', 'SCENARIOS_READY')).toBe('scenario-selection');
      expect(transition('scenario-selection', 'CONFIRM_SCENARIO')).toBe('production-generation');
      expect(transition('production-generation', 'PRODUCTION_READY')).toBe('complete');
    });

    it('should return discovery for RESET from any stage', () => {
      const stages: ConversationStage[] = [
        'discovery',
        'brief-review',
        'image-upload',
        'scenario-generation',
        'scenario-selection',
        'production-generation',
        'complete',
      ];

      stages.forEach((stage) => {
        expect(transition(stage, 'RESET')).toBe('discovery');
      });
    });

    it('should return current stage and log warning for invalid transitions', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const result = transition('discovery', 'PRODUCTION_READY');

      expect(result).toBe('discovery');
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Invalid transition')
      );

      warnSpy.mockRestore();
    });

    it('should handle backward transitions correctly', () => {
      expect(transition('brief-review', 'BRIEF_REVISION')).toBe('discovery');
    });

    it('should allow regenerating scenarios from scenario-selection', () => {
      expect(transition('scenario-selection', 'GENERATE_SCENARIOS')).toBe('scenario-generation');
    });
  });

  describe('getValidTransitions', () => {
    it('should return valid events for discovery stage', () => {
      const validEvents = getValidTransitions('discovery');
      expect(validEvents).toContain('BRIEF_DETECTED');
      expect(validEvents).toContain('RESET');
      expect(validEvents).toHaveLength(2);
    });

    it('should return valid events for brief-review stage', () => {
      const validEvents = getValidTransitions('brief-review');
      expect(validEvents).toContain('BRIEF_APPROVED');
      expect(validEvents).toContain('BRIEF_REVISION');
      expect(validEvents).toContain('RESET');
      // GENERATE_SCENARIOS is now on image-upload stage
      expect(validEvents).not.toContain('GENERATE_SCENARIOS');
    });

    it('should return valid events for image-upload stage', () => {
      const validEvents = getValidTransitions('image-upload');
      expect(validEvents).toContain('IMAGES_CONFIRMED');
      expect(validEvents).toContain('IMAGES_SKIPPED');
      expect(validEvents).toContain('GENERATE_SCENARIOS');
      expect(validEvents).toContain('RESET');
    });

    it('should return valid events for scenario-generation stage', () => {
      const validEvents = getValidTransitions('scenario-generation');
      expect(validEvents).toContain('SCENARIOS_READY');
      expect(validEvents).toContain('RESET');
    });

    it('should return valid events for scenario-selection stage', () => {
      const validEvents = getValidTransitions('scenario-selection');
      expect(validEvents).toContain('CONFIRM_SCENARIO');
      expect(validEvents).toContain('GENERATE_SCENARIOS');
      expect(validEvents).toContain('GENERATE_PRODUCTION');
      expect(validEvents).toContain('RESET');
    });

    it('should return valid events for production-generation stage', () => {
      const validEvents = getValidTransitions('production-generation');
      expect(validEvents).toContain('PRODUCTION_READY');
      expect(validEvents).toContain('RESET');
    });

    it('should only return RESET for complete stage', () => {
      const validEvents = getValidTransitions('complete');
      expect(validEvents).toEqual(['RESET']);
    });
  });

  describe('getTargetStage', () => {
    it('should return correct target for valid transitions', () => {
      expect(getTargetStage('discovery', 'BRIEF_DETECTED')).toBe('brief-review');
      expect(getTargetStage('brief-review', 'BRIEF_APPROVED')).toBe('image-upload');
      expect(getTargetStage('image-upload', 'IMAGES_CONFIRMED')).toBe('scenario-generation');
      expect(getTargetStage('complete', 'RESET')).toBe('discovery');
    });

    it('should return null for invalid transitions', () => {
      expect(getTargetStage('discovery', 'PRODUCTION_READY')).toBeNull();
      expect(getTargetStage('complete', 'BRIEF_DETECTED')).toBeNull();
    });
  });

  describe('complete conversation flow', () => {
    it('should support full forward journey', () => {
      let stage: ConversationStage = 'discovery';

      stage = transition(stage, 'BRIEF_DETECTED');
      expect(stage).toBe('brief-review');

      stage = transition(stage, 'BRIEF_APPROVED');
      expect(stage).toBe('image-upload');

      stage = transition(stage, 'IMAGES_CONFIRMED');
      expect(stage).toBe('scenario-generation');

      stage = transition(stage, 'SCENARIOS_READY');
      expect(stage).toBe('scenario-selection');

      stage = transition(stage, 'CONFIRM_SCENARIO');
      expect(stage).toBe('production-generation');

      stage = transition(stage, 'PRODUCTION_READY');
      expect(stage).toBe('complete');
    });

    it('should support full forward journey with images skipped', () => {
      let stage: ConversationStage = 'discovery';

      stage = transition(stage, 'BRIEF_DETECTED');
      expect(stage).toBe('brief-review');

      stage = transition(stage, 'BRIEF_APPROVED');
      expect(stage).toBe('image-upload');

      stage = transition(stage, 'IMAGES_SKIPPED');
      expect(stage).toBe('scenario-generation');

      stage = transition(stage, 'SCENARIOS_READY');
      expect(stage).toBe('scenario-selection');
    });

    it('should support revision flow', () => {
      let stage: ConversationStage = 'brief-review';

      // User requests revision
      stage = transition(stage, 'BRIEF_REVISION');
      expect(stage).toBe('discovery');

      // Continue with new brief
      stage = transition(stage, 'BRIEF_DETECTED');
      expect(stage).toBe('brief-review');
    });

    it('should support scenario regeneration flow', () => {
      let stage: ConversationStage = 'scenario-selection';

      // User wants new scenarios
      stage = transition(stage, 'GENERATE_SCENARIOS');
      expect(stage).toBe('scenario-generation');

      // New scenarios generated
      stage = transition(stage, 'SCENARIOS_READY');
      expect(stage).toBe('scenario-selection');
    });

    it('should support reset from middle of flow', () => {
      let stage: ConversationStage = 'scenario-selection';

      // User resets
      stage = transition(stage, 'RESET');
      expect(stage).toBe('discovery');

      // User can start fresh
      expect(canTransition(stage, 'BRIEF_DETECTED')).toBe(true);
    });
  });
});
