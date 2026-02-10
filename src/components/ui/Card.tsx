'use client';

import React from 'react';
import { cardVariants, focusRing, CardVariant } from '@/lib/ui/class-variants';

export interface CardProps {
  /** Visual style variant */
  variant?: CardVariant;
  /** Card contents */
  children: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Click handler - makes card interactive */
  onClick?: () => void;
  /** Whether card can receive focus (for accessibility) */
  tabIndex?: number;
  /** Accessible role for the card */
  role?: string;
  /** Accessible label */
  ariaLabel?: string;
}

/**
 * Card component for containing related content.
 *
 * @example
 * ```tsx
 * <Card>
 *   <h3>Title</h3>
 *   <p>Content goes here</p>
 * </Card>
 *
 * <Card variant="interactive" onClick={handleClick}>
 *   Clickable card
 * </Card>
 * ```
 */
export function Card({
  variant = 'default',
  children,
  className = '',
  onClick,
  tabIndex,
  role,
  ariaLabel,
}: CardProps) {
  const baseClasses = cardVariants[variant];
  const isInteractive = onClick !== undefined;

  const combinedClassName = [
    baseClasses,
    'p-4',
    isInteractive ? focusRing : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (onClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      className={combinedClassName}
      onClick={onClick}
      onKeyDown={isInteractive ? handleKeyDown : undefined}
      tabIndex={isInteractive ? tabIndex ?? 0 : tabIndex}
      role={role ?? (isInteractive ? 'button' : undefined)}
      aria-label={ariaLabel}
    >
      {children}
    </div>
  );
}

export default Card;
