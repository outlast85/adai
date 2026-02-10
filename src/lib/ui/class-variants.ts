/**
 * Shared styling variants for UI components - Studio Neon Theme
 * These can be composed with Tailwind classes throughout the app
 */

export const buttonVariants = {
  primary:
    'bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white hover:from-pink-600 hover:to-fuchsia-600 disabled:bg-gray-700 disabled:from-gray-700 disabled:to-gray-700 disabled:text-gray-500',
  secondary:
    'bg-white/10 text-gray-300 hover:bg-white/20 disabled:bg-white/5 disabled:text-gray-600',
  danger: 'bg-red-500/20 text-red-400 hover:bg-red-500/30 disabled:bg-white/5 disabled:text-gray-600',
  success:
    'bg-green-500/20 text-green-400 hover:bg-green-500/30 disabled:bg-white/5 disabled:text-gray-600',
  ghost:
    'text-gray-400 hover:text-white hover:bg-white/10 disabled:text-gray-600 disabled:hover:bg-transparent',
} as const;

export const buttonSizes = {
  sm: 'px-2 py-1 text-xs rounded',
  md: 'px-4 py-2 text-sm rounded-lg',
  lg: 'px-6 py-2.5 text-base rounded-lg font-medium',
} as const;

export const focusRing =
  'focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]';

export const badgeVariants = {
  primary: 'bg-pink-500/20 text-pink-400',
  success: 'bg-green-500/20 text-green-400',
  warning: 'bg-amber-500/20 text-amber-400',
  danger: 'bg-red-500/20 text-red-400',
  info: 'bg-blue-500/20 text-blue-400',
  neutral: 'bg-white/10 text-gray-400',
} as const;

export const badgeSizes = {
  sm: 'px-1.5 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-sm',
} as const;

export const cardVariants = {
  default: 'bg-white/5 border border-white/10 rounded-lg backdrop-blur-sm',
  elevated: 'bg-white/5 rounded-lg shadow-lg backdrop-blur-sm',
  outlined: 'bg-white/5 border-2 border-white/20 rounded-lg backdrop-blur-sm',
  interactive:
    'bg-white/5 border border-white/10 rounded-lg hover:border-pink-500/50 hover:shadow-lg hover:shadow-pink-500/10 transition-all cursor-pointer backdrop-blur-sm',
} as const;

export const alertVariants = {
  success: {
    container: 'bg-green-500/10 border-green-500/30',
    icon: 'text-green-400',
    title: 'text-green-300',
    message: 'text-green-400',
  },
  warning: {
    container: 'bg-amber-500/10 border-amber-500/30',
    icon: 'text-amber-400',
    title: 'text-amber-300',
    message: 'text-amber-400',
  },
  error: {
    container: 'bg-red-500/10 border-red-500/30',
    icon: 'text-red-400',
    title: 'text-red-300',
    message: 'text-red-400',
  },
  info: {
    container: 'bg-blue-500/10 border-blue-500/30',
    icon: 'text-blue-400',
    title: 'text-blue-300',
    message: 'text-blue-400',
  },
} as const;

export const inputVariants = {
  default:
    'border-white/20 focus:border-pink-500 focus:ring-pink-500',
  error: 'border-red-500 focus:border-red-500 focus:ring-red-500',
} as const;

export type ButtonVariant = keyof typeof buttonVariants;
export type ButtonSize = keyof typeof buttonSizes;
export type BadgeVariant = keyof typeof badgeVariants;
export type BadgeSize = keyof typeof badgeSizes;
export type CardVariant = keyof typeof cardVariants;
export type AlertType = keyof typeof alertVariants;
