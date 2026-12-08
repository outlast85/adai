import { z } from 'zod';

// Conversation stages matching the workflow
export const ConversationStageSchema = z.enum([
  'discovery',
  'brief-review',
  'image-upload',
  'scenario-generation',
  'scenario-selection',
  'production-generation',
  'complete',
]);

// Data collected during discovery
export const DiscoveryDataSchema = z.object({
  marketingGoal: z.string().optional(),
  brandName: z.string().optional(),
  product: z.string().optional(),
  industry: z.string().optional(),
  targetAudience: z.string().optional(),
  platform: z.string().optional(),
  tone: z.string().optional(),
  additionalNotes: z.string().optional(),
});

// Creative Brief compiled from discovery
export const CreativeBriefSchema = z.object({
  marketingGoal: z.string().min(1, 'Marketing goal is required'),
  brandName: z.string().min(1, 'Brand name is required'),
  product: z.string().min(1, 'Product is required'),
  industry: z.string().min(1, 'Industry is required'),
  targetAudience: z.string().min(1, 'Target audience is required'),
  platform: z.string().min(1, 'Platform is required'),
  tone: z.string().min(1, 'Tone is required'),
  additionalNotes: z.string().optional(),
});

// Individual scenario from Bisli (single-scene format)
export const ScenarioSchema = z.object({
  id: z.string().min(1, 'Scenario ID is required'),
  title: z.string().min(1, 'Title is required'),
  conceptOverview: z.string().min(1, 'Concept overview is required'),
  hook: z.string().min(1, 'Hook is required'),
  sceneDescription: z.string().min(1, 'Scene description is required'),
  onScreenText: z.string().min(1, 'On-screen text is required'),
  spokenLine: z.string().min(1, 'Spoken line is required'),
  cta: z.string().min(1, 'CTA is required'),
  platformNotes: z.string().min(1, 'Platform notes are required'),
});

// Array of 3 scenarios response
export const ScenariosResponseSchema = z
  .array(ScenarioSchema)
  .length(3, 'Must return exactly 3 scenarios');

// Chat message
export const MessageSchema = z.object({
  id: z.string().min(1, 'Message ID is required'),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  timestamp: z.coerce.date(),
});

// Button choices for hybrid UI
export const StructuredChoiceSchema = z.object({
  id: z.string().min(1, 'Choice ID is required'),
  label: z.string().min(1, 'Label is required'),
  value: z.string().min(1, 'Value is required'),
});

// Video generation types
export const VideoStatusSchema = z.enum([
  'idle',
  'queued',
  'processing',
  'uploading',
  'completed',
  'failed',
]);

export const VideoJobSchema = z.object({
  id: z.string().min(1, 'Job ID is required'),
  klingJobId: z.string().min(1, 'Kling job ID is required'),
  prompt: z.string().min(1, 'Prompt is required'),
  status: VideoStatusSchema,
  progress: z.number().min(0).max(100).optional(),
  errorMessage: z.string().optional(),
});

export const GeneratedVideoSchema = z.object({
  videoId: z.string().min(1, 'Video ID is required'),
  playbackUrl: z.string().url('Playback URL must be a valid URL'),
  hlsUrl: z.string().url('HLS URL must be a valid URL'),
  thumbnailUrl: z.string().url('Thumbnail URL must be a valid URL').or(z.literal('')),
});

// Scene marker for timeline display
export const SceneMarkerSchema = z.object({
  sceneNumber: z.number(),
  startSeconds: z.number(),
  endSeconds: z.number(),
  label: z.string().optional(),
});

// Video with audio composition result
export const VideoWithAudioSchema = GeneratedVideoSchema.extend({
  narrationDataUrl: z.string().optional(),
  musicUrl: z.string().optional(),
  musicVolume: z.number().min(0).max(1).optional(),
  sceneMarkers: z.array(SceneMarkerSchema).optional(),
});

// Image role for Kling Omni-Video API
export const ImageRoleSchema = z.enum(['reference', 'first_frame', 'end_frame']);

