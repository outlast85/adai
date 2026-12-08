import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ScenarioCard } from '../ScenarioCard';
import type { Scenario } from '@/lib/types';

// Create sample scenarios for testing
const createSampleScenario = (overrides: Partial<Scenario> = {}): Scenario => ({
  id: '1',
  title: 'Morning Ritual',
  conceptOverview: 'A day-in-the-life showing the perfect morning coffee routine.',
  hook: 'Ever wonder what makes mornings magical?',
  messageFlow: 'Opens with sunrise, transitions to brewing, ends with first sip.',
  cta: 'Start your perfect morning today',
  script:
    'The sun rises over the city. A hand reaches for the coffee grinder. The aroma fills the kitchen. Fresh beans cascade into the machine. Steam rises from the perfect pour. A smile appears. This is how great days begin. BrewMaster Coffee where every morning becomes an experience. Get yours today and transform your routine.',
  platformNotes: 'Optimized for TikTok 9:16 vertical format.',
  ...overrides,
});

// Script with exactly 80 words (minimum valid for 10-second videos)
const shortScript =
  'Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten.';

// Script with exactly 120 words (maximum valid for 10-second videos)
const longScript =
  shortScript +
  ' Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten. ' +
  'Word one two three four five six seven eight nine ten.';

// Script with more than 120 words (invalid - too long)
const tooLongScript = longScript + ' Extra words here that make it too long.';

// Script with less than 80 words (invalid - too short)
const tooShortScript = 'This is a very short script with only fifteen words that is far too short.';

