'use client';

import { useState } from 'react';
import { useVideoGeneration } from '@/hooks/useVideoGeneration';
import { VideoGenerationButton } from '@/components/video/VideoGenerationButton';
import { GenerationProgress } from '@/components/video/GenerationProgress';
import { VideoPlayer } from '@/components/video/VideoPlayer';
import { VideoErrorBoundary } from '@/components/video/VideoErrorBoundary';
import { ImageUploader } from '@/components/video/ImageUploader';
import type { ImageUpload, ProductionPromptResult } from '@/lib/types';

interface ProductionPromptDisplayProps {
  productionPromptResult: ProductionPromptResult;
  initialImages?: ImageUpload[];
}

export function ProductionPromptDisplay({ productionPromptResult, initialImages = [] }: ProductionPromptDisplayProps) {
  const [copied, setCopied] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<ImageUpload[]>(initialImages);
  const [editedPrompt, setEditedPrompt] = useState(productionPromptResult.prompt);
  const [editedNegativePrompt, setEditedNegativePrompt] = useState(productionPromptResult.negativePrompt || '');
  const [cfgScale, setCfgScale] = useState(0.5);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const {
    status: videoStatus,
    progress: videoProgress,
    result: videoResult,
    error: videoError,
    isGenerating,
    generateVideo,
    cancelGeneration,
    resetVideoState,
  } = useVideoGeneration();

  const promptCharCount = editedPrompt.length;
  const negativeCharCount = editedNegativePrompt.length;
  const maxPromptChars = 1700;
  const maxNegativeChars = 1000;

  const handleCopy = async () => {
    try {
      let textToCopy = `PRODUCTION PROMPT:\n${editedPrompt}`;
      if (editedNegativePrompt) {
        textToCopy += `\n\nNEGATIVE PROMPT:\n${editedNegativePrompt}`;
      }
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const handleDownload = () => {
    let content = `PRODUCTION PROMPT:\n${editedPrompt}`;
    if (editedNegativePrompt) {
      content += `\n\nNEGATIVE PROMPT:\n${editedNegativePrompt}`;
    }
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'video-ad-prompt.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleGenerateVideo = () => {
    generateVideo(editedPrompt, {
      aspectRatio: '9:16',
      duration: 10,
      images: uploadedImages.length > 0 ? uploadedImages : undefined,
      negativePrompt: editedNegativePrompt || undefined,
      cfgScale,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Your Production Prompts</h3>
          <p className="text-sm text-gray-500">Edit and fine-tune before generating your video</p>
        </div>
      </div>

      {/* Production Prompt - Editable Textarea with neutral styling */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="production-prompt" className="text-sm font-medium text-gray-700">
            Production Prompt
          </label>
          <span
            className={`
              px-2 py-1 text-xs font-medium rounded
              ${promptCharCount <= maxPromptChars ? 'bg-gray-100 text-gray-700' : 'bg-red-100 text-red-700'}
            `}
          >
            {promptCharCount}/{maxPromptChars}
          </span>
        </div>
        <textarea
          id="production-prompt"
          value={editedPrompt}
          onChange={(e) => setEditedPrompt(e.target.value)}
          className="w-full h-48 p-4 bg-white border border-gray-300 rounded-lg text-gray-900 text-sm font-mono leading-relaxed resize-y focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          placeholder="Enter your production prompt..."
        />
      </div>

      {/* Negative Prompt - Editable Textarea with red/warning styling */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="negative-prompt" className="text-sm font-medium text-red-700">
            Negative Prompt
            <span className="ml-2 text-xs font-normal text-red-500">(what to avoid)</span>
          </label>
          <span
            className={`
              px-2 py-1 text-xs font-medium rounded
              ${negativeCharCount <= maxNegativeChars ? 'bg-red-50 text-red-700' : 'bg-red-200 text-red-900'}
            `}
          >
            {negativeCharCount}/{maxNegativeChars}
          </span>
        </div>
        <textarea
          id="negative-prompt"
          value={editedNegativePrompt}
          onChange={(e) => setEditedNegativePrompt(e.target.value)}
          className="w-full h-24 p-4 bg-red-50 border border-red-200 rounded-lg text-red-900 text-sm font-mono leading-relaxed resize-y focus:ring-2 focus:ring-red-400 focus:border-red-400 placeholder:text-red-300"
          placeholder="blur, distortion, artifacts, low quality, watermark..."
        />
      </div>

      {/* Advanced Settings - Collapsible */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => setAdvancedOpen(!advancedOpen)}
          className="w-full flex items-center justify-between p-3 text-left hover:bg-gray-50 transition-colors"
        >
          <span className="text-sm font-medium text-gray-700">Advanced Settings</span>
          <svg
            className={`w-5 h-5 text-gray-500 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        {advancedOpen && (
          <div className="p-4 border-t border-gray-200 bg-gray-50">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="cfg-scale" className="text-sm font-medium text-gray-700">
                  CFG Scale
                </label>
                <span className="text-sm font-mono text-gray-600">{cfgScale.toFixed(2)}</span>
              </div>
              <input
                id="cfg-scale"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={cfgScale}
                onChange={(e) => setCfgScale(parseFloat(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
              <p className="mt-1 text-xs text-gray-500">
                Controls how closely the video follows the prompt. Higher = more adherence to prompt.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={handleCopy}
          className={`
            flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors
            ${
              copied
                ? 'bg-green-600 text-white'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }
          `}
        >
          {copied ? (
            <>
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              Copied!
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
              Copy to Clipboard
            </>
          )}
        </button>

        <button
          onClick={handleDownload}
          className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
            />
          </svg>
          Download as .txt
        </button>
      </div>

      {/* Video Generation Section */}
      <div className="border-t border-gray-200 pt-4 mt-4">
        <h4 className="text-md font-medium text-gray-900 mb-3">Generate AI Video</h4>

        {/* Demo Mode Banner */}
        {process.env.NEXT_PUBLIC_USE_MOCK_VIDEOS === 'true' && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
            <div className="flex items-start gap-2">
              <span className="text-yellow-600 text-xl">&#127916;</span>
              <div>
                <p className="text-yellow-800 text-sm font-medium">Demo Mode Active</p>
                <p className="text-yellow-700 text-xs mt-1">
                  Using sample videos for testing. Real video generation is disabled.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Show video player if we have a result */}
        {videoResult && (
          <div className="mb-4">
            <VideoErrorBoundary>
              <VideoPlayer video={videoResult} onClose={resetVideoState} />
            </VideoErrorBoundary>
          </div>
        )}

        {/* Show progress if generating */}
        {isGenerating && (
          <div className="mb-4">
            <GenerationProgress
              status={videoStatus}
              progress={videoProgress}
              error={videoError}
              onCancel={cancelGeneration}
            />
          </div>
        )}

        {/* Show error if failed */}
        {videoStatus === 'failed' && !isGenerating && (
          <div className="mb-4">
            <GenerationProgress
              status={videoStatus}
              progress={videoProgress}
              error={videoError}
            />
          </div>
        )}

        {/* Image Upload Section */}
        {(videoStatus === 'idle' || videoStatus === 'failed') && !videoResult && (
          <div className="mb-4">
            <h5 className="text-sm font-medium text-gray-700 mb-2">Reference Images (Optional)</h5>
            <p className="text-xs text-gray-500 mb-3">
              Upload logo or product photos to include in your video
            </p>

            {/* Show info about pre-uploaded images */}
            {initialImages.length > 0 && uploadedImages.length === initialImages.length && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-3">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span className="text-sm text-green-800">
                    {initialImages.length} image{initialImages.length > 1 ? 's' : ''} from your discovery session will be used
                  </span>
                </div>
              </div>
            )}

            <ImageUploader
              onImagesChange={setUploadedImages}
              disabled={isGenerating}
            />
          </div>
        )}

        {/* Show generate button if idle or failed */}
        {(videoStatus === 'idle' || videoStatus === 'failed') && !videoResult && (
          <VideoGenerationButton
            onClick={handleGenerateVideo}
            disabled={isGenerating}
            isGenerating={isGenerating}
          />
        )}

        {/* Generate another button if completed */}
        {videoResult && (
          <button
            onClick={() => {
              resetVideoState();
              handleGenerateVideo();
            }}
            className="text-sm text-blue-600 hover:text-blue-800 font-medium"
          >
            Generate another video
          </button>
        )}
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="text-sm font-medium text-blue-900 mb-2">Next Steps</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>1. Generate a video using the button above, or copy the prompt</li>
          <li>2. Paste into your AI video tool (Runway, Pika, Sora, etc.) if using manually</li>
          <li>3. Review and download the generated video</li>
          <li>4. Add captions, CTAs, and final edits in post-production</li>
        </ul>
      </div>
    </div>
  );
}
