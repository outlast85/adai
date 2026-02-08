/**
 * Beat Image Providers API
 *
 * Returns information about available image generation providers for beats.
 */

import { NextResponse } from 'next/server';
import { getConfiguredImageProviders } from '@/services/image-service';

// Provider info with display names and descriptions
const PROVIDER_INFO = {
  kling: {
    name: 'Kling AI',
    description: 'Reference image support for visual continuity',
    models: ['default'],
    supportsReferenceImages: true,
  },
  fal: {
    name: 'fal.ai',
    description: 'Flux models for high-quality images',
    models: ['nano-banana-pro', 'flux-dev', 'flux-pro', 'flux-schnell'],
    supportsReferenceImages: false,
  },
  higgsfield: {
    name: 'Higgsfield',
    description: 'Kling 3.0, Nano, Banana Pro models',
    models: ['kling-3.0', 'nano', 'banana-pro'],
    supportsReferenceImages: false,
  },
};

export async function GET() {
  const configuredProviders = getConfiguredImageProviders();

  const providers = configuredProviders.map((provider) => ({
    id: provider,
    ...PROVIDER_INFO[provider],
  }));

  // Determine default provider
  // Prefer Kling if configured (for reference image support), otherwise first available
  const defaultProvider = configuredProviders.includes('kling')
    ? 'kling'
    : configuredProviders[0] || null;

  return NextResponse.json({
    available: configuredProviders,
    defaultProvider,
    providers,
  });
}
