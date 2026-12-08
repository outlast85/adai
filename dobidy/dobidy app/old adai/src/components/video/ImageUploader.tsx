'use client';

import { useState, useRef, useCallback } from 'react';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import type { ImageUpload, ImageRole } from '@/lib/types';

interface ImageUploaderProps {
  onImagesChange: (images: ImageUpload[]) => void;
  disabled?: boolean;
  maxImages?: number;
}

// Internal type for tracking images with their processing state
interface ProcessedImage {
  id: string;
  data: ImageUpload;
  preview: string;
  fileName: string;
  originalFile: File;
  originalPreview: string;
  hasBeenCropped: boolean;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MIN_DIMENSION = 300;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png'];
const DEFAULT_MAX_IMAGES = 4;

type AspectRatioOption = 'free' | '1:1' | '16:9' | '9:16';

const ASPECT_RATIOS: { value: AspectRatioOption; label: string; ratio: number | undefined }[] = [
  { value: 'free', label: 'Free', ratio: undefined },
  { value: '1:1', label: '1:1', ratio: 1 },
  { value: '16:9', label: '16:9', ratio: 16 / 9 },
  { value: '9:16', label: '9:16', ratio: 9 / 16 },
];

const IMAGE_ROLES: { value: ImageRole; label: string; description: string }[] = [
  { value: 'reference', label: 'Reference', description: 'General reference for the AI' },
  { value: 'first_frame', label: 'First Frame', description: 'Use as the starting frame' },
  { value: 'end_frame', label: 'End Frame', description: 'Use as the ending frame' },
];

export function ImageUploader({ onImagesChange, disabled, maxImages = DEFAULT_MAX_IMAGES }: ImageUploaderProps) {
  // All uploaded images
  const [images, setImages] = useState<ProcessedImage[]>([]);

  // Cropping state - for the image currently being cropped
  const [croppingImage, setCroppingImage] = useState<{
    id: string;
    file: File;
    preview: string;
  } | null>(null);
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [selectedAspectRatio, setSelectedAspectRatio] = useState<AspectRatioOption>('free');

  // Validation error state
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Validation helpers
  const hasFirstFrame = useCallback(() => {
    return images.some(img => img.data.role === 'first_frame');
  }, [images]);

  const hasEndFrame = useCallback(() => {
    return images.some(img => img.data.role === 'end_frame');
  }, [images]);

  const validateRoleChange = useCallback((imageId: string, newRole: ImageRole): string | null => {
    if (newRole === 'first_frame') {
      const existingFirstFrame = images.find(img => img.data.role === 'first_frame' && img.id !== imageId);
      if (existingFirstFrame) {
        return 'Only one image can be the first frame';
      }
    }
    if (newRole === 'end_frame') {
      const existingEndFrame = images.find(img => img.data.role === 'end_frame' && img.id !== imageId);
      if (existingEndFrame) {
        return 'Only one image can be the end frame';
      }
      // Check if first_frame exists (either already set or being set on another image)
      const hasFirst = images.some(img => img.data.role === 'first_frame');
      if (!hasFirst) {
        return 'End frame requires a first frame image';
      }
    }
    return null;
  }, [images]);

  // Notify parent of image changes
  const notifyChange = useCallback((updatedImages: ProcessedImage[]) => {
    onImagesChange(updatedImages.map(img => img.data));
  }, [onImagesChange]);

  const validateAndStartCrop = useCallback(
    async (file: File) => {
      setError(null);

      // Check max images
      if (images.length >= maxImages) {
        setError(`Maximum ${maxImages} images allowed`);
        return;
      }

      // Validate file type
      if (!ACCEPTED_TYPES.includes(file.type)) {
        setError('Only JPG and PNG images are accepted');
        return;
      }

      // Validate file size
      if (file.size > MAX_FILE_SIZE) {
        setError('File size must be 10MB or less');
        return;
      }

      // Validate dimensions
      const dimensions = await getImageDimensions(file);
      if (dimensions.width < MIN_DIMENSION || dimensions.height < MIN_DIMENSION) {
        setError(`Image must be at least ${MIN_DIMENSION}x${MIN_DIMENSION} pixels`);
        return;
      }

      // Convert to base64
      const base64 = await fileToBase64(file);

      // Start cropping
      const id = crypto.randomUUID();
      setCroppingImage({ id, file, preview: base64 });
      setCrop(undefined);
      setCompletedCrop(undefined);
      setSelectedAspectRatio('free');
    },
    [images.length, maxImages]
  );

  const handleFileSelect = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        validateAndStartCrop(file);
      }
      // Reset input so same file can be selected again
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [validateAndStartCrop]
  );

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragOver(false);

      if (disabled) return;

      const file = event.dataTransfer.files[0];
      if (file) {
        validateAndStartCrop(file);
      }
    },
    [disabled, validateAndStartCrop]
  );

  const handleDragOver = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (!disabled && images.length < maxImages) {
        setIsDragOver(true);
      }
    },
    [disabled, images.length, maxImages]
  );

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleClick = useCallback(() => {
    if (!disabled && images.length < maxImages) {
      fileInputRef.current?.click();
    }
  }, [disabled, images.length, maxImages]);

  // Remove a specific image
  const handleRemoveImage = useCallback((imageId: string) => {
    setImages(prev => {
      const updated = prev.filter(img => img.id !== imageId);

      // If removing a first_frame, also check for orphaned end_frame
      const removedImage = prev.find(img => img.id === imageId);
      if (removedImage?.data.role === 'first_frame') {
        // Reset any end_frame to reference
        const withResetEndFrame = updated.map(img => {
          if (img.data.role === 'end_frame') {
            return {
              ...img,
              data: { ...img.data, role: 'reference' as ImageRole }
            };
          }
          return img;
        });
        notifyChange(withResetEndFrame);
        return withResetEndFrame;
      }

      notifyChange(updated);
      return updated;
    });
  }, [notifyChange]);

  // Handle role change for an image
  const handleRoleChange = useCallback((imageId: string, newRole: ImageRole) => {
    const validationError = validateRoleChange(imageId, newRole);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);

    setImages(prev => {
      const updated = prev.map(img => {
        if (img.id === imageId) {
          return {
            ...img,
            data: { ...img.data, role: newRole }
          };
        }
        return img;
      });
      notifyChange(updated);
      return updated;
    });
  }, [validateRoleChange, notifyChange]);

  // Reset crop for a specific image
  const handleResetCrop = useCallback((imageId: string) => {
    const image = images.find(img => img.id === imageId);
    if (image) {
      setCroppingImage({
        id: imageId,
        file: image.originalFile,
        preview: image.originalPreview,
      });
      setCrop(undefined);
      setCompletedCrop(undefined);
      setSelectedAspectRatio('free');
    }
  }, [images]);

  // When image loads in crop view, set initial crop
  const onImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const { width, height } = e.currentTarget;
      const aspectRatio = ASPECT_RATIOS.find((r) => r.value === selectedAspectRatio)?.ratio;

      let initialCrop: Crop;
      if (aspectRatio) {
        initialCrop = centerCrop(
          makeAspectCrop(
            { unit: '%', width: 80 },
            aspectRatio,
            width,
            height
          ),
          width,
          height
        );
      } else {
        initialCrop = centerCrop(
          { unit: '%', width: 80, height: 80 },
          width,
          height
        );
      }
      setCrop(initialCrop);
    },
    [selectedAspectRatio]
  );

  // Handle aspect ratio change
  const handleAspectRatioChange = useCallback((ratio: AspectRatioOption) => {
    setSelectedAspectRatio(ratio);
    const aspectRatio = ASPECT_RATIOS.find((r) => r.value === ratio)?.ratio;

    if (imageRef.current && aspectRatio) {
      const { width, height } = imageRef.current;
      const newCrop = centerCrop(
        makeAspectCrop(
          { unit: '%', width: 80 },
          aspectRatio,
          width,
          height
        ),
        width,
        height
      );
      setCrop(newCrop);
    } else if (!aspectRatio) {
      setCrop((prev) => (prev ? { ...prev } : undefined));
    }
  }, []);

  // Apply crop and add/update image
  const applyCrop = useCallback(async () => {
    if (!croppingImage) return;

    const { id, file, preview: originalPreview } = croppingImage;
    let finalBase64 = originalPreview;
    let finalPreview = originalPreview;
    let hasBeenCropped = false;
    let fileSize = file.size;

    // If crop was made, apply it
    if (completedCrop && imageRef.current) {
      const image = imageRef.current;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const scaleX = image.naturalWidth / image.width;
      const scaleY = image.naturalHeight / image.height;

      const pixelCrop = {
        x: completedCrop.x * scaleX,
        y: completedCrop.y * scaleY,
        width: completedCrop.width * scaleX,
        height: completedCrop.height * scaleY,
      };

      canvas.width = pixelCrop.width;
      canvas.height = pixelCrop.height;

      ctx.drawImage(
        image,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        pixelCrop.width,
        pixelCrop.height
      );

      const mimeType = file.type as 'image/jpeg' | 'image/png';
      const croppedDataUrl = canvas.toDataURL(mimeType, 0.92);
      finalBase64 = croppedDataUrl;
      finalPreview = croppedDataUrl;
      hasBeenCropped = true;
      fileSize = Math.ceil((croppedDataUrl.split(',')[1].length * 3) / 4);
    }

    const base64Data = finalBase64.split(',')[1];
    const mimeType = file.type as 'image/jpeg' | 'image/png';

    const processedImage: ProcessedImage = {
      id,
      data: {
        base64: base64Data,
        mimeType,
        fileName: file.name,
        fileSize,
        role: 'reference' as ImageRole,
      },
      preview: finalPreview,
      fileName: file.name,
      originalFile: file,
      originalPreview,
      hasBeenCropped,
    };

    setImages(prev => {
      // Check if this is an update to an existing image
      const existingIndex = prev.findIndex(img => img.id === id);
      let updated: ProcessedImage[];
      if (existingIndex >= 0) {
        // Keep the existing role when re-cropping
        processedImage.data.role = prev[existingIndex].data.role;
        updated = [...prev];
        updated[existingIndex] = processedImage;
      } else {
        updated = [...prev, processedImage];
      }
      notifyChange(updated);
      return updated;
    });

    setCroppingImage(null);
  }, [croppingImage, completedCrop, notifyChange]);

  // Skip crop and use original image
  const skipCrop = useCallback(() => {
    if (!croppingImage) return;

    const { id, file, preview: originalPreview } = croppingImage;
    const base64Data = originalPreview.split(',')[1];
    const mimeType = file.type as 'image/jpeg' | 'image/png';

    const processedImage: ProcessedImage = {
      id,
      data: {
        base64: base64Data,
        mimeType,
        fileName: file.name,
        fileSize: file.size,
        role: 'reference' as ImageRole,
      },
      preview: originalPreview,
      fileName: file.name,
      originalFile: file,
      originalPreview,
      hasBeenCropped: false,
    };

    setImages(prev => {
      const existingIndex = prev.findIndex(img => img.id === id);
      let updated: ProcessedImage[];
      if (existingIndex >= 0) {
        processedImage.data.role = prev[existingIndex].data.role;
        updated = [...prev];
        updated[existingIndex] = processedImage;
      } else {
        updated = [...prev, processedImage];
      }
      notifyChange(updated);
      return updated;
    });

    setCroppingImage(null);
  }, [croppingImage, notifyChange]);

  // Cancel cropping
  const cancelCrop = useCallback(() => {
    setCroppingImage(null);
    setCrop(undefined);
    setCompletedCrop(undefined);
  }, []);

  // If in cropping mode, show crop UI
  if (croppingImage) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-gray-700">Crop Image</p>
          <div className="flex gap-1">
            {ASPECT_RATIOS.map((ratio) => (
              <button
                key={ratio.value}
                onClick={() => handleAspectRatioChange(ratio.value)}
                disabled={disabled}
                className={`px-2 py-1 text-xs rounded transition-colors ${
                  selectedAspectRatio === ratio.value
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {ratio.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative rounded-lg overflow-hidden border border-gray-200 bg-gray-100">
          <ReactCrop
            crop={crop}
            onChange={(c) => setCrop(c)}
            onComplete={(c) => setCompletedCrop(c)}
            aspect={ASPECT_RATIOS.find((r) => r.value === selectedAspectRatio)?.ratio}
            minWidth={50}
            minHeight={50}
            disabled={disabled}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Required for canvas cropping */}
            <img
              ref={imageRef}
              src={croppingImage.preview}
              alt={croppingImage.file.name}
              onLoad={onImageLoad}
              className="max-h-80 w-auto mx-auto"
              crossOrigin="anonymous"
            />
          </ReactCrop>
        </div>

        <div className="flex gap-2">
          <button
            onClick={applyCrop}
            disabled={disabled}
            className={`flex-1 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              disabled
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-purple-600 text-white hover:bg-purple-700'
            }`}
          >
            Apply Crop
          </button>
          <button
            onClick={skipCrop}
            disabled={disabled}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              disabled
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Skip
          </button>
          <button
            onClick={cancelCrop}
            disabled={disabled}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              disabled
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-red-100 text-red-600 hover:bg-red-200'
            }`}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  // Show uploaded images grid + upload zone
  return (
    <div className="space-y-4">
      {/* Images grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {images.map((image) => (
            <div key={image.id} className="space-y-2">
              <div className="relative rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                {/* eslint-disable-next-line @next/next/no-img-element -- Required for canvas cropping */}
                <img
                  src={image.preview}
                  alt={image.fileName}
                  className="w-full h-32 object-contain bg-gray-100"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                  <p className="text-white text-xs truncate">{image.fileName}</p>
                </div>
                {!disabled && (
                  <div className="absolute top-1 right-1 flex gap-1">
                    <button
                      onClick={() => handleResetCrop(image.id)}
                      className="w-6 h-6 flex items-center justify-center bg-blue-500 hover:bg-blue-600 text-white rounded-full shadow-lg transition-colors"
                      aria-label="Edit crop"
                      title={image.hasBeenCropped ? "Reset crop" : "Crop image"}
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        {image.hasBeenCropped ? (
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                          />
                        ) : (
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                          />
                        )}
                      </svg>
                    </button>
                    <button
                      onClick={() => handleRemoveImage(image.id)}
                      className="w-6 h-6 flex items-center justify-center bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg transition-colors"
                      aria-label="Remove image"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              {/* Role selector for this image */}
              <div className="flex gap-1">
                {IMAGE_ROLES.map((role) => {
                  // Disable options based on validation rules
                  let isDisabled = disabled;
                  if (!isDisabled && role.value === 'first_frame') {
                    isDisabled = hasFirstFrame() && image.data.role !== 'first_frame';
                  }
                  if (!isDisabled && role.value === 'end_frame') {
                    isDisabled = (hasEndFrame() && image.data.role !== 'end_frame') || !hasFirstFrame();
                  }

                  return (
                    <button
                      key={role.value}
                      onClick={() => handleRoleChange(image.id, role.value)}
                      disabled={isDisabled}
                      title={role.description}
                      className={`flex-1 px-2 py-1 text-xs rounded transition-colors ${
                        image.data.role === role.value
                          ? 'bg-purple-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      } ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {role.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload zone - shown if under max images */}
      {images.length < maxImages && (
        <div
          onClick={handleClick}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`
            relative rounded-lg border-2 border-dashed p-4 text-center transition-all cursor-pointer
            ${
              disabled
                ? 'border-gray-200 bg-gray-50 cursor-not-allowed opacity-60'
                : isDragOver
                  ? 'border-purple-500 bg-purple-50'
                  : 'border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100'
            }
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png"
            onChange={handleFileSelect}
            disabled={disabled}
            className="hidden"
          />

          <div className="space-y-2">
            <div
              className={`mx-auto w-10 h-10 flex items-center justify-center rounded-full ${
                isDragOver ? 'bg-purple-100' : 'bg-gray-100'
              }`}
            >
              <svg
                className={`w-5 h-5 ${isDragOver ? 'text-purple-600' : 'text-gray-400'}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
            </div>

            <div>
              <p className={`text-sm font-medium ${isDragOver ? 'text-purple-700' : 'text-gray-700'}`}>
                {images.length === 0
                  ? (isDragOver ? 'Drop image here' : 'Add image')
                  : `Add another image (${images.length}/${maxImages})`
                }
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {images.length === 0 ? 'Drag and drop or click to browse' : 'Click or drag to add'}
              </p>
            </div>

            <p className="text-xs text-gray-400">JPG or PNG, max 10MB, min 300x300px</p>
          </div>
        </div>
      )}

      {/* Validation info */}
      {images.length > 0 && (
        <div className="text-xs text-gray-500">
          {hasFirstFrame() && !hasEndFrame() && (
            <p>You can now add an end frame image if desired.</p>
          )}
          {!hasFirstFrame() && images.some(img => img.data.role === 'reference') && (
            <p>Set an image as &quot;First Frame&quot; to enable end frame selection.</p>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-600">
          <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
              clipRule="evenodd"
            />
          </svg>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

// Helper: Get image dimensions from file
function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.width, height: img.height });
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => {
      reject(new Error('Failed to load image'));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  });
}

// Helper: Convert file to base64
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as base64'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