// Camera control presets for Kling AI
export const CameraControlPresetSchema = z.enum([
  'none',              // No camera movement
  'down_back',         // Camera descends and moves backward
  'forward_up',        // Camera moves forward and tilts up
  'right_turn_forward', // Rotate right and move forward
  'left_turn_forward',  // Rotate left and move forward
]);

// Advanced camera control settings
export const AdvancedCameraControlSchema = z.object({
  horizontal: z.number().min(-10).max(10).optional(), // Left/right movement
  vertical: z.number().min(-10).max(10).optional(),   // Up/down movement
  pan: z.number().min(-10).max(10).optional(),        // Rotate camera left/right
  tilt: z.number().min(-10).max(10).optional(),       // Rotate camera up/down
  roll: z.number().min(-10).max(10).optional(),       // Rotate clockwise/counter
  zoom: z.number().min(-10).max(10).optional(),       // Zoom in/out
});

// Image type categories for video generation
// - Product: Featured from video START (first_frame role)
// - Logo: Incorporated LATER in video (end_frame role)
export const ImageTypeSchema = z.enum([
  'product',      // Product photo - featured from video start
  'logo',         // Brand logo - incorporated at video end
]);

// Image upload for video generation
export const ImageUploadSchema = z.object({
  base64: z.string().min(1, 'Base64 data is required'),
  mimeType: z.enum(['image/jpeg', 'image/png']),
  fileName: z.string().min(1, 'File name is required'),
  fileSize: z.number().max(10 * 1024 * 1024, 'File size must be 10MB or less'),
  role: ImageRoleSchema.optional().default('reference'),
  imageType: ImageTypeSchema.optional().default('product'),
  description: z.string().max(200, 'Description must be 200 characters or less').optional(),
});

export const VideoGenerationOptionsSchema = z.object({
  duration: z.union([z.literal(5), z.literal(10), z.literal(20), z.literal(30)]).optional(),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).optional(),
  images: z.array(ImageUploadSchema).max(1).optional(),
  negativePrompt: z.string().max(1000).optional(),
  cfgScale: z.number().min(0).max(1).optional(),
  cameraControl: CameraControlPresetSchema.optional(),
  advancedCameraControl: AdvancedCameraControlSchema.optional(),
});

// Production prompt result from Carmen agent (single-scene)
export const ProductionPromptResultSchema = z.object({
  prompt: z.string().min(1).max(1700),
  negativePrompt: z.string().max(1000).optional(),
});

// ================================
// Audio Configuration (kept for single-scene TTS/music)
// ================================

// Music style options for background audio
export const MusicStyleSchema = z.enum([
  'upbeat',
  'dramatic',
  'calm',
  'corporate',
  'energetic',
  'emotional',
  'none',
]);

// TTS voice options (OpenAI TTS voices)
export const TTSVoiceSchema = z.enum([
  'alloy',
  'echo',
  'fable',
  'onyx',
  'nova',
  'shimmer',
]);

// Audio configuration for video production
export const AudioConfigSchema = z.object({
  ttsEnabled: z.boolean().default(true),
  voice: TTSVoiceSchema.default('alloy'),
  voiceSpeed: z.number().min(0.25).max(4.0).default(1.0),
  musicEnabled: z.boolean().default(false),
  musicTrackId: z.string().optional(),
  musicVolume: z.number().min(0).max(1).default(0.3),
});

// Inferred TypeScript types from schemas
export type ConversationStage = z.infer<typeof ConversationStageSchema>;
export type DiscoveryData = z.infer<typeof DiscoveryDataSchema>;
export type CreativeBrief = z.infer<typeof CreativeBriefSchema>;
export type Scenario = z.infer<typeof ScenarioSchema>;
export type ScenariosResponse = z.infer<typeof ScenariosResponseSchema>;
export type Message = z.infer<typeof MessageSchema>;
export type StructuredChoice = z.infer<typeof StructuredChoiceSchema>;
export type VideoStatus = z.infer<typeof VideoStatusSchema>;
export type VideoJob = z.infer<typeof VideoJobSchema>;
export type GeneratedVideo = z.infer<typeof GeneratedVideoSchema>;
export type SceneMarker = z.infer<typeof SceneMarkerSchema>;
export type VideoWithAudio = z.infer<typeof VideoWithAudioSchema>;
export type VideoGenerationOptions = z.infer<typeof VideoGenerationOptionsSchema>;
export type ImageRole = z.infer<typeof ImageRoleSchema>;
export type ImageType = z.infer<typeof ImageTypeSchema>;
export type ImageUpload = z.infer<typeof ImageUploadSchema>;
export type ProductionPromptResult = z.infer<typeof ProductionPromptResultSchema>;
export type CameraControlPreset = z.infer<typeof CameraControlPresetSchema>;
export type AdvancedCameraControl = z.infer<typeof AdvancedCameraControlSchema>;

