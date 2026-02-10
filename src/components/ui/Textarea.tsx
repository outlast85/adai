'use client';

import React, { forwardRef } from 'react';
import { inputVariants, focusRing } from '@/lib/ui/class-variants';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Label text displayed above the textarea */
  label?: string;
  /** Error message displayed below the textarea */
  error?: string;
  /** Hint text displayed below the textarea (not shown when error is present) */
  hint?: string;
  /** Character counter configuration */
  counter?: { current: number; max: number };
  /** Additional container CSS classes */
  containerClassName?: string;
}

/**
 * Textarea component with label, error state, hints, and character counter support.
 *
 * @example
 * ```tsx
 * <Textarea label="Description" placeholder="Enter description..." />
 * <Textarea label="Notes" error="Notes are required" />
 * <Textarea
 *   label="Bio"
 *   hint="Tell us about yourself"
 *   counter={{ current: 150, max: 500 }}
 * />
 * ```
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      error,
      hint,
      counter,
      className = '',
      containerClassName = '',
      id,
      rows = 4,
      ...props
    },
    ref
  ) => {
    const textareaId = id || label?.toLowerCase().replace(/\s+/g, '-');
    const hasError = !!error;

    const textareaClasses = [
      'w-full px-3 py-2 rounded-lg border',
      'text-white placeholder-gray-500',
      'transition-colors resize-y min-h-[80px]',
      focusRing,
      hasError ? inputVariants.error : inputVariants.default,
      props.disabled ? 'bg-white/5 cursor-not-allowed opacity-60' : 'bg-white/10',
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div className={`space-y-1 ${containerClassName}`}>
        {(label || counter) && (
          <div className="flex justify-between items-center">
            {label && (
              <label
                htmlFor={textareaId}
                className="block text-sm font-medium text-gray-300"
              >
                {label}
              </label>
            )}
            {counter && (
              <span
                className={`text-xs ${
                  counter.current > counter.max ? 'text-red-400' : 'text-gray-500'
                }`}
              >
                {counter.current}/{counter.max}
              </span>
            )}
          </div>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          className={textareaClasses}
          rows={rows}
          aria-invalid={hasError}
          aria-describedby={
            hasError ? `${textareaId}-error` : hint ? `${textareaId}-hint` : undefined
          }
          {...props}
        />
        {hasError && (
          <p id={`${textareaId}-error`} className="text-sm text-red-400" role="alert">
            {error}
          </p>
        )}
        {!hasError && hint && (
          <p id={`${textareaId}-hint`} className="text-sm text-gray-500">
            {hint}
          </p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';

export default Textarea;
