'use client';

import { useRef, useCallback, useEffect, useState } from 'react';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';

type AspectRatioOption = 'free' | '1:1' | '16:9' | '9:16';

const ASPECT_RATIOS: { value: AspectRatioOption; label: string; ratio: number | undefined }[] = [
  { value: 'free', label: 'Free', ratio: undefined },
  { value: '1:1', label: '1:1', ratio: 1 },
  { value: '16:9', label: '16:9', ratio: 16 / 9 },
  { value: '9:16', label: '9:16', ratio: 9 / 16 },
];

export interface CropResult {
  croppedBase64: string;
  croppedPreview: string;
  hasBeenCropped: boolean;
  fileSize: number;
}

interface ImageCropperModalProps {
  image: { preview: string; fileName: string; mimeType: string } | null;
  onApply: (result: CropResult) => void;
  onSkip: () => void;
  onCancel: () => void;
  disabled?: boolean;
}

export function ImageCropperModal({
  image,
  onApply,
  onSkip,
  onCancel,
  disabled,
}: ImageCropperModalProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const applyButtonRef = useRef<HTMLButtonElement>(null);
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('free');

  // Focus apply button when modal opens
  useEffect(() => {
    if (image) {
      applyButtonRef.current?.focus();
    }
  }, [image]);

  // Handle Escape key to cancel
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && image) {
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [image, onCancel]);

  // Reset state when image changes
  useEffect(() => {
    setCrop(undefined);
    setCompletedCrop(undefined);
    setAspectRatio('free');
  }, [image?.preview]);

  const onImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const { width, height } = e.currentTarget;
      const ratio = ASPECT_RATIOS.find((r) => r.value === aspectRatio)?.ratio;
      let initialCrop: Crop;
      if (ratio) {
        initialCrop = centerCrop(makeAspectCrop({ unit: '%', width: 80 }, ratio, width, height), width, height);
      } else {
        initialCrop = centerCrop({ unit: '%', width: 80, height: 80 }, width, height);
      }
      setCrop(initialCrop);
    },
    [aspectRatio]
  );

  const handleAspectRatioChange = useCallback(
    (newRatio: AspectRatioOption) => {
      setAspectRatio(newRatio);
      const ratio = ASPECT_RATIOS.find((r) => r.value === newRatio)?.ratio;
      if (imageRef.current && ratio) {
        const { width, height } = imageRef.current;
        const newCrop = centerCrop(makeAspectCrop({ unit: '%', width: 80 }, ratio, width, height), width, height);
        setCrop(newCrop);
      }
    },
    []
  );

  const handleApply = useCallback(() => {
    if (!image || !imageRef.current) return;

    let croppedBase64 = image.preview;
    let croppedPreview = image.preview;
    let hasBeenCropped = false;
    let fileSize = Math.ceil((image.preview.split(',')[1]?.length || 0) * 3 / 4);

    if (completedCrop) {
      const imgEl = imageRef.current;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (ctx) {
        const scaleX = imgEl.naturalWidth / imgEl.width;
        const scaleY = imgEl.naturalHeight / imgEl.height;
        const pixelCrop = {
          x: completedCrop.x * scaleX,
          y: completedCrop.y * scaleY,
          width: completedCrop.width * scaleX,
          height: completedCrop.height * scaleY,
        };

        canvas.width = pixelCrop.width;
        canvas.height = pixelCrop.height;
        ctx.drawImage(
          imgEl,
          pixelCrop.x,
          pixelCrop.y,
          pixelCrop.width,
          pixelCrop.height,
          0,
          0,
          pixelCrop.width,
          pixelCrop.height
        );

        const croppedDataUrl = canvas.toDataURL(image.mimeType, 0.92);
        croppedBase64 = croppedDataUrl;
        croppedPreview = croppedDataUrl;
        hasBeenCropped = true;
        fileSize = Math.ceil((croppedDataUrl.split(',')[1].length * 3) / 4);
      }
    }

    onApply({ croppedBase64, croppedPreview, hasBeenCropped, fileSize });
  }, [image, completedCrop, onApply]);

  if (!image) return null;

  const currentAspectRatio = ASPECT_RATIOS.find((r) => r.value === aspectRatio)?.ratio;

  return (
    <div
      className="space-y-3"
      role="dialog"
      aria-label="Crop image"
      aria-modal="true"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-300">Crop Image</p>
        <div className="flex gap-1" role="group" aria-label="Aspect ratio options">
          {ASPECT_RATIOS.map((ratio) => (
            <button
              key={ratio.value}
              type="button"
              onClick={() => handleAspectRatioChange(ratio.value)}
              disabled={disabled}
              aria-pressed={aspectRatio === ratio.value}
              aria-label={`Aspect ratio ${ratio.label}`}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                aspectRatio === ratio.value
                  ? 'bg-pink-500 text-white'
                  : 'bg-white/10 text-gray-400 hover:bg-white/20'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {ratio.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative rounded-lg overflow-hidden border border-white/20 bg-white/5">
        <ReactCrop
          crop={crop}
          onChange={(c) => setCrop(c)}
          onComplete={(c) => setCompletedCrop(c)}
          aspect={currentAspectRatio}
          minWidth={50}
          minHeight={50}
          disabled={disabled}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imageRef}
            src={image.preview}
            alt={`Cropping ${image.fileName}`}
            onLoad={onImageLoad}
            className="max-h-80 w-auto mx-auto"
            crossOrigin="anonymous"
          />
        </ReactCrop>
      </div>

      <div className="flex gap-2">
        <button
          ref={applyButtonRef}
          type="button"
          onClick={handleApply}
          disabled={disabled}
          className={`flex-1 px-4 py-2 text-sm font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a] ${
            disabled
              ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
              : 'bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white hover:from-pink-600 hover:to-fuchsia-600'
          }`}
        >
          Apply Crop
        </button>
        <button
          type="button"
          onClick={onSkip}
          disabled={disabled}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 focus:ring-offset-[#0f0f1a] ${
            disabled
              ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
              : 'bg-white/10 text-gray-300 hover:bg-white/20'
          }`}
        >
          Skip
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={disabled}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2 focus:ring-offset-[#0f0f1a] ${
            disabled
              ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
              : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
          }`}
        >
          Cancel
        </button>
      </div>

      <p className="text-xs text-gray-500 text-center">
        Press <kbd className="px-1 py-0.5 bg-white/10 rounded text-gray-400">Esc</kbd> to cancel
      </p>
    </div>
  );
}

export type { AspectRatioOption };