// Audio types (kept for single-scene TTS/music)
export type MusicStyle = z.infer<typeof MusicStyleSchema>;
export type TTSVoice = z.infer<typeof TTSVoiceSchema>;
export type AudioConfig = z.infer<typeof AudioConfigSchema>;

// ================================
// Beats (Dani Agent)
// ================================

// Individual beat in a scenario storyboard
export const BeatSchema = z.object({
  beatNumber: z.number().min(1),
  timestamp: z.string().min(1, 'Timestamp is required'),
  visualDescription: z.string().min(1, 'Visual description is required'),
  imagePrompt: z.string().min(1, 'Image prompt is required'),
  cameraAngle: z.string().min(1, 'Camera angle is required'),
  mood: z.string().min(1, 'Mood is required'),
  keyElements: z.array(z.string()).min(1, 'At least one key element is required'),
  images: z.array(z.string().url()).optional(),
  selectedImage: z.number().min(0).max(0).optional(),
});

// Complete beats response from Dani agent
export const BeatsResponseSchema = z.object({
  scenarioId: z.string().min(1, 'Scenario ID is required'),
  beats: z.array(BeatSchema).min(1, 'At least one beat is required'),
  styleNotes: z.string().min(1, 'Style notes are required'),
});

// Beat types
export type Beat = z.infer<typeof BeatSchema>;
export type BeatsResponse = z.infer<typeof BeatsResponseSchema>;

// ================================
// Multi-Shot Video Generation
// ================================

// Multi-shot generation stages
export const MultiShotStageSchema = z.enum([
  'idle',
  'generating_images',
  'generating_videos',
  'generating_audio',  // TTS narration generation
  'mixing_audio',      // FFmpeg audio mixing
  'stitching',
  'completed',
  'failed',
]);

// Individual shot status in multi-shot generation
export const ShotStatusSchema = z.object({
  shotNumber: z.number().min(1).max(4),
  beatNumber: z.number().min(1),
  // Image generation
  imageStatus: z.enum(['pending', 'generating', 'completed', 'failed']),
  imageUrl: z.string().optional(),
  imageError: z.string().optional(),
  // Video generation
  videoStatus: z.enum(['pending', 'generating', 'completed', 'failed']),
  videoJobId: z.string().optional(),
  videoUrl: z.string().optional(),
  videoProgress: z.number().min(0).max(100).default(0),
  videoError: z.string().optional(),
  // Carmen prompt for this shot
  prompt: z.string().optional(),
});

// Audio mix configuration for multi-shot export
export const AudioMixConfigSchema = z.object({
  ttsEnabled: z.boolean().default(true),
  voice: TTSVoiceSchema.default('alloy'),
  voiceSpeed: z.number().min(0.25).max(4.0).default(1.0),
  musicEnabled: z.boolean().default(false),
  musicTrackId: z.string().optional(),
  musicVolume: z.number().min(0).max(1).default(0.3), // Background music volume (0-1)
  narrationVolume: z.number().min(0).max(1).default(1.0), // TTS narration volume (0-1)
});

// Transition types for multi-shot video stitching
export const TransitionTypeSchema = z.enum([
  'fade',       // Cross-fade (default)
  'cut',        // Hard cut (no transition)
  'dissolve',   // Cross-dissolve
  'wipeleft',   // Wipe from right to left
  'wiperight',  // Wipe from left to right
  'slideup',    // Slide up transition
  'slidedown',  // Slide down transition
]);

