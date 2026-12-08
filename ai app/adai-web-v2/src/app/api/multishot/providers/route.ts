/**
 * Image Providers API
 *
 * Returns information about available image generation providers and their models.
 */

import { NextResponse } from 'next/server';
import {
  getAvailableProviders,
  getImageProvider,
  getDefaultModel,
} from '@/services/image-providers';

export async function GET() {
  const availableProviders = getAvailableProviders();

  const providers = availableProviders.map((providerType) => {
    const provider = getImageProvider(providerType);
    return {
      type: providerType,
      models: provider.getAvailableModels(),
      defaultModel: getDefaultModel(providerType),
    };
  });

  // Determine which provider will be used by default
  const defaultProvider = availableProviders.length > 0
    ? process.env.IMAGE_PROVIDER || availableProviders[0]
    : null;

  return NextResponse.json({
    available: availableProviders,
    defaultProvider,
    providers,
  });
}
