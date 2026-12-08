'use client';

import { useRef, useCallback } from 'react';

interface ImageDropZoneProps {
  onFileSelected: (file: File) => void;
  disabled?: boolean;
  isDragOver: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  currentCount: number;
  maxCount: number;
}

export function ImageDropZone({
  onFileSelected,
  disabled,
  isDragOver,
  onDragOver,
  onDragLeave,
  onDrop,
  currentCount,
  maxCount,
}: ImageDropZoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClick = useCallback(() => {
    if (!disabled && currentCount < maxCount) {
      fileInputRef.current?.click();
    }
  }, [disabled, currentCount, maxCount]);

  const handleFileSelect = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        onFileSelected(file);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [onFileSelected]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
        e.preventDefault();
        fileInputRef.current?.click();
      }
    },
    [disabled]
  );

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={`Upload image. ${currentCount} of ${maxCount} images uploaded`}
      aria-disabled={disabled}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      className={`relative rounded-lg border-2 border-dashed p-4 text-center transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a] ${
        disabled
          ? 'border-white/10 bg-white/5 cursor-not-allowed opacity-60'
          : isDragOver
            ? 'border-pink-500 bg-pink-500/10'
            : 'border-white/20 bg-white/5 hover:border-white/30 hover:bg-white/10'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png"
        onChange={handleFileSelect}
        disabled={disabled}
        className="hidden"
        aria-hidden="true"
      />
      <div className="space-y-2">
        <div
          className={`mx-auto w-10 h-10 flex items-center justify-center rounded-full ${
            isDragOver ? 'bg-pink-500/20' : 'bg-white/10'
          }`}
          aria-hidden="true"
        >
          <svg
            className={`w-5 h-5 ${isDragOver ? 'text-pink-400' : 'text-gray-500'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </div>
        <div>
          <p className={`text-sm font-medium ${isDragOver ? 'text-pink-400' : 'text-gray-300'}`}>
            {isDragOver ? 'Drop image here' : 'Upload image'}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Drag and drop or click to browse
          </p>
        </div>
        <p className="text-xs text-gray-500">JPG or PNG, max 10MB, min 300x300px</p>
      </div>
    </div>
  );
}
