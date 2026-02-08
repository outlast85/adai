'use client';

import { useState, useCallback } from 'react';
import type { Beat, BeatsResponse } from '@/lib/schemas';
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
}

/**
 * BeatsDisplay - Display all beats with image generation controls
 *
 * Shows a list of BeatCard components with the ability to generate
 * images for all beats at once or individually.
 */
export function BeatsDisplay({
  beatsResponse,
  onBeatsUpdate,
  referenceImage,
}: BeatsDisplayProps) {
  const [beats, setBeats] = useState<Beat[]>(beatsResponse.beats);
  const [generatingBeats, setGeneratingBeats] = useState<Set<number>>(new Set());
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Count of beats with selected images
  const completedBeats = beats.filter((b) => typeof b.selectedImage === 'number').length;
  const allComplete = completedBeats === beats.length;

  /**
   * Generate images for a single beat
   */
  const generateImagesForBeat = useCallback(async (beatNumber: number) => {
    const beat = beats.find((b) => b.beatNumber === beatNumber);
    if (!beat) return;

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
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to generate images');
      }

      const data = await response.json();

      // Update beat with generated images
      const updatedBeats = beats.map((b) =>
        b.beatNumber === beatNumber
          ? { ...b, images: data.images }
          : b
      );

      setBeats(updatedBeats);
      onBeatsUpdate(updatedBeats);
    } catch (err) {
      console.error(`Error generating images for beat ${beatNumber}:`, err);
      setError(err instanceof Error ? err.message : 'Failed to generate images');
    } finally {
      setGeneratingBeats((prev) => {
        const next = new Set(prev);
        next.delete(beatNumber);
        return next;
      });
    }
  }, [beats, referenceImage, onBeatsUpdate]);

  /**
   * Generate images for all beats
   */
  const generateAllImages = useCallback(async () => {
    setIsGeneratingAll(true);
    setError(null);

    // Generate for all beats that don't have images yet
    const beatsWithoutImages = beats.filter((b) => !b.images || b.images.length === 0);

    for (const beat of beatsWithoutImages) {
      await generateImagesForBeat(beat.beatNumber);
    }

    setIsGeneratingAll(false);
  }, [beats, generateImagesForBeat]);

  /**
   * Handle image selection for a beat
   */
  const handleImageSelect = useCallback((beatNumber: number, imageIndex: number) => {
    const updatedBeats = beats.map((b) =>
      b.beatNumber === beatNumber
        ? { ...b, selectedImage: imageIndex }
        : b
    );

    setBeats(updatedBeats);
    onBeatsUpdate(updatedBeats);
  }, [beats, onBeatsUpdate]);

  // Check if any beat is currently generating
  const isAnyGenerating = generatingBeats.size > 0 || isGeneratingAll;

  return (
    <div className="space-y-6">
      {/* Header with style notes and generate all button */}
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
            {completedBeats}/{beats.length} beats selected
          </div>

          {/* Generate All button */}
          <button
            onClick={generateAllImages}
            disabled={isAnyGenerating || beats.every((b) => b.images && b.images.length > 0)}
            className={`
              ${buttonVariants.primary} ${buttonSizes.md} ${focusRing}
              transition-colors inline-flex items-center gap-2
            `}
          >
            {isGeneratingAll ? (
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
                Generating...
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
                Generate All Images
              </>
            )}
          </button>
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
            onImageSelect={handleImageSelect}
            onGenerateImages={generateImagesForBeat}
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
            <span className="font-medium">All beats have selected images!</span>
          </div>
          <p className="text-sm text-green-400/80 mt-1">
            Your storyboard is complete and ready for video generation.
          </p>
        </div>
      )}
    </div>
  );
}
