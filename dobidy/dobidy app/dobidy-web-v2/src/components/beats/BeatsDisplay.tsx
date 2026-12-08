'use client';

import { useState, useCallback } from 'react';
import type { Beat, BeatsResponse, ImageModel } from '@/lib/schemas';
import { BeatCard } from './BeatCard';
import { buttonVariants, buttonSizes, focusRing } from '@/lib/ui/class-variants';

interface BeatsDisplayProps {
  beatsResponse: BeatsResponse;
  onBeatsUpdate: (beats: Beat[]) => void;
  referenceImage?: {
    base64: string;
    mimeType: 'image/jpeg' | 'image/png';
    description?: string;
  };
  /** fal.ai model to use for image generation */
  imageModel?: ImageModel;
}

/**
 * BeatsDisplay - Display all beats with image generation controls
 *
 * Shows a list of BeatCard components with the ability to generate
 * 1 image per beat using fal.ai (flux-dev).
 */
export function BeatsDisplay({
  beatsResponse,
  onBeatsUpdate,
  referenceImage,
  imageModel,
}: BeatsDisplayProps) {
  const [beats, setBeats] = useState<Beat[]>(beatsResponse.beats);
  const [generatingBeats, setGeneratingBeats] = useState<Set<number>>(new Set());
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Count completed beats (any beat with images)
  const completedBeats = beats.filter((b) => b.images && b.images.length > 0).length;
  const allComplete = completedBeats === beats.length;
  const hasAnyImages = completedBeats > 0;

  /**
   * Generate image for a single beat (1 image, auto-selected)
   */
  const generateImagesForBeat = useCallback(async (beatNumber: number, currentBeats: Beat[]) => {
    const beat = currentBeats.find((b) => b.beatNumber === beatNumber);
    if (!beat) return currentBeats;

    setGeneratingBeats((prev) => new Set([...prev, beatNumber]));
    setError(null);

    try {
      const response = await fetch('/api/beats/images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: beat.imagePrompt,
          beatNumber,
          referenceImage,
          model: imageModel,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error((typeof data.error === 'object' ? data.error.message : data.error) || 'Failed to generate images');
      }

      const data = await response.json();

      // Update beat with generated image, auto-select it
      const updatedBeats = currentBeats.map((b) =>
        b.beatNumber === beatNumber
          ? { ...b, images: data.images, selectedImage: 0 }
          : b
      );

      setBeats(updatedBeats);
      onBeatsUpdate(updatedBeats);

      return updatedBeats;
    } catch (err) {
      console.error(`Error generating images for beat ${beatNumber}:`, err);
      setError(err instanceof Error ? err.message : 'Failed to generate images');
      return currentBeats;
    } finally {
      setGeneratingBeats((prev) => {
        const next = new Set(prev);
        next.delete(beatNumber);
        return next;
      });
    }
  }, [referenceImage, imageModel, onBeatsUpdate]);

  /**
   * Generate images for all beats sequentially (1 image per beat)
   */
  const generateAllBeatImages = useCallback(async () => {
    setIsGeneratingAll(true);
    setError(null);

    const sortedBeats = [...beats].sort((a, b) => a.beatNumber - b.beatNumber);
    let currentBeatsState = beats;

    for (const beat of sortedBeats) {
      // Skip beats that already have images
      if (beat.images && beat.images.length > 0) continue;

      currentBeatsState = await generateImagesForBeat(beat.beatNumber, currentBeatsState);

      // Small delay between beats
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    setIsGeneratingAll(false);
  }, [beats, generateImagesForBeat]);

  // Check if any beat is currently generating
  const isAnyGenerating = generatingBeats.size > 0 || isGeneratingAll;

  return (
    <div className="space-y-6">
      {/* Header with generate button */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-white mb-2">
            Visual Storyboard
          </h3>
          <p className="text-sm text-gray-400">
            {beatsResponse.styleNotes}
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          {/* Progress indicator */}
          <div className="text-sm text-gray-400">
            {completedBeats}/{beats.length} beats complete
          </div>

          {/* Generate All button */}
          {!allComplete && (
            <button
              onClick={generateAllBeatImages}
              disabled={isAnyGenerating}
              className={`
                ${buttonVariants.primary} ${buttonSizes.md} ${focusRing}
                transition-colors inline-flex items-center gap-2
              `}
            >
              {isAnyGenerating ? (
                <>
                  <svg
                    className="w-4 h-4 animate-spin"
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
                  Generating Images...
                </>
              ) : (
                <>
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
                  {hasAnyImages ? 'Generate Remaining' : 'Generate Images'}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Beats list */}
      <div className="space-y-4">
        {beats.map((beat) => (
          <BeatCard
            key={beat.beatNumber}
            beat={beat}
            onImageSelect={() => {}}
            onGenerateImages={() => generateImagesForBeat(beat.beatNumber, beats)}
            isGeneratingImages={generatingBeats.has(beat.beatNumber)}
          />
        ))}
      </div>

      {/* Completion summary */}
      {allComplete && (
        <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
          <div className="flex items-center gap-2 text-green-400">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="font-medium">All beats have images!</span>
          </div>
          <p className="text-sm text-green-400/80 mt-1">
            Your storyboard is complete and ready for video generation.
          </p>
        </div>
      )}
    </div>
  );
}
