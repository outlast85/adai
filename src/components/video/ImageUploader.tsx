'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import type { ImageUpload, ImageRole, ImageType } from '@/lib/types';
import { generateId } from '@/lib/utils/generate-id';
import { ImageDropZone } from './ImageDropZone';
import { ImageCropperModal, type CropResult } from './ImageCropperModal';
import { ImageCard } from './ImageCard';

interface ImageUploaderProps {
  onImagesChange: (images: ImageUpload[]) => void;
  disabled?: boolean;
  maxImages?: number;
  imageType?: ImageType; // Auto-detected from marketing goal
}

interface ProcessedImage {
  id: string;
  data: ImageUpload;
  preview: string;
  fileName: string;
  originalFile: File;
  originalPreview: string;
  hasBeenCropped: boolean;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MIN_DIMENSION = 300;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png'];
const DEFAULT_MAX_IMAGES = 1;

// Helper to get the Kling API role based on image type
// Product images → first_frame (featured from video start)
// Logo images → end_frame (incorporated at video end)
function getRoleForImageType(imageType: ImageType): ImageRole {
  return imageType === 'product' ? 'first_frame' : 'end_frame';
}

export function ImageUploader({ onImagesChange, disabled, maxImages = DEFAULT_MAX_IMAGES, imageType: propImageType = 'product' }: ImageUploaderProps) {
  const [images, setImages] = useState<ProcessedImage[]>([]);
  const [croppingImage, setCroppingImage] = useState<{ id: string; file: File; preview: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const isFirstRender = useRef(true);
  const onImagesChangeRef = useRef(onImagesChange);

  // Keep ref updated with latest callback
  useEffect(() => {
    onImagesChangeRef.current = onImagesChange;
  }, [onImagesChange]);

  // Notify parent when images change (via useEffect to avoid setState during render)
  useEffect(() => {
    // Skip the first render to avoid unnecessary initial callback
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    onImagesChangeRef.current(images.map((img) => img.data));
  }, [images]);

  const validateAndStartCrop = useCallback(async (file: File) => {
    setError(null);
    if (images.length >= maxImages) { setError(`Maximum ${maxImages} images allowed`); return; }
    if (!ACCEPTED_TYPES.includes(file.type)) { setError('Only JPG and PNG images are accepted'); return; }
    if (file.size > MAX_FILE_SIZE) { setError('File size must be 10MB or less'); return; }
    const dimensions = await getImageDimensions(file);
    if (dimensions.width < MIN_DIMENSION || dimensions.height < MIN_DIMENSION) {
      setError(`Image must be at least ${MIN_DIMENSION}x${MIN_DIMENSION} pixels`); return;
    }
    const base64 = await fileToBase64(file);
    setCroppingImage({ id: generateId(), file, preview: base64 });
  }, [images.length, maxImages]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled) return;
    const file = e.dataTransfer.files[0];
    if (file) validateAndStartCrop(file);
  }, [disabled, validateAndStartCrop]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled && images.length < maxImages) setIsDragOver(true);
  }, [disabled, images.length, maxImages]);

  const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragOver(false); }, []);

  const handleRemoveImage = useCallback((imageId: string) => {
    setImages((prev) => prev.filter((img) => img.id !== imageId));
  }, []);

  const handleDescriptionChange = useCallback((imageId: string, description: string) => {
    setImages((prev) => prev.map((img) => img.id === imageId ? { ...img, data: { ...img.data, description: description.slice(0, 200) } } : img));
  }, []);

  const handleResetCrop = useCallback((imageId: string) => {
    const image = images.find((img) => img.id === imageId);
    if (image) {
      setCroppingImage({ id: imageId, file: image.originalFile, preview: image.originalPreview });
    }
  }, [images]);

  const handleCropApply = useCallback((result: CropResult) => {
    if (!croppingImage) return;
    const { id, file, preview: originalPreview } = croppingImage;
    const mimeType = file.type as 'image/jpeg' | 'image/png';

    // Use auto-detected image type from marketing goal
    const defaultImageType: ImageType = propImageType;
    const defaultRole = getRoleForImageType(defaultImageType);

    const processedImage: ProcessedImage = {
      id,
      data: {
        base64: result.croppedBase64.split(',')[1],
        mimeType,
        fileName: file.name,
        fileSize: result.fileSize,
        role: defaultRole,
        imageType: defaultImageType,
      },
      preview: result.croppedPreview,
      fileName: file.name,
      originalFile: file,
      originalPreview,
      hasBeenCropped: result.hasBeenCropped,
    };

    setImages((prev) => {
      const existingIndex = prev.findIndex((img) => img.id === id);
      if (existingIndex >= 0) {
        // Preserve existing type/role/description when re-cropping
        processedImage.data = { ...processedImage.data, role: prev[existingIndex].data.role, imageType: prev[existingIndex].data.imageType, description: prev[existingIndex].data.description };
        const updated = [...prev];
        updated[existingIndex] = processedImage;
        return updated;
      } else {
        return [...prev, processedImage];
      }
    });
    setCroppingImage(null);
  }, [croppingImage, propImageType]);

  const handleCropSkip = useCallback(() => {
    if (!croppingImage) return;
    const { id, file, preview: originalPreview } = croppingImage;
    const mimeType = file.type as 'image/jpeg' | 'image/png';

    // Use auto-detected image type from marketing goal
    const defaultImageType: ImageType = propImageType;
    const defaultRole = getRoleForImageType(defaultImageType);

    const processedImage: ProcessedImage = {
      id,
      data: {
        base64: originalPreview.split(',')[1],
        mimeType,
        fileName: file.name,
        fileSize: file.size,
        role: defaultRole,
        imageType: defaultImageType,
      },
      preview: originalPreview,
      fileName: file.name,
      originalFile: file,
      originalPreview,
      hasBeenCropped: false,
    };

    setImages((prev) => {
      const existingIndex = prev.findIndex((img) => img.id === id);
      if (existingIndex >= 0) {
        // Preserve existing type/role/description when re-cropping
        processedImage.data = { ...processedImage.data, role: prev[existingIndex].data.role, imageType: prev[existingIndex].data.imageType, description: prev[existingIndex].data.description };
        const updated = [...prev];
        updated[existingIndex] = processedImage;
        return updated;
      } else {
        return [...prev, processedImage];
      }
    });
    setCroppingImage(null);
  }, [croppingImage, propImageType]);

  const handleCropCancel = useCallback(() => { setCroppingImage(null); }, []);

  if (croppingImage) {
    return (
      <ImageCropperModal
        image={{ preview: croppingImage.preview, fileName: croppingImage.file.name, mimeType: croppingImage.file.type }}
        onApply={handleCropApply}
        onSkip={handleCropSkip}
        onCancel={handleCropCancel}
        disabled={disabled}
      />
    );
  }

  return (
    <div className="space-y-4">
      {images.length > 0 && (
        <div className="space-y-4">
          {images.map((image) => (
            <ImageCard
              key={image.id}
              id={image.id}
              preview={image.preview}
              fileName={image.fileName}
              imageType={image.data.imageType}
              description={image.data.description}
              hasBeenCropped={image.hasBeenCropped}
              onRemove={() => handleRemoveImage(image.id)}
              onDescriptionChange={(desc) => handleDescriptionChange(image.id, desc)}
              onResetCrop={() => handleResetCrop(image.id)}
              disabled={disabled}
            />
          ))}
        </div>
      )}

      {images.length < maxImages && (
        <ImageDropZone
          onFileSelected={validateAndStartCrop}
          disabled={disabled}
          isDragOver={isDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          currentCount={images.length}
          maxCount={maxImages}
        />
      )}

      {error && (
        <div role="alert" aria-live="polite" className="flex items-center gap-2 text-sm text-red-600">
          <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { resolve({ width: img.width, height: img.height }); URL.revokeObjectURL(img.src); };
    img.onerror = () => { reject(new Error('Failed to load image')); URL.revokeObjectURL(img.src); };
    img.src = URL.createObjectURL(file);
  });
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === 'string') resolve(reader.result); else reject(new Error('Failed to read file as base64')); };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
