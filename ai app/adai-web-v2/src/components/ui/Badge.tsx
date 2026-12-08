'use client';

import React from 'react';
import { badgeVariants, badgeSizes, BadgeVariant, BadgeSize } from '@/lib/ui/class-variants';

export interface BadgeProps {
  /** Visual style variant */
  variant?: BadgeVariant;
  /** Size preset */
  size?: BadgeSize;
  /** Badge contents */
  children: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Badge component for status indicators and labels.
 *
 * @example
 * ```tsx
 * <Badge variant="success">Active</Badge>
 * <Badge variant="warning" size="sm">Pending</Badge>
 * <Badge variant="danger">Error</Badge>
 * ```
 */
export function Badge({
  variant = 'neutral',
  size = 'md',
  children,
  className = '',
}: BadgeProps) {
  const baseClasses = 'inline-flex items-center font-medium rounded-full';
  const variantClasses = badgeVariants[variant];
  const sizeClasses = badgeSizes[size];

  const combinedClassName = [baseClasses, variantClasses, sizeClasses, className]
    .filter(Boolean)
    .join(' ');

  return <span className={combinedClassName}>{children}</span>;
}

export default Badge;
