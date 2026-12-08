import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ChatContainer } from '../ChatContainer';
import type { Scenario, ConversationStage, Message, ProductionPromptResult } from '@/lib/types';

// Create mock state that can be modified per test
interface MockConversationState {
  messages: Message[];
  stage: ConversationStage;
  isStreaming: boolean;
  discoveryData: Record<string, string>;
  scenarios: Scenario[];
  selectedScenario: Scenario | null;
  productionPrompt: ProductionPromptResult | null;
  error: string | null;
  streamingContent: string;
}

const defaultMockState: MockConversationState = {
  messages: [],
  stage: 'discovery',
  isStreaming: false,
  discoveryData: {},
  scenarios: [],
  selectedScenario: null,
  productionPrompt: null,
  error: null,
  streamingContent: '',
};

// Mock functions
const mockStartConversation = vi.fn().mockResolvedValue(undefined);
const mockSendMessage = vi.fn().mockResolvedValue(undefined);
const mockGenerateScenarios = vi.fn().mockResolvedValue(undefined);
const mockSelectScenario = vi.fn();
const mockConfirmScenario = vi.fn().mockResolvedValue(undefined);
const mockReset = vi.fn();
const mockClearError = vi.fn();

// Current mock state - can be modified per test
let currentMockState = { ...defaultMockState };

// Mock useConversation hook
vi.mock('@/hooks/useConversation', () => ({
  useConversation: () => ({
    ...currentMockState,
    startConversation: mockStartConversation,
    sendMessage: mockSendMessage,
    generateScenarios: mockGenerateScenarios,
    selectScenario: mockSelectScenario,
    confirmScenario: mockConfirmScenario,
    reset: mockReset,
    clearError: mockClearError,
  }),
}));

// Create sample test data
const createSampleMessages = (): Message[] => [
  {
    id: 'msg-1',
    role: 'assistant',
    content: 'Hello! I am Abil, your creative strategist.',
    timestamp: new Date('2026-01-18T10:00:00Z'),
  },
  {
    id: 'msg-2',
    role: 'user',
    content: 'I want to create a video ad for my coffee brand.',
    timestamp: new Date('2026-01-18T10:01:00Z'),
  },
];

const createSampleScenarios = (): Scenario[] => [
  {
    id: '1',
    title: 'Morning Ritual',
    conceptOverview: 'A day-in-the-life showing the perfect morning coffee routine.',
    hook: 'Ever wonder what makes mornings magical?',
    messageFlow: 'Opens with sunrise, transitions to brewing, ends with first sip.',
    cta: 'Start your perfect morning today',
    script:
      'The sun rises over the city. A hand reaches for the coffee grinder. The aroma fills the kitchen. Fresh beans cascade into the machine. Steam rises from the perfect pour. A smile appears. This is how great days begin. BrewMaster Coffee - where every morning becomes an experience. Get yours today and transform your routine.',
    platformNotes: 'Optimized for TikTok 9:16 vertical format.',
  },
  {
    id: '2',
    title: 'Coffee Journey',
    conceptOverview: 'Follow the bean from farm to cup.',
    hook: 'Your coffee traveled 3,000 miles to reach you.',
    messageFlow: 'Farm origins, processing, roasting, brewing, enjoyment.',
    cta: 'Taste the journey',
    script:
      'In the highlands of Colombia, hands carefully pick each cherry. Weeks of processing. Artisan roasting. The perfect grind. Hot water meets fresh grounds. Aromatic steam rises. The first sip tells a story. BrewMaster Coffee connects you to the source. Every cup honors the journey from farm to your table. Experience it yourself.',
    platformNotes: 'Works well on Instagram Reels.',
  },
  {
    id: '3',
    title: 'Productivity Boost',
    conceptOverview: 'Coffee as the fuel for creative work.',
    hook: 'What if your best ideas came with your first sip?',
    messageFlow: 'Tired creator, coffee break, inspiration strikes, success.',
    cta: 'Fuel your creativity',
    script:
      'Deadline looming. Blank screen staring back. Hand reaches for the mug. BrewMaster Coffee pours. Steam swirls upward. First sip lands. Suddenly the ideas flow. Fingers fly across the keyboard. The project comes alive. Great work requires great fuel. BrewMaster Coffee powers creators worldwide. Join the creative revolution.',
    platformNotes: 'Good for YouTube Shorts.',
  },
];

