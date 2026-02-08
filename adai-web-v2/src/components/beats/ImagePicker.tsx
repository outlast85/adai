'use client';

import { useState } from 'react';

interface ImagePickerProps {
  images: string[];
  selectedIndex?: number;
  onSelect: (index: number) => void;
  isLoading?: boolean;
  beatNumber: number;
  labels?: string[]; // Optional labels for each image (e.g., style names)
}

/**
 * ImagePicker - 1-of-3 image selector for a beat
 *
 * Displays 3 generated images in a row with selection state.
 * Click to select one of the images.
 */
export function ImagePicker({
  images,
  selectedIndex,
  onSelect,
  isLoading = false,
  beatNumber,
  labels,
}: ImagePickerProps) {
  const [loadingStates, setLoadingStates] = useState<boolean[]>([true, true, true]);

  const handleImageLoad = (index: number) => {
    setLoadingStates((prev) => {
      const next = [...prev];
      next[index] = false;
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="relative aspect-video bg-white/5 rounded-lg animate-pulse flex items-center justify-center"
          >
            <svg
              className="w-8 h-8 text-gray-600 animate-spin"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            {/* Show style label while loading */}
            {labels?.[index] && (
              <div className="absolute top-2 left-2 bg-black/70 rounded-full px-2 py-0.5 text-xs text-white font-medium">
                {labels[index]}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (images.length === 0) {
    return (
      <div className="text-center py-6 text-gray-500">
        <p className="text-sm">No images generated yet</p>
        <p className="text-xs mt-1">Click &ldquo;Generate Images&rdquo; to create options</p>
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={`Select image for beat ${beatNumber}`}
      className="grid grid-cols-3 gap-3"
    >
      {images.map((imageSrc, index) => {
        const isSelected = selectedIndex === index;

        return (
          <button
            key={index}
            role="radio"
            aria-checked={isSelected}
            aria-label={`${labels?.[index] || `Image option ${index + 1}`}${isSelected ? ', selected' : ''}`}
            onClick={() => onSelect(index)}
            className={`
              relative aspect-video rounded-lg overflow-hidden transition-all
              focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]
              ${
                isSelected
                  ? 'ring-2 ring-pink-500 shadow-lg shadow-pink-500/20'
                  : 'ring-1 ring-white/10 hover:ring-pink-500/50'
              }
            `}
          >
            {/* Loading placeholder */}
            {loadingStates[index] && (
              <div className="absolute inset-0 bg-white/5 animate-pulse" />
            )}

            {/* Image */}
            <img
              src={imageSrc}
              alt={`Option ${index + 1} for beat ${beatNumber}`}
              className={`w-full h-full object-cover transition-opacity ${
                loadingStates[index] ? 'opacity-0' : 'opacity-100'
              }`}
              onLoad={() => handleImageLoad(index)}
            />

            {/* Selection overlay */}
            {isSelected && (
              <div className="absolute inset-0 bg-pink-500/20 flex items-center justify-center">
                <div className="bg-pink-500 rounded-full p-1.5">
                  <svg
                    className="w-4 h-4 text-white"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>
            )}

            {/* Hover overlay */}
            {!isSelected && (
              <div className="absolute inset-0 bg-black/0 hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
                <span className="text-white text-sm font-medium">Select</span>
              </div>
            )}

            {/* Style label or option number badge */}
            <div className={`absolute top-2 left-2 bg-black/70 rounded-full px-2 py-0.5 text-xs text-white ${labels?.[index] ? 'font-medium' : ''}`}>
              {labels?.[index] || index + 1}
            </div>
          </button>
        );
      })}
    </div>
  );
}
