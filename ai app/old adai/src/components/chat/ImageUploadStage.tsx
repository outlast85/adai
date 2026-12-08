'use client';

import { ImageUploader } from '../video/ImageUploader';
import type { ImageUpload } from '@/lib/types';

interface ImageUploadStageProps {
  images: ImageUpload[];
  onImagesChange: (images: ImageUpload[]) => void;
  onConfirm: () => void;
  onSkip: () => void;
  isLoading: boolean;
}

/**
 * Image upload stage component that appears after brief approval.
 * Allows users to upload product images, logos, or other visual assets
 * before scenario generation.
 */
export function ImageUploadStage({
  images,
  onImagesChange,
  onConfirm,
  onSkip,
  isLoading,
}: ImageUploadStageProps) {
  const hasImages = images.length > 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="text-center pb-2">
        <h3 className="text-lg font-semibold text-gray-900">
          Add Visual Assets (Optional)
        </h3>
        <p className="text-sm text-gray-600 mt-1">
          Upload product images, logos, or brand assets to include in your video ad.
          Our AI will design scenarios around your visuals.
        </p>
      </div>

      {/* Instructions */}
      <div className="bg-purple-50 border border-purple-100 rounded-lg p-3">
        <h4 className="text-sm font-medium text-purple-900 mb-2">
          Supported image types:
        </h4>
        <ul className="text-xs text-purple-800 space-y-1">
          <li className="flex items-start gap-2">
            <span className="text-purple-500 mt-0.5">*</span>
            <span><strong>Product photos</strong> - Show your product in the video</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-purple-500 mt-0.5">*</span>
            <span><strong>Logos</strong> - Include your brand identity</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-purple-500 mt-0.5">*</span>
            <span><strong>Brand assets</strong> - Packaging, lifestyle shots, etc.</span>
          </li>
        </ul>
        <p className="text-xs text-purple-700 mt-2">
          You can set images as the opening or closing frame, or as general references.
        </p>
      </div>

      {/* Image Uploader */}
      <div className="border rounded-lg p-4 bg-white">
        <ImageUploader
          onImagesChange={onImagesChange}
          disabled={isLoading}
          maxImages={4}
        />
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 pt-2">
        <button
          onClick={onConfirm}
          disabled={isLoading}
          className={`flex-1 px-4 py-3 rounded-lg font-medium transition-colors ${
            isLoading
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : hasImages
                ? 'bg-purple-600 text-white hover:bg-purple-700'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Generating Ad Scripts...
            </span>
          ) : hasImages ? (
            `Continue with ${images.length} image${images.length > 1 ? 's' : ''}`
          ) : (
            'Continue without images'
          )}
        </button>

        {!hasImages && !isLoading && (
          <button
            onClick={onSkip}
            disabled={isLoading}
            className="px-4 py-3 rounded-lg font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            Skip
          </button>
        )}
      </div>

      {/* Helper text */}
      <p className="text-xs text-gray-500 text-center">
        {hasImages
          ? 'Your images will be used to create personalized ad scenarios.'
          : 'You can still add images later when generating the final video.'}
      </p>
    </div>
  );
}
