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
  brandName: z.string().optional(),
  industry: z.string().optional(),
  product: z.string().optional(),
  valueProposition: z.string().optional(),
  targetAudience: z.string().optional(),
  marketingGoal: z.string().optional(),
  platform: z.string().optional(),
  tone: z.string().optional(),
  additionalNotes: z.string().optional(),
});

// Creative Brief compiled from discovery
export const CreativeBriefSchema = z.object({
  brandName: z.string().min(1, 'Brand name is required'),
  industry: z.string().min(1, 'Industry is required'),
  product: z.string().min(1, 'Product is required'),
  valueProposition: z.string().min(1, 'Value proposition is required'),
  targetAudience: z.string().min(1, 'Target audience is required'),
  marketingGoal: z.string().min(1, 'Marketing goal is required'),
  platform: z.string().min(1, 'Platform is required'),
  tone: z.string().min(1, 'Tone is required'),
  additionalNotes: z.string().optional(),
});

// Individual scenario from Bisli
export const ScenarioSchema = z.object({
  id: z.string().min(1, 'Scenario ID is required'),
  title: z.string().min(1, 'Title is required'),
  conceptOverview: z.string().min(1, 'Concept overview is required'),
  hook: z.string().min(1, 'Hook is required'),
  messageFlow: z.string().min(1, 'Message flow is required'),
  cta: z.string().min(1, 'CTA is required'),
  script: z.string().min(1, 'Script is required'),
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

// Image role for Kling Omni-Video API
export const ImageRoleSchema = z.enum(['reference', 'first_frame', 'end_frame']);

// Image upload for video generation
export const ImageUploadSchema = z.object({
  base64: z.string().min(1, 'Base64 data is required'),
  mimeType: z.enum(['image/jpeg', 'image/png']),
  fileName: z.string().min(1, 'File name is required'),
  fileSize: z.number().max(10 * 1024 * 1024, 'File size must be 10MB or less'),
  role: ImageRoleSchema.optional().default('reference'),
});

export const VideoGenerationOptionsSchema = z.object({
  duration: z.union([z.literal(5), z.literal(10)]).optional(),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).optional(),
  images: z.array(ImageUploadSchema).max(4).optional(),
  negativePrompt: z.string().max(1000).optional(),
  cfgScale: z.number().min(0).max(1).optional(),
});

// Production prompt result from Carmen agent
export const ProductionPromptResultSchema = z.object({
  prompt: z.string().min(1).max(1700),
  negativePrompt: z.string().max(1000).optional(),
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
export type VideoGenerationOptions = z.infer<typeof VideoGenerationOptionsSchema>;
export type ImageRole = z.infer<typeof ImageRoleSchema>;
export type ImageUpload = z.infer<typeof ImageUploadSchema>;
export type ProductionPromptResult = z.infer<typeof ProductionPromptResultSchema>;
