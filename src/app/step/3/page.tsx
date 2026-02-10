'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useWizardStore, useStoreHydrated } from '@/store/wizard-store';
import { ImageUploader } from '@/components/video/ImageUploader';
import { Navigation } from '@/components/wizard/Navigation';
import type { ImageUpload, ImageType } from '@/lib/types';

// Derive image type from marketing goal
function getImageTypeFromGoal(marketingGoal: string): ImageType {
  if (marketingGoal.toLowerCase().includes('brand awareness')) {
    return 'logo';
  }
  return 'product'; // Default for "Promote a Product" and "Promote a Service"
}

export default function ImagesPage() {
  const router = useRouter();
  const hasHydrated = useStoreHydrated();
  const {
    setCurrentStep,
    briefApproved,
    creativeBrief,
    uploadedImages,
    setUploadedImages,
    lockImageType,
  } = useWizardStore();
  const [localImages, setLocalImages] = useState<ImageUpload[]>(uploadedImages);

  // Auto-detect image type from marketing goal
  const imageType = creativeBrief ? getImageTypeFromGoal(creativeBrief.marketingGoal) : 'product';

  useEffect(() => {
    setCurrentStep(3);
  }, [setCurrentStep]);

  // Redirect if brief not approved (wait for hydration)
  useEffect(() => {
    if (hasHydrated && !briefApproved) {
      router.replace('/step/2');
    }
  }, [hasHydrated, briefApproved, router]);

  const handleImagesChange = useCallback((images: ImageUpload[]) => {
    setLocalImages(images);
    setUploadedImages(images);
  }, [setUploadedImages]);

  if (!hasHydrated || !briefApproved) {
    return null;
  }

  // Generate description based on detected image type
  const imageTypeDescription = imageType === 'logo'
    ? 'Based on your "Brand Awareness" goal, your logo will appear at the end of the video.'
    : 'Based on your marketing goal, your product image will be featured at the video start.';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">Upload Image (Optional)</h2>
        <p className="text-gray-400">
          {imageTypeDescription}{' '}
          This step is optional - you can skip to scenario generation if you prefer.
        </p>
      </div>

      <div className="bg-white/5 rounded-xl p-6 border border-white/10 backdrop-blur-sm">
        <ImageUploader
          onImagesChange={handleImagesChange}
          maxImages={1}
          imageType={imageType}
        />
      </div>

      {localImages.length > 0 && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-blue-400">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <span className="font-medium">Image ready</span>
          </div>
          <p className="text-blue-400 text-sm mt-1">
            This image will be incorporated into your video scenarios and production prompt.
          </p>
        </div>
      )}

      <Navigation
        nextLabel={localImages.length > 0 ? 'Continue with Images' : 'Skip Images'}
        onNext={() => lockImageType(imageType)}
      />
    </div>
  );
}
