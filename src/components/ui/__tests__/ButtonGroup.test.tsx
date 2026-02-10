import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ButtonGroup } from '../ButtonGroup';

describe('ButtonGroup', () => {
  const defaultOptions = [
    { id: 'option1', label: 'Option 1' },
    { id: 'option2', label: 'Option 2' },
    { id: 'option3', label: 'Option 3' },
  ];

  describe('rendering', () => {
    it('renders all options', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} />
      );
      expect(screen.getByText('Option 1')).toBeInTheDocument();
      expect(screen.getByText('Option 2')).toBeInTheDocument();
      expect(screen.getByText('Option 3')).toBeInTheDocument();
    });

    it('renders with correct number of buttons', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} />
      );
      const buttons = screen.getAllByRole('button');
      expect(buttons).toHaveLength(3);
    });
  });

  describe('selection', () => {
    it('highlights selected option', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          selected="option2"
          onChange={onChange}
        />
      );
      const selectedButton = screen.getByText('Option 2');
      expect(selectedButton).toHaveAttribute('aria-pressed', 'true');
    });

    it('does not highlight unselected options', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          selected="option2"
          onChange={onChange}
        />
      );
      const unselectedButton = screen.getByText('Option 1');
      expect(unselectedButton).toHaveAttribute('aria-pressed', 'false');
    });

    it('applies selected styling classes for pills variant', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          selected="option1"
          onChange={onChange}
          variant="pills"
        />
      );
      const selectedButton = screen.getByText('Option 1');
      expect(selectedButton).toHaveClass('bg-purple-600');
      expect(selectedButton).toHaveClass('text-white');
    });

    it('applies selected styling classes for segmented variant', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          selected="option1"
          onChange={onChange}
          variant="segmented"
        />
      );
      const selectedButton = screen.getByText('Option 1');
      expect(selectedButton).toHaveClass('bg-white');
      expect(selectedButton).toHaveClass('shadow-sm');
    });
  });

  describe('onChange callback', () => {
    it('calls onChange when an option is clicked', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} />
      );
      fireEvent.click(screen.getByText('Option 2'));
      expect(onChange).toHaveBeenCalledWith('option2');
    });

    it('calls onChange with correct id', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} />
      );
      fireEvent.click(screen.getByText('Option 3'));
      expect(onChange).toHaveBeenCalledWith('option3');
    });
  });

  describe('disabled state', () => {
    it('disables all options when disabled prop is true', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          onChange={onChange}
          disabled
        />
      );
      const buttons = screen.getAllByRole('button');
      buttons.forEach((button) => {
        expect(button).toBeDisabled();
      });
    });

    it('does not call onChange when group is disabled', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          onChange={onChange}
          disabled
        />
      );
      fireEvent.click(screen.getByText('Option 1'));
      expect(onChange).not.toHaveBeenCalled();
    });

    it('disables individual option when option.disabled is true', () => {
      const onChange = vi.fn();
      const optionsWithDisabled = [
        { id: 'option1', label: 'Option 1' },
        { id: 'option2', label: 'Option 2', disabled: true },
        { id: 'option3', label: 'Option 3' },
      ];
      render(
        <ButtonGroup options={optionsWithDisabled} onChange={onChange} />
      );
      const disabledButton = screen.getByText('Option 2');
      expect(disabledButton).toBeDisabled();
    });

    it('does not call onChange for individually disabled option', () => {
      const onChange = vi.fn();
      const optionsWithDisabled = [
        { id: 'option1', label: 'Option 1' },
        { id: 'option2', label: 'Option 2', disabled: true },
        { id: 'option3', label: 'Option 3' },
      ];
      render(
        <ButtonGroup options={optionsWithDisabled} onChange={onChange} />
      );
      fireEvent.click(screen.getByText('Option 2'));
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('sizes', () => {
    it('applies small size classes', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} size="sm" />
      );
      const button = screen.getByText('Option 1');
      expect(button).toHaveClass('px-2');
      expect(button).toHaveClass('py-1');
      expect(button).toHaveClass('text-xs');
    });

    it('applies medium size classes by default', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} />
      );
      const button = screen.getByText('Option 1');
      expect(button).toHaveClass('px-3');
      expect(button).toHaveClass('py-1.5');
      expect(button).toHaveClass('text-sm');
    });
  });

  describe('variants', () => {
    it('renders pills variant by default', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} />
      );
      const button = screen.getByText('Option 1');
      expect(button).toHaveClass('rounded-full');
    });

    it('renders segmented variant correctly', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          onChange={onChange}
          variant="segmented"
        />
      );
      const button = screen.getByText('Option 1');
      expect(button).toHaveClass('rounded-md');
    });
  });

  describe('accessibility', () => {
    it('has group role', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} />
      );
      expect(screen.getByRole('group')).toBeInTheDocument();
    });

    it('supports aria-label on group', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          onChange={onChange}
          ariaLabel="Select an option"
        />
      );
      const group = screen.getByRole('group');
      expect(group).toHaveAttribute('aria-label', 'Select an option');
    });

    it('each button has aria-pressed attribute', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          selected="option1"
          onChange={onChange}
        />
      );
      const buttons = screen.getAllByRole('button');
      buttons.forEach((button) => {
        expect(button).toHaveAttribute('aria-pressed');
      });
    });

    it('each button has aria-label for selection', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} />
      );
      const button = screen.getByText('Option 1');
      expect(button).toHaveAttribute('aria-label', 'Select Option 1');
    });

    it('has focus ring classes for keyboard navigation', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup options={defaultOptions} onChange={onChange} />
      );
      const button = screen.getByText('Option 1');
      expect(button).toHaveClass('focus:outline-none');
      expect(button).toHaveClass('focus:ring-2');
    });
  });

  describe('custom styling', () => {
    it('supports custom className', () => {
      const onChange = vi.fn();
      render(
        <ButtonGroup
          options={defaultOptions}
          onChange={onChange}
          className="custom-class"
        />
      );
      const group = screen.getByRole('group');
      expect(group).toHaveClass('custom-class');
    });
  });
});
