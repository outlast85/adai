'use client';

import { useState, useCallback } from 'react';
import type { Beat, BeatsResponse } from '@/lib/schemas';
import { BeatCard } from './BeatCard';
import { buttonVariants, buttonSizes, focusRing } from '@/lib/ui/class-variants';
import { BEAT_STYLES, type BeatStyleKey } from '@/services/image-service';

interface BeatsDisplayProps {
  beatsResponse: BeatsResponse;
  onBeatsUpdate: (beats: Beat[]) => void;
  referenceImage?: {
    base64: string;
    mimeType: 'image/jpeg' | 'image/png';
    description?: string;
  };
}

// Map Beat 1 image index to style key
const INDEX_TO_STYLE: BeatStyleKey[] = ['cinematic', 'lifestyle', 'commercial'];

/**
 * BeatsDisplay - Display all beats with image generation controls
 *
 * Shows a list of BeatCard components with the ability to generate
 * images for all beats at once or individually.
 *
 * Visual Continuity: When generating images for beats after beat 1,
 * the previous beat's selected image is passed as a reference to maintain
 * consistent visual style across the storyboard.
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
  const [selectedStyle, setSelectedStyle] = useState<BeatStyleKey | null>(null);

  // Beat 1 needs image selection, others are auto-generated
  const beat1 = beats.find((b) => b.beatNumber === 1);
  const beat1HasImages = beat1?.images && beat1.images.length > 0;
  const beat1HasSelection = typeof beat1?.selectedImage === 'number';

  // Count completed beats (Beat 1 by selection, others by having an image)
  const completedBeats = beats.filter((b) => {
    if (b.beatNumber === 1) return typeof b.selectedImage === 'number';
    return b.images && b.images.length > 0;
  }).length;
  const allComplete = completedBeats === beats.length;

  /**
   * Get the previous beat's selected image for visual continuity
   */
  const getPreviousBeatImage = useCallback((beatNumber: number): string | undefined => {
    if (beatNumber <= 1) return undefined;

    const prevBeat = beats.find((b) => b.beatNumber === beatNumber - 1);
    if (prevBeat?.images && typeof prevBeat.selectedImage === 'number') {
      return prevBeat.images[prevBeat.selectedImage];
    }
    return undefined;
  }, [beats]);

  /**
   * Generate images for a single beat
   * Beat 1: Generates 3 images with different styles
   * Other beats: Generates 1 image using the style selected in Beat 1
   */
  const generateImagesForBeat = useCallback(async (beatNumber: number, style?: BeatStyleKey) => {
    const beat = beats.find((b) => b.beatNumber === beatNumber);
    if (!beat) return;

    // For beats after beat 1, require a style
    if (beatNumber > 1 && !style) {
      console.error('Style is required for beats after beat 1');
      return;
    }

    setGeneratingBeats((prev) => new Set([...prev, beatNumber]));
    setError(null);

    try {
      // Get previous beat's selected image for visual continuity
      const previousBeatImage = getPreviousBeatImage(beatNumber);

      const response = await fetch('/api/beats/images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: beat.imagePrompt,
          beatNumber,
          referenceImage,
          previousBeatImage,
          style, // Pass style for beats after beat 1
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to generate images');
      }

      const data = await response.json();

      // Update beat with generated images
      // For beats after beat 1, auto-select the single generated image
      const updatedBeats = beats.map((b) =>
        b.beatNumber === beatNumber
          ? { ...b, images: data.images, selectedImage: beatNumber > 1 ? 0 : b.selectedImage }
          : b
      );

      setBeats(updatedBeats);
      onBeatsUpdate(updatedBeats);

      return updatedBeats;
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
  }, [beats, referenceImage, onBeatsUpdate, getPreviousBeatImage]);

  /**
   * Generate images for Beat 1 only
   * User must select a style from Beat 1 before other beats are generated
   */
  const generateBeat1Images = useCallback(async () => {
    setIsGeneratingAll(true);
    setError(null);

    // Only generate Beat 1 images (3 different styles)
    await generateImagesForBeat(1);

    setIsGeneratingAll(false);
  }, [generateImagesForBeat]);

  /**
   * Generate remaining beats after Beat 1 style is selected
   */
  const generateRemainingBeats = useCallback(async (style: BeatStyleKey) => {
    setIsGeneratingAll(true);
    setError(null);

    // Sort beats by beat number, skip beat 1
    const sortedBeats = [...beats]
      .sort((a, b) => a.beatNumber - b.beatNumber)
      .filter((b) => b.beatNumber > 1);

    // Generate for beats that don't have images yet
    const beatsWithoutImages = sortedBeats.filter((b) => !b.images || b.images.length === 0);

    let currentBeatsState = beats;

    for (const beat of beatsWithoutImages) {
      // Generate single image with the selected style
      const updatedBeats = await generateImagesForBeat(beat.beatNumber, style);
      if (updatedBeats) {
        currentBeatsState = updatedBeats;
      }

      // Small delay between beats to allow state to propagate
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    setIsGeneratingAll(false);
  }, [beats, generateImagesForBeat]);

  /**
   * Handle image selection for Beat 1
   * When Beat 1 image is selected, the corresponding style is applied to all remaining beats
   */
  const handleImageSelect = useCallback(async (beatNumber: number, imageIndex: number) => {
    // Only Beat 1 is selectable
    if (beatNumber !== 1) return;

    // Determine the style based on index
    const style = INDEX_TO_STYLE[imageIndex];
    setSelectedStyle(style);

    const updatedBeats = beats.map((b) =>
      b.beatNumber === beatNumber
        ? { ...b, selectedImage: imageIndex }
        : b
    );

    setBeats(updatedBeats);
    onBeatsUpdate(updatedBeats);

    // Auto-generate remaining beats with the selected style
    // Small delay to let UI update
    await new Promise(resolve => setTimeout(resolve, 300));
    generateRemainingBeats(style);
  }, [beats, onBeatsUpdate, generateRemainingBeats]);

  // Check if any beat is currently generating
  const isAnyGenerating = generatingBeats.size > 0 || isGeneratingAll;

  return (
    <div className="space-y-6">
      {/* Header with style notes and generate button */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-white mb-2">
            Visual Storyboard
          </h3>
          <p className="text-sm text-gray-400">
            {beatsResponse.styleNotes}
          </p>
          {selectedStyle && (
            <p className="text-xs text-pink-400 mt-1">
              Style: {BEAT_STYLES[selectedStyle].name}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          {/* Progress indicator */}
          <div className="text-sm text-gray-400">
            {completedBeats}/{beats.length} beats complete
          </div>

          {/* Generate Beat 1 button (only show if Beat 1 doesn't have images) */}
          {!beat1HasImages && (
            <button
              onClick={generateBeat1Images}
              disabled={isAnyGenerating}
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
                  Generating 3 Styles...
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
                  Generate Style Options
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Style selection info */}
      <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
        <div className="flex items-start gap-2 text-blue-400">
          <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <p className="text-sm font-medium">Choose Your Visual Style</p>
            <p className="text-xs text-blue-400/80 mt-1">
              {!beat1HasImages
                ? 'Click "Generate Style Options" to create 3 different visual styles for Beat 1.'
                : !beat1HasSelection
                  ? 'Select a style from Beat 1. All other beats will be auto-generated in that style.'
                  : 'Style selected! Remaining beats are being generated with consistent styling.'}
            </p>
          </div>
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
          <div key={beat.beatNumber} className="relative">
            {/* Waiting indicator for beats after Beat 1 */}
            {beat.beatNumber > 1 && !beat1HasSelection && !beat.images && (
              <div className="absolute -top-2 left-4 px-2 py-0.5 bg-yellow-500/20 border border-yellow-500/30 rounded text-xs text-yellow-400 z-10">
                Select a style in Beat 1 first
              </div>
            )}
            <BeatCard
              beat={beat}
              onImageSelect={handleImageSelect}
              onGenerateImages={() => generateImagesForBeat(beat.beatNumber, selectedStyle || undefined)}
              isGeneratingImages={generatingBeats.has(beat.beatNumber)}
              isSelectable={beat.beatNumber === 1}
              styleLabels={beat.beatNumber === 1 ? Object.values(BEAT_STYLES).map(s => s.name) : undefined}
            />
          </div>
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
