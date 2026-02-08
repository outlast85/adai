'use client';

import { useState } from 'react';
import type { Beat } from '@/lib/schemas';
import { ImagePicker } from './ImagePicker';
import { buttonVariants, buttonSizes, focusRing, badgeVariants, badgeSizes } from '@/lib/ui/class-variants';

interface BeatCardProps {
  beat: Beat;
  onImageSelect: (beatNumber: number, imageIndex: number) => void;
  onGenerateImages: (beatNumber: number) => void;
  isGeneratingImages?: boolean;
}

/**
 * BeatCard - Display a single beat with its details and image options
 *
 * Shows beat information (timestamp, description, mood) and
 * either generated images or a generate button.
 */
export function BeatCard({
  beat,
  onImageSelect,
  onGenerateImages,
  isGeneratingImages = false,
}: BeatCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const hasImages = beat.images && beat.images.length > 0;
  const hasSelection = typeof beat.selectedImage === 'number';

  return (
    <div
      className={`
        rounded-xl border p-5 transition-all
        ${hasSelection
          ? 'border-pink-500/50 bg-pink-500/5'
          : 'border-white/10 bg-white/5 backdrop-blur-sm'
        }
      `}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`
            w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg
            ${hasSelection
              ? 'bg-pink-500 text-white'
              : 'bg-white/10 text-gray-400'
            }
          `}>
            {beat.beatNumber}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-white">{beat.timestamp}</span>
              <span className={`${badgeVariants.neutral} ${badgeSizes.sm} rounded-full`}>
                {beat.cameraAngle}
              </span>
            </div>
            <span className={`${badgeVariants.info} ${badgeSizes.sm} rounded mt-1 inline-block`}>
              {beat.mood}
            </span>
          </div>
        </div>

        {/* Status indicator */}
        {hasSelection && (
          <div className="flex items-center gap-1 text-pink-400">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="text-xs font-medium">Selected</span>
          </div>
        )}
      </div>

      {/* Visual Description */}
      <div className="mb-4">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Visual</span>
        <p className="text-sm text-gray-300 mt-1 leading-relaxed">
          {beat.visualDescription}
        </p>
      </div>

      {/* Key Elements */}
      <div className="flex flex-wrap gap-2 mb-4">
        {beat.keyElements.map((element, index) => (
          <span
            key={index}
            className="px-2 py-1 text-xs bg-white/10 text-gray-400 rounded-full"
          >
            {element}
          </span>
        ))}
      </div>

      {/* Expandable Image Prompt */}
      <div className="mb-4">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          aria-controls={`prompt-${beat.beatNumber}`}
          className={`
            flex items-center gap-1 text-sm text-pink-400 hover:text-pink-300 transition-colors
            ${focusRing} rounded
          `}
        >
          {isExpanded ? 'Hide' : 'Show'} Image Prompt
          <svg
            className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {isExpanded && (
          <div
            id={`prompt-${beat.beatNumber}`}
            className="mt-3 p-3 bg-white/5 rounded-lg border border-white/10"
          >
            <p className="text-xs text-gray-400 leading-relaxed font-mono">
              {beat.imagePrompt}
            </p>
          </div>
        )}
      </div>

      {/* Image Generation Section */}
      <div className="pt-4 border-t border-white/10">
        {hasImages ? (
          <ImagePicker
            images={beat.images!}
            selectedIndex={beat.selectedImage}
            onSelect={(index) => onImageSelect(beat.beatNumber, index)}
            beatNumber={beat.beatNumber}
          />
        ) : (
          <div className="text-center">
            {isGeneratingImages ? (
              <ImagePicker
                images={[]}
                onSelect={() => {}}
                isLoading={true}
                beatNumber={beat.beatNumber}
              />
            ) : (
              <button
                onClick={() => onGenerateImages(beat.beatNumber)}
                className={`
                  ${buttonVariants.secondary} ${buttonSizes.md} ${focusRing}
                  transition-colors inline-flex items-center gap-2
                `}
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                Generate Images
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