// Multi-shot job configuration
// Image provider types for multi-shot mode
export const ImageProviderTypeSchema = z.enum(['fal', 'higgsfield']);
export const FalModelSchema = z.enum(['nano-banana-pro', 'flux-dev', 'flux-pro', 'flux-schnell']);
export const HiggsFieldModelSchema = z.enum(['kling-3.0', 'nano', 'banana-pro']);
export const ImageModelSchema = z.union([FalModelSchema, HiggsFieldModelSchema]);

export const MultiShotConfigSchema = z.object({
  enabled: z.boolean().default(false),
  shotCount: z.number().min(2).max(4).default(3),
  shotDuration: z.number().min(2).max(5).default(3), // Default duration per shot in seconds
  shotDurations: z.array(z.number().min(2).max(5)).optional(), // Per-shot durations (overrides shotDuration)
  transitionType: TransitionTypeSchema.default('fade'), // Transition effect between shots
  transitionDuration: z.number().min(0).max(1.5).default(0.5), // Transition duration (0 for cut)
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).default('9:16'),
  // Visual consistency
  seed: z.number().optional(), // Shared seed for Flux image generation
  // Image generation provider/model
  imageProvider: ImageProviderTypeSchema.optional(), // Which API to use (fal or higgsfield)
  imageModel: ImageModelSchema.optional(), // Which model to use
  // Audio configuration for export
  audioConfig: AudioMixConfigSchema.optional(),
});

// Multi-shot job state
export const MultiShotJobSchema = z.object({
  id: z.string(),
  stage: MultiShotStageSchema,
  config: MultiShotConfigSchema,
  shots: z.array(ShotStatusSchema),
  // Overall progress (0-100)
  progress: z.number().min(0).max(100).default(0),
  // Final stitched video (without audio)
  stitchedVideoUrl: z.string().optional(),
  // Final video with audio (export)
  finalVideoUrl: z.string().optional(),
  // Audio assets
  ttsAudioUrl: z.string().optional(),
  musicAudioUrl: z.string().optional(),
  // Errors
  error: z.string().optional(),
  // Timestamps
  createdAt: z.coerce.date(),
  completedAt: z.coerce.date().optional(),
});

// Multi-shot Carmen prompt result (one per shot)
export const MultiShotPromptSchema = z.object({
  shotNumber: z.number().min(1),
  prompt: z.string().min(1).max(800),
  transitionHint: z.string().optional(), // e.g., "crossfade", "cut"
});

// Multi-shot Carmen response
export const MultiShotPromptsResponseSchema = z.object({
  shots: z.array(MultiShotPromptSchema).min(2).max(4),
  styleNotes: z.string().optional(),
});

// Multi-shot types
export type MultiShotStage = z.infer<typeof MultiShotStageSchema>;
export type ShotStatus = z.infer<typeof ShotStatusSchema>;
export type AudioMixConfig = z.infer<typeof AudioMixConfigSchema>;
export type TransitionType = z.infer<typeof TransitionTypeSchema>;
export type ImageProviderType = z.infer<typeof ImageProviderTypeSchema>;
export type FalModel = z.infer<typeof FalModelSchema>;
export type HiggsFieldModel = z.infer<typeof HiggsFieldModelSchema>;
export type ImageModel = z.infer<typeof ImageModelSchema>;
export type MultiShotConfig = z.infer<typeof MultiShotConfigSchema>;
export type MultiShotJob = z.infer<typeof MultiShotJobSchema>;
export type MultiShotPrompt = z.infer<typeof MultiShotPromptSchema>;
export type MultiShotPromptsResponse = z.infer<typeof MultiShotPromptsResponseSchema>;

// ================================
// API Request Schemas
// ================================

// Image context shared across AI service requests
export const ImageContextSchema = z.object({
  count: z.number().int().min(0).max(4),
  roles: z.array(ImageRoleSchema),
  images: z.array(z.object({
    role: ImageRoleSchema,
    imageType: ImageTypeSchema,
    description: z.string().max(500).optional(),
    base64: z.string().optional(),
  })).optional(),
});

// POST /api/scenarios
export const GenerateScenariosRequestSchema = z.object({
  creativeBrief: CreativeBriefSchema,
  feedback: z.string().max(2000).optional(),
  previousScenarios: z.array(ScenarioSchema).optional(),
  imageContext: ImageContextSchema.optional(),
});

