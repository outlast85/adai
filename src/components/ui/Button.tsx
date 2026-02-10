'use client';

import React from 'react';
import {
  buttonVariants,
  buttonSizes,
  focusRing,
  ButtonVariant,
  ButtonSize,
} from '@/lib/ui/class-variants';
import { Spinner } from './Spinner';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style variant */
  variant?: ButtonVariant;
  /** Size preset */
  size?: ButtonSize;
  /** Show loading spinner and disable button */
  isLoading?: boolean;
  /** Optional icon element */
  icon?: React.ReactNode;
  /** Position of icon relative to text */
  iconPosition?: 'left' | 'right';
}

/**
 * Button component with multiple variants, sizes, and loading state support.
 *
 * @example
 * ```tsx
 * <Button variant="primary" size="md">Click me</Button>
 * <Button variant="danger" isLoading>Deleting...</Button>
 * <Button variant="ghost" icon={<ArrowIcon />} iconPosition="right">Next</Button>
 * ```
 */
export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  iconPosition = 'left',
  children,
  disabled,
  className = '',
  ...props
}: ButtonProps) {
  const isDisabled = disabled || isLoading;

  const baseClasses = 'inline-flex items-center justify-center gap-2 font-medium transition-colors';
  const variantClasses = buttonVariants[variant];
  const sizeClasses = buttonSizes[size];

  const combinedClassName = [
    baseClasses,
    variantClasses,
    sizeClasses,
    focusRing,
    isDisabled ? 'cursor-not-allowed' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const spinnerSize = size === 'sm' ? 'sm' : size === 'lg' ? 'md' : 'sm';

  return (
    <button
      className={combinedClassName}
      disabled={isDisabled}
      aria-busy={isLoading}
      {...props}
    >
      {isLoading && <Spinner size={spinnerSize} />}
      {!isLoading && icon && iconPosition === 'left' && icon}
      {children}
      {!isLoading && icon && iconPosition === 'right' && icon}
    </button>
  );
}

export default Button;