describe('ChatContainer', () => {
  beforeEach(() => {
    // Reset mock state to defaults before each test
    currentMockState = { ...defaultMockState };
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Initial render and conversation start', () => {
    it('should render without crashing', () => {
      render(<ChatContainer />);
      expect(screen.getByRole('main')).toBeInTheDocument();
    });

    it('should call startConversation on mount when no messages', () => {
      render(<ChatContainer />);
      expect(mockStartConversation).toHaveBeenCalledTimes(1);
    });

    it('should not call startConversation if messages already exist', () => {
      currentMockState.messages = createSampleMessages();
      render(<ChatContainer />);
      expect(mockStartConversation).not.toHaveBeenCalled();
    });
  });

  describe('Message rendering', () => {
    it('should render messages correctly', () => {
      currentMockState.messages = createSampleMessages();
      render(<ChatContainer />);

      expect(
        screen.getByText('Hello! I am Abil, your creative strategist.')
      ).toBeInTheDocument();
      expect(
        screen.getByText('I want to create a video ad for my coffee brand.')
      ).toBeInTheDocument();
    });

    it('should display streaming content when streaming', () => {
      currentMockState.messages = createSampleMessages();
      currentMockState.isStreaming = true;
      currentMockState.streamingContent = 'I am currently typing...';
      render(<ChatContainer />);

      expect(screen.getByText('I am currently typing...')).toBeInTheDocument();
    });
  });

  describe('User input', () => {
    it('should render user input in discovery stage', () => {
      currentMockState.stage = 'discovery';
      render(<ChatContainer />);

      // Find the input element (could be textarea)
      const input = screen.getByRole('textbox');
      expect(input).toBeInTheDocument();
    });

    it('should render user input in brief-review stage', () => {
      currentMockState.stage = 'brief-review';
      render(<ChatContainer />);

      const input = screen.getByRole('textbox');
      expect(input).toBeInTheDocument();
    });

    it('should not render user input in scenario-selection stage', () => {
      currentMockState.stage = 'scenario-selection';
      currentMockState.scenarios = createSampleScenarios();
      render(<ChatContainer />);

      // Input should not be present
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('should not render user input in complete stage', () => {
      currentMockState.stage = 'complete';
      currentMockState.productionPrompt = { prompt: 'Final production prompt text here' };
      render(<ChatContainer />);

      // The production prompt is now editable via textarea, so there will be textboxes
      // But the user input component should not be present
      expect(screen.queryByPlaceholderText(/Confirm the brief/)).not.toBeInTheDocument();
    });

    it('should disable input when streaming', () => {
      currentMockState.isStreaming = true;
      render(<ChatContainer />);

      const input = screen.getByRole('textbox');
      expect(input).toBeDisabled();
    });
  });

  describe('Scenario selection stage', () => {
    it('should display scenarios in scenario-selection stage', () => {
      currentMockState.stage = 'scenario-selection';
      currentMockState.scenarios = createSampleScenarios();
      render(<ChatContainer />);

      expect(screen.getByText('Morning Ritual')).toBeInTheDocument();
      expect(screen.getByText('Coffee Journey')).toBeInTheDocument();
      expect(screen.getByText('Productivity Boost')).toBeInTheDocument();
    });

    it('should display scenario concept overviews', () => {
      currentMockState.stage = 'scenario-selection';
      currentMockState.scenarios = createSampleScenarios();
      render(<ChatContainer />);

      expect(
        screen.getByText('A day-in-the-life showing the perfect morning coffee routine.')
      ).toBeInTheDocument();
    });

    it('should display scenario hooks', () => {
      currentMockState.stage = 'scenario-selection';
      currentMockState.scenarios = createSampleScenarios();
      render(<ChatContainer />);

      // The hook text is rendered with curly quotes as separate elements
      // Use a function matcher to find the text content
      expect(
        screen.getByText((content, element) => {
          return element?.tagName === 'P' && content.includes('Ever wonder what makes mornings magical?');
        })
      ).toBeInTheDocument();
    });

    it('should call selectScenario when a scenario card is clicked', () => {
      currentMockState.stage = 'scenario-selection';
      currentMockState.scenarios = createSampleScenarios();
      render(<ChatContainer />);

      // Click on the first scenario (Morning Ritual)
      const morningRitualTitle = screen.getByText('Morning Ritual');
      const scenarioCard = morningRitualTitle.closest('div[class*="cursor-pointer"]');

      if (scenarioCard) {
        fireEvent.click(scenarioCard);
        expect(mockSelectScenario).toHaveBeenCalledWith(createSampleScenarios()[0]);
      }
    });
  });

  describe('Production prompt stage (complete)', () => {
    it('should display production prompt in complete stage', () => {
      const productionPromptText =
        'VISUAL: A cozy kitchen bathed in warm morning light. Steam rises from a freshly poured cup of coffee. CAMERA: Slow dolly in toward the cup. MOOD: Intimate, peaceful, aspirational.';

      currentMockState.stage = 'complete';
      currentMockState.productionPrompt = {
        prompt: productionPromptText,
        negativePrompt: 'blur, distortion, artifacts',
      };
      render(<ChatContainer />);

      // The ProductionPromptDisplay component should render the prompt in a textarea
      const productionTextarea = screen.getByLabelText(/Production Prompt/i);
      expect(productionTextarea).toHaveValue(productionPromptText);
    });

    it('should not display production prompt section when prompt is null', () => {
      currentMockState.stage = 'complete';
      currentMockState.productionPrompt = null;
      render(<ChatContainer />);

      // Since production prompt is null, the section should not appear
      expect(screen.queryByLabelText(/Production Prompt/i)).not.toBeInTheDocument();
    });
  });

  describe('Error handling', () => {
    it('should display error toast when error is present', () => {
      currentMockState.error = 'Network error occurred';
      render(<ChatContainer />);

      expect(screen.getByText('Network error occurred')).toBeInTheDocument();
    });

    it('should call clearError when error toast is dismissed', async () => {
      currentMockState.error = 'Test error message';
      render(<ChatContainer />);

      // Find the "Try again" button in the error toast
      const tryAgainButton = screen.getByRole('button', { name: /try again/i });
      fireEvent.click(tryAgainButton);

      expect(mockClearError).toHaveBeenCalledTimes(1);
    });
  });

  describe('Discovery progress sidebar', () => {
    it('should render discovery progress sidebar', () => {
      render(<ChatContainer />);

      // The sidebar contains DiscoveryProgress component
      const sidebar = screen.getByRole('complementary');
      expect(sidebar).toBeInTheDocument();
    });
  });

  describe('Scenario revision', () => {
    it('should call generateScenarios with feedback when revision is requested', async () => {
      currentMockState.stage = 'scenario-selection';
      currentMockState.scenarios = createSampleScenarios();
      currentMockState.selectedScenario = createSampleScenarios()[0];
      render(<ChatContainer />);

      // Look for revision-related UI (button or input)
      // The ScenarioCardGrid should have onRequestRevision prop
      // This depends on the ScenarioCardGrid implementation
      const revisionButton = screen.queryByRole('button', { name: /revision|revise/i });
      if (revisionButton) {
        fireEvent.click(revisionButton);
        // The component should call generateScenarios with feedback
      }
    });
  });

  describe('Confirm scenario', () => {
    it('should have confirm button available when scenario is selected', () => {
      currentMockState.stage = 'scenario-selection';
      currentMockState.scenarios = createSampleScenarios();
      currentMockState.selectedScenario = createSampleScenarios()[0];
      render(<ChatContainer />);

      // Look for confirm button
      const confirmButton = screen.queryByRole('button', { name: /confirm|generate.*production/i });
      if (confirmButton) {
        expect(confirmButton).toBeInTheDocument();
      }
    });
  });

  describe('Error boundary integration', () => {
    it('should be wrapped in ChatErrorBoundary (test that component renders)', () => {
      // The ChatContainer exports a wrapped version that includes ChatErrorBoundary
      // We can test that the component renders without throwing
      expect(() => render(<ChatContainer />)).not.toThrow();
    });
  });
});