// POST /api/beats
export const GenerateBeatsRequestSchema = z.object({
  scenario: ScenarioSchema,
  imageContext: ImageContextSchema.optional(),
});

// POST /api/production
export const GenerateProductionRequestSchema = z.object({
  scenario: ScenarioSchema,
  creativeBrief: CreativeBriefSchema,
  imageContext: ImageContextSchema.optional(),
});

// POST /api/video/generate
export const GenerateVideoRequestSchema = z.object({
  prompt: z.string().min(1, 'Prompt is required').max(2500),
  options: z.object({
    duration: z.union([z.literal(5), z.literal(10), z.literal(20), z.literal(30)]).optional(),
    aspectRatio: z.enum(['16:9', '9:16', '1:1']).optional(),
    negativePrompt: z.string().max(1000).optional(),
    cfgScale: z.number().min(0).max(1).optional(),
    images: z.array(ImageUploadSchema).max(4).optional(),
    cameraControl: CameraControlPresetSchema.optional(),
    advancedCameraControl: AdvancedCameraControlSchema.optional(),
  }).optional(),
});

// POST /api/beats/images
export const GenerateBeatImagesRequestSchema = z.object({
  prompt: z.string().min(1, 'Image prompt is required').max(2000),
  beatNumber: z.number().int().min(1).max(4),
  referenceImage: z.object({
    base64: z.string().min(1),
    mimeType: z.enum(['image/jpeg', 'image/png']),
    description: z.string().max(500).optional(),
  }).optional(),
  previousBeatImage: z.string().optional(),
  style: z.enum(['cinematic', 'lifestyle', 'commercial']).optional(),
  provider: z.enum(['fal', 'higgsfield', 'kling']).optional(),
  model: ImageModelSchema.optional(),
  seed: z.number().optional(),
});

// POST /api/multishot/generate
export const MultishotGenerateRequestSchema = z.object({
  shotNumber: z.number().int().min(1).max(4),
  prompt: z.string().min(1, 'Prompt is required').max(2500),
  imageUrl: z.string().optional(),
  duration: z.number().min(2).max(30).optional(),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).optional(),
});

// POST /api/multishot/images
export const MultishotImagesRequestSchema = z.object({
  prompt: z.string().min(1, 'Prompt is required').max(2000),
  style: z.enum(['cinematic', 'lifestyle', 'commercial']),
  seed: z.number().optional(),
  shotNumber: z.number().int().min(1).max(4),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).optional(),
  provider: ImageProviderTypeSchema.optional(),
  model: ImageModelSchema.optional(),
});

// POST /api/multishot/prompts
export const MultishotPromptsRequestSchema = z.object({
  shots: z.array(z.object({
    shotNumber: z.number().int().min(1),
    imageUrl: z.string().optional(),
    beatPrompt: z.string().optional(),
  })).min(2).max(4),
  creativeBrief: CreativeBriefSchema,
  style: z.string().min(1),
});

// POST /api/multishot/stitch
export const MultishotStitchRequestSchema = z.object({
  videoUrls: z.array(z.string().url()).min(2).max(4),
  clipDurations: z.array(z.number().min(1)).optional(),
  crossfadeDuration: z.number().min(0).max(2).optional(),
});

// Request types
export type ImageContext = z.infer<typeof ImageContextSchema>;
export type GenerateScenariosRequest = z.infer<typeof GenerateScenariosRequestSchema>;
export type GenerateBeatsRequest = z.infer<typeof GenerateBeatsRequestSchema>;
export type GenerateProductionRequest = z.infer<typeof GenerateProductionRequestSchema>;
export type GenerateVideoRequest = z.infer<typeof GenerateVideoRequestSchema>;
export type GenerateBeatImagesRequest = z.infer<typeof GenerateBeatImagesRequestSchema>;
export type MultishotGenerateRequest = z.infer<typeof MultishotGenerateRequestSchema>;
export type MultishotImagesRequest = z.infer<typeof MultishotImagesRequestSchema>;
export type MultishotPromptsRequest = z.infer<typeof MultishotPromptsRequestSchema>;
export type MultishotStitchRequest = z.infer<typeof MultishotStitchRequestSchema>;