describe('ScenarioCard', () => {
  const mockOnSelect = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Rendering scenario data', () => {
    it('should render the scenario title', () => {
      const scenario = createSampleScenario({ title: 'Epic Coffee Journey' });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      expect(screen.getByText('Epic Coffee Journey')).toBeInTheDocument();
    });

    it('should render the scenario ID badge', () => {
      const scenario = createSampleScenario({ id: '2' });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      expect(screen.getByText('Ad Script #2')).toBeInTheDocument();
    });

    it('should render the concept overview', () => {
      const scenario = createSampleScenario({
        conceptOverview: 'A beautiful story about coffee origins.',
      });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      expect(screen.getByText('A beautiful story about coffee origins.')).toBeInTheDocument();
    });

    it('should render the hook in quotes', () => {
      const scenario = createSampleScenario({
        hook: 'What if your morning could be extraordinary?',
      });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      // The hook text is rendered with curly quotes as separate elements
      // Use a function matcher to find the text content
      expect(
        screen.getByText((content, element) => {
          return element?.tagName === 'P' && content.includes('What if your morning could be extraordinary?');
        })
      ).toBeInTheDocument();
    });

    it('should render the CTA', () => {
      const scenario = createSampleScenario({
        cta: 'Order now and get 20% off',
      });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      expect(screen.getByText('Order now and get 20% off')).toBeInTheDocument();
    });

    it('should render the Hook label', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      expect(screen.getByText('Hook')).toBeInTheDocument();
    });

    it('should render the Call-to-Action label', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      expect(screen.getByText('Call-to-Action')).toBeInTheDocument();
    });
  });

  describe('Selection behavior', () => {
    it('should call onSelect when the card is clicked', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      const card = screen.getByText('Morning Ritual').closest('div');
      fireEvent.click(card!);

      expect(mockOnSelect).toHaveBeenCalledTimes(1);
      expect(mockOnSelect).toHaveBeenCalledWith(scenario);
    });

    it('should apply selected styling when isSelected is true', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={true} onSelect={mockOnSelect} />);

      // Check for selected text indicator
      expect(screen.getByText('Selected')).toBeInTheDocument();
    });

    it('should not show selected indicator when not selected', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      expect(screen.queryByText('Selected')).not.toBeInTheDocument();
    });

    it('should have cursor-pointer class for clickability', () => {
      const scenario = createSampleScenario();
      const { container } = render(
        <ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />
      );

      // The outer div should have cursor-pointer
      const card = container.firstChild;
      expect(card).toHaveClass('cursor-pointer');
    });
  });

  describe('Expandable script', () => {
    it('should have a button to show/hide full script', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      expect(screen.getByText('Show Full Script')).toBeInTheDocument();
    });

    it('should show script when Show Full Script button is clicked', () => {
      const scenario = createSampleScenario({
        script: 'This is the full script content that should appear.',
      });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      // Script should not be visible initially
      expect(
        screen.queryByText('This is the full script content that should appear.')
      ).not.toBeInTheDocument();

      // Click to expand
      const showButton = screen.getByText('Show Full Script');
      fireEvent.click(showButton);

      // Script should now be visible
      expect(
        screen.getByText('This is the full script content that should appear.')
      ).toBeInTheDocument();
    });

    it('should change button text to Hide Full Script when expanded', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      const showButton = screen.getByText('Show Full Script');
      fireEvent.click(showButton);

      expect(screen.getByText('Hide Full Script')).toBeInTheDocument();
      expect(screen.queryByText('Show Full Script')).not.toBeInTheDocument();
    });

    it('should hide script when Hide Full Script is clicked', () => {
      const scenario = createSampleScenario({
        script: 'Test script content',
      });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      // Expand
      fireEvent.click(screen.getByText('Show Full Script'));
      expect(screen.getByText('Test script content')).toBeInTheDocument();

      // Collapse
      fireEvent.click(screen.getByText('Hide Full Script'));
      expect(screen.queryByText('Test script content')).not.toBeInTheDocument();
    });

    it('should not trigger card selection when clicking expand button', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      const showButton = screen.getByText('Show Full Script');
      fireEvent.click(showButton);

      // onSelect should not have been called
      expect(mockOnSelect).not.toHaveBeenCalled();
    });
  });

  describe('Word count display', () => {
    it('should display correct word count when script is expanded', () => {
      // Script with known word count
      const scenario = createSampleScenario({
        script: 'One two three four five six seven eight nine ten.',
      });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      // Expand script
      fireEvent.click(screen.getByText('Show Full Script'));

      expect(screen.getByText('10 words')).toBeInTheDocument();
    });

    it('should show "Good length" badge for scripts between 80-120 words', () => {
      const scenario = createSampleScenario({ script: shortScript });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      // Expand script
      fireEvent.click(screen.getByText('Show Full Script'));

      expect(screen.getByText('Good length')).toBeInTheDocument();
    });

    it('should show "Review length" badge for scripts under 80 words', () => {
      const scenario = createSampleScenario({ script: tooShortScript });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      // Expand script
      fireEvent.click(screen.getByText('Show Full Script'));

      expect(screen.getByText('Review length')).toBeInTheDocument();
    });

    it('should show "Review length" badge for scripts over 120 words', () => {
      const scenario = createSampleScenario({ script: tooLongScript });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      // Expand script
      fireEvent.click(screen.getByText('Show Full Script'));

      expect(screen.getByText('Review length')).toBeInTheDocument();
    });

    it('should count words correctly excluding empty strings', () => {
      // Script with extra spaces
      const scenario = createSampleScenario({
        script: '  Word   one   two   three   four  ',
      });
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      // Expand script
      fireEvent.click(screen.getByText('Show Full Script'));

      expect(screen.getByText('5 words')).toBeInTheDocument();
    });
  });

  describe('Styling variations', () => {
    it('should have blue styling when selected', () => {
      const scenario = createSampleScenario();
      const { container } = render(
        <ScenarioCard scenario={scenario} isSelected={true} onSelect={mockOnSelect} />
      );

      const card = container.firstChild as HTMLElement;
      expect(card.className).toContain('border-blue-500');
      expect(card.className).toContain('bg-blue-50');
    });

    it('should have gray styling when not selected', () => {
      const scenario = createSampleScenario();
      const { container } = render(
        <ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />
      );

      const card = container.firstChild as HTMLElement;
      expect(card.className).toContain('border-gray-200');
      expect(card.className).toContain('bg-white');
    });

    it('should have selected badge styling when selected', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={true} onSelect={mockOnSelect} />);

      const badge = screen.getByText(`Ad Script #${scenario.id}`);
      expect(badge.className).toContain('bg-blue-200');
      expect(badge.className).toContain('text-blue-800');
    });

    it('should have unselected badge styling when not selected', () => {
      const scenario = createSampleScenario();
      render(<ScenarioCard scenario={scenario} isSelected={false} onSelect={mockOnSelect} />);

      const badge = screen.getByText(`Ad Script #${scenario.id}`);
      expect(badge.className).toContain('bg-gray-100');
      expect(badge.className).toContain('text-gray-600');
    });
  });
});
