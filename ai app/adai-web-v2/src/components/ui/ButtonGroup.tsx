'use client';

import React from 'react';
import { focusRing } from '@/lib/ui/class-variants';

export interface ButtonGroupOption {
  /** Unique identifier for the option */
  id: string;
  /** Display text */
  label: string;
  /** Whether this option is disabled */
  disabled?: boolean;
}

export interface ButtonGroupProps {
  /** Options to display */
  options: ButtonGroupOption[];
  /** Currently selected option ID */
  selected?: string;
  /** Callback when selection changes */
  onChange: (id: string) => void;
  /** Disable all options */
  disabled?: boolean;
  /** Size preset */
  size?: 'sm' | 'md';
  /** Visual style variant */
  variant?: 'pills' | 'segmented';
  /** Additional CSS classes */
  className?: string;
  /** Accessible label for the group */
  ariaLabel?: string;
}

/**
 * ButtonGroup component for mutually exclusive selections.
 *
 * @example
 * ```tsx
 * <ButtonGroup
 *   options={[
 *     { id: '9:16', label: '9:16' },
 *     { id: '16:9', label: '16:9' },
 *     { id: '1:1', label: '1:1' },
 *   ]}
 *   selected={aspectRatio}
 *   onChange={setAspectRatio}
 * />
 * ```
 */
export function ButtonGroup({
  options,
  selected,
  onChange,
  disabled = false,
  size = 'md',
  variant = 'pills',
  className = '',
  ariaLabel,
}: ButtonGroupProps) {
  const sizeClasses = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-3 py-1.5 text-sm',
  };

  const variantClasses = {
    pills: {
      container: 'flex gap-1',
      option: {
        base: 'rounded-full transition-colors',
        selected: 'bg-purple-600 text-white',
        unselected: 'bg-gray-100 text-gray-600 hover:bg-gray-200',
        disabled: 'bg-gray-50 text-gray-400 cursor-not-allowed',
      },
    },
    segmented: {
      container: 'inline-flex rounded-lg bg-gray-100 p-1',
      option: {
        base: 'rounded-md transition-colors',
        selected: 'bg-white text-gray-900 shadow-sm',
        unselected: 'text-gray-600 hover:text-gray-900',
        disabled: 'text-gray-400 cursor-not-allowed',
      },
    },
  };

  const styles = variantClasses[variant];

  return (
    <div
      className={`${styles.container} ${className}`}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const isSelected = option.id === selected;
        const isDisabled = disabled || option.disabled;

        let optionClasses = `${styles.option.base} ${sizeClasses[size]} ${focusRing}`;

        if (isDisabled) {
          optionClasses += ` ${styles.option.disabled}`;
        } else if (isSelected) {
          optionClasses += ` ${styles.option.selected}`;
        } else {
          optionClasses += ` ${styles.option.unselected}`;
        }

        return (
          <button
            key={option.id}
            type="button"
            className={optionClasses}
            onClick={() => !isDisabled && onChange(option.id)}
            disabled={isDisabled}
            aria-pressed={isSelected}
            aria-label={`Select ${option.label}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default ButtonGroup;
