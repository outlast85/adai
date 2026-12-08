'use client';

import type { ImageType } from '@/lib/types';

interface ImageCardProps {
  id: string;
  preview: string;
  fileName: string;
  imageType: ImageType;
  description?: string;
  hasBeenCropped: boolean;
  onRemove: () => void;
  onDescriptionChange: (description: string) => void;
  onResetCrop: () => void;
  disabled?: boolean;
}

// Image type display info:
// - Product: Featured from video START (first_frame in Kling AI)
// - Logo: Incorporated at video END (end_frame in Kling AI)
const IMAGE_TYPE_INFO: Record<ImageType, { label: string; placeholder: string; hint: string }> = {
  product: { label: 'Product image', placeholder: 'e.g., "Premium wireless earbuds in charging case"', hint: 'Featured at video start' },
  logo: { label: 'Logo image', placeholder: 'e.g., "Company logo on white background"', hint: 'Added at video end' },
};

export function ImageCard({
  id,
  preview,
  fileName,
  imageType,
  description,
  onRemove,
  onDescriptionChange,
  onResetCrop,
  disabled,
}: ImageCardProps) {
  const typeInfo = IMAGE_TYPE_INFO[imageType];
  const currentTypePlaceholder = typeInfo?.placeholder || 'Brief description of the image...';
  const currentTypeLabel = typeInfo?.label || 'Image';
  const currentTypeHint = typeInfo?.hint || '';

  return (
    <div className="bg-white/5 rounded-lg border border-white/10 p-3 space-y-3 backdrop-blur-sm">
      <div className="flex gap-3">
        {/* Image preview */}
        <div className="relative w-24 h-24 flex-shrink-0 rounded-lg overflow-hidden border border-white/20 bg-white/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt={fileName} className="w-full h-full object-contain" />
          {!disabled && (
            <div className="absolute top-1 right-1 flex gap-1">
              <button
                type="button"
                onClick={onResetCrop}
                className="w-5 h-5 flex items-center justify-center bg-blue-500 hover:bg-blue-600 text-white rounded-full shadow-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-1"
                aria-label={`Edit crop for ${fileName}`}
              >
                <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                  />
                </svg>
              </button>
              <button
                type="button"
                onClick={onRemove}
                className="w-5 h-5 flex items-center justify-center bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg transition-colors focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-1"
                aria-label={`Remove ${fileName}`}
              >
                <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Image details */}
        <div className="flex-1 space-y-2">
          <p className="text-xs text-gray-500 truncate">{fileName}</p>

          {/* Image type indicator (auto-detected from marketing goal) */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 text-xs rounded bg-pink-500/20 text-pink-400 border border-pink-500/30">
              {currentTypeLabel}
            </span>
            <span className="text-xs text-gray-400">{currentTypeHint}</span>
          </div>

          {/* Description input */}
          <div>
            <label htmlFor={`description-${id}`} className="text-xs font-medium text-gray-300 mb-1 block">
              Describe this image <span className="text-gray-500 font-normal">(helps AI understand context)</span>
            </label>
            <input
              id={`description-${id}`}
              type="text"
              value={description || ''}
              onChange={(e) => onDescriptionChange(e.target.value)}
              disabled={disabled}
              placeholder={currentTypePlaceholder}
              maxLength={200}
              aria-describedby={`description-count-${id}`}
              className={`w-full px-2 py-1.5 text-xs border border-white/20 rounded-md text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-pink-500 focus:border-pink-500 ${
                disabled ? 'bg-white/5 cursor-not-allowed' : 'bg-white/10'
              }`}
            />
            <p id={`description-count-${id}`} className="text-xs text-gray-500 mt-0.5 text-right">
              {(description || '').length}/200
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
