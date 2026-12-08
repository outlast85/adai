'use client';

import { useEffect, useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWizardStore, useStoreHydrated } from '@/store/wizard-store';
import { useOrchestrator } from '@/hooks/useOrchestrator';
import { Navigation } from '@/components/wizard/Navigation';
import { BeatsDisplay } from '@/components/beats/BeatsDisplay';
import type { Beat, ImageModel } from '@/lib/schemas';

const FAL_MODELS: { id: ImageModel; label: string }[] = [
  { id: 'flux-dev', label: 'Flux Dev' },
  { id: 'flux-pro', label: 'Flux Pro' },
  { id: 'flux-schnell', label: 'Flux Schnell (Fast)' },
  { id: 'nano-banana-pro', label: 'Nano Banana Pro' },
];

export default function StoryboardPage() {
  const router = useRouter();
  const hasHydrated = useStoreHydrated();
  const {
    setCurrentStep,
    selectedScenario,
    uploadedImages,
    beatsResponse,
    isGeneratingBeats,
    setBeatsResponse,
    error,
  } = useWizardStore();

  const { generateBeats } = useOrchestrator();

  const [selectedModel, setSelectedModel] = useState<ImageModel>('flux-dev');

  useEffect(() => {
    setCurrentStep(5);
  }, [setCurrentStep]);

  // Redirect if no scenario selected (wait for hydration)
  useEffect(() => {
    if (hasHydrated && !selectedScenario) {
      router.replace('/step/4');
    }
  }, [hasHydrated, selectedScenario, router]);

  // Auto-generate beats if none exist (wait for hydration)
  useEffect(() => {
    if (hasHydrated && selectedScenario && !beatsResponse && !isGeneratingBeats) {
      generateBeats();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasHydrated, selectedScenario, beatsResponse]);

  // Handle beats update from BeatsDisplay
  const handleBeatsUpdate = useCallback((updatedBeats: Beat[]) => {
    if (!beatsResponse) return;

    setBeatsResponse({
      ...beatsResponse,
      beats: updatedBeats,
    });
  }, [beatsResponse, setBeatsResponse]);

  // Get reference image for image generation (first uploaded image)
  const referenceImage = uploadedImages.length > 0
    ? {
        base64: uploadedImages[0].base64,
        mimeType: uploadedImages[0].mimeType,
        description: uploadedImages[0].description,
      }
    : undefined;

  // Check if all beats have images
  const allBeatsComplete = beatsResponse?.beats.every(
    (beat) => beat.images && beat.images.length > 0
  ) ?? false;

  if (!hasHydrated || !selectedScenario) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">Storyboard</h2>
        <p className="text-gray-400">
          Dani is creating a visual storyboard for your selected scenario.
          Generate images for each beat and select your favorites.
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-red-400">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span className="font-medium">{error}</span>
          </div>
          <button
            onClick={generateBeats}
            className="mt-3 text-sm text-red-400 hover:text-red-300 underline"
          >
            Try again
          </button>
        </div>
      )}

      {isGeneratingBeats && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 text-pink-400">
            <div className="w-5 h-5 border-2 border-pink-500/30 border-t-pink-500 rounded-full animate-spin" />
            <span className="font-medium">Generating storyboard...</span>
          </div>

          <div className="bg-white/5 rounded-xl p-6 border border-white/10 backdrop-blur-sm">
            <p className="text-sm text-gray-400">
              Dani is analyzing your scenario and creating visual beats for your video ad.
              This may take a moment...
            </p>
          </div>
        </div>
      )}

      {!isGeneratingBeats && beatsResponse && (
        <>
          {/* Model selector */}
          <div className="flex items-center gap-3">
            <label className="text-sm text-gray-400">Model</label>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value as ImageModel)}
              className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-pink-500/50"
            >
              {FAL_MODELS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </div>

          <BeatsDisplay
            beatsResponse={beatsResponse}
            onBeatsUpdate={handleBeatsUpdate}
            referenceImage={referenceImage}
            imageModel={selectedModel}
          />

          <button
            onClick={generateBeats}
            disabled={isGeneratingBeats}
            className="px-4 py-2 border border-white/20 rounded-lg text-gray-300 hover:bg-white/10 transition-colors"
          >
            Regenerate Storyboard
          </button>
        </>
      )}

      <Navigation nextDisabled={!allBeatsComplete} />
    </div>
  );
}
