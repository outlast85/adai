'use client';

import React, { forwardRef } from 'react';
import { inputVariants, focusRing } from '@/lib/ui/class-variants';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Label text displayed above the input */
  label?: string;
  /** Error message displayed below the input */
  error?: string;
  /** Hint text displayed below the input (not shown when error is present) */
  hint?: string;
  /** Character counter configuration */
  counter?: { current: number; max: number };
  /** Additional container CSS classes */
  containerClassName?: string;
}

/**
 * Input component with label, error state, hints, and character counter support.
 *
 * @example
 * ```tsx
 * <Input label="Email" type="email" placeholder="you@example.com" />
 * <Input label="Username" error="Username is required" />
 * <Input label="Bio" hint="Keep it brief" counter={{ current: 50, max: 100 }} />
 * ```
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      hint,
      counter,
      className = '',
      containerClassName = '',
      id,
      ...props
    },
    ref
  ) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
    const hasError = !!error;

    const inputClasses = [
      'w-full px-3 py-2 rounded-lg border',
      'text-white placeholder-gray-500',
      'transition-colors',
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
                htmlFor={inputId}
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
        <input
          ref={ref}
          id={inputId}
          className={inputClasses}
          aria-invalid={hasError}
          aria-describedby={
            hasError ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
          }
          {...props}
        />
        {hasError && (
          <p id={`${inputId}-error`} className="text-sm text-red-400" role="alert">
            {error}
          </p>
        )}
        {!hasError && hint && (
          <p id={`${inputId}-hint`} className="text-sm text-gray-500">
            {hint}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export default Input;
