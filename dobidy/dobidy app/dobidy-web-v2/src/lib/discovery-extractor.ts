/**
 * Discovery Extractor
 *
 * Extracts discovery data from chat messages using pattern matching.
 * This allows the sidebar to show collected information in real-time
 * as the user chats with Abil.
 */

import type { Message, DiscoveryData } from '@/lib/types';

/**
 * Field extraction patterns and keywords
 */
interface FieldPattern {
  field: keyof DiscoveryData;
  keywords: string[];
  contextKeywords?: string[];
}

const FIELD_PATTERNS: FieldPattern[] = [
  {
    field: 'marketingGoal',
    keywords: ['awareness', 'conversions', 'engagement', 'installs', 'sales', 'leads', 'traffic', 'goal'],
    contextKeywords: ['want to', 'looking to', 'goal is', 'objective'],
  },
  {
    field: 'brandName',
    keywords: ['brand', 'company', 'business', 'called', 'name'],
    contextKeywords: ['our', 'my', "we're", 'called', 'named'],
  },
  {
    field: 'product',
    keywords: ['product', 'service', 'sell', 'offer', 'selling', 'offering'],
    contextKeywords: ['we sell', 'we offer', 'our product', 'our service'],
  },
  {
    field: 'industry',
    keywords: ['industry', 'sector', 'market', 'field', 'space'],
    contextKeywords: ['in the', 'work in', 'operate in'],
  },
  {
    field: 'targetAudience',
    keywords: ['audience', 'customers', 'target', 'demographic', 'people', 'users'],
    contextKeywords: ['target', 'aimed at', 'for', 'customers are'],
  },
  {
    field: 'platform',
    keywords: ['tiktok', 'instagram', 'youtube', 'reels', 'shorts', 'facebook', 'platform'],
  },
  {
    field: 'tone',
    keywords: ['humorous', 'emotional', 'bold', 'educational', 'cinematic', 'ugc', 'professional', 'playful', 'serious', 'fun', 'tone', 'style'],
  },
];

/**
 * Platform name normalization map
 */
const PLATFORM_NORMALIZATIONS: Record<string, string> = {
  tiktok: 'TikTok',
  'tik tok': 'TikTok',
  instagram: 'Instagram Reels',
  'instagram reels': 'Instagram Reels',
  reels: 'Instagram Reels',
  youtube: 'YouTube',
  'youtube shorts': 'YouTube Shorts',
  shorts: 'YouTube Shorts',
  facebook: 'Facebook',
};

/**
 * Tone name normalization map
 */
const TONE_NORMALIZATIONS: Record<string, string> = {
  humorous: 'Humorous',
  funny: 'Humorous',
  humor: 'Humorous',
  emotional: 'Emotional',
  bold: 'Bold',
  educational: 'Educational',
  informative: 'Educational',
  cinematic: 'Cinematic',
  ugc: 'UGC-style',
  'ugc-style': 'UGC-style',
  'user generated': 'UGC-style',
  professional: 'Professional',
  playful: 'Playful',
  serious: 'Serious',
  fun: 'Fun',
};

/**
 * Goal name normalization map
 */
const GOAL_NORMALIZATIONS: Record<string, string> = {
  'promote a product': 'Promote a Product',
  'promote a service': 'Promote a Service',
  'product': 'Promote a Product',
  'service': 'Promote a Service',
  awareness: 'Brand Awareness',
  'brand awareness': 'Brand Awareness',
  conversions: 'Conversions',
  convert: 'Conversions',
  sales: 'Conversions',
  engagement: 'Engagement',
  engage: 'Engagement',
  installs: 'App Installs',
  'app installs': 'App Installs',
  downloads: 'App Installs',
  traffic: 'Website Traffic',
  leads: 'Lead Generation',
};

/**
 * Extract a specific value from user message based on patterns
 */
function extractFieldValue(
  message: string,
  field: keyof DiscoveryData,
  previousMessages: Message[]
): string | undefined {
  const messageLower = message.toLowerCase();

  // Check for platform mentions (special handling for normalized values)
  if (field === 'platform') {
    for (const [key, value] of Object.entries(PLATFORM_NORMALIZATIONS)) {
      if (messageLower.includes(key)) {
        return value;
      }
    }
    return undefined;
  }

  // Check for tone mentions
  if (field === 'tone') {
    for (const [key, value] of Object.entries(TONE_NORMALIZATIONS)) {
      if (messageLower.includes(key)) {
        return value;
      }
    }
    return undefined;
  }

  // Check for goal mentions
  if (field === 'marketingGoal') {
    for (const [key, value] of Object.entries(GOAL_NORMALIZATIONS)) {
      if (messageLower.includes(key)) {
        return value;
      }
    }
    return undefined;
  }

  // For brandName, look for patterns like "called X" or "named X" or "X is a"
  if (field === 'brandName') {
    // Pattern: "called [Name]" or "named [Name]"
    const calledMatch = message.match(/(?:called|named)\s+["']?([A-Z][a-zA-Z0-9\s&]+?)["']?(?:[.,!]|\s+(?:is|and|which|that))/i);
    if (calledMatch) {
      return calledMatch[1].trim();
    }

    // Pattern: "my/our brand/company is [Name]"
    const brandIsMatch = message.match(/(?:my|our)\s+(?:brand|company|business)\s+(?:is|name is)\s+["']?([A-Z][a-zA-Z0-9\s&]+?)["']?(?:[.,!]|$)/i);
    if (brandIsMatch) {
      return brandIsMatch[1].trim();
    }

    // Pattern: "[Name] is a/the company"
    const isCompanyMatch = message.match(/^["']?([A-Z][a-zA-Z0-9\s&]+?)["']?\s+is\s+(?:a|the|our|my)\s+(?:company|brand|business)/i);
    if (isCompanyMatch) {
      return isCompanyMatch[1].trim();
    }

    return undefined;
  }

  return undefined;
}

/**
 * Determine which field the assistant was asking about in the last message.
 * Returns the single most likely field being asked about, or null if unclear.
 */
function getFieldBeingAsked(messages: Message[]): keyof DiscoveryData | null {
  const lastAssistantMessage = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant');

  if (!lastAssistantMessage) return null;

  const messageLower = lastAssistantMessage.content.toLowerCase();
  if (!messageLower.includes('?')) return null;

  // Check for specific question patterns in order of priority
  // Goal question
  if (messageLower.includes('marketing goal') || messageLower.includes('goal for this')) {
    return 'marketingGoal';
  }
  // Brand name question
  if (messageLower.includes('brand') && (messageLower.includes('name') || messageLower.includes('business'))) {
    return 'brandName';
  }
  // Product/service question
  if (messageLower.includes('product') || messageLower.includes('service') || messageLower.includes('promoting')) {
    return 'product';
  }
  // Industry question
  if (messageLower.includes('industry')) {
    return 'industry';
  }
  // Audience question
  if (messageLower.includes('audience') || messageLower.includes('target') || messageLower.includes('customer')) {
    return 'targetAudience';
  }
  // Platform question - but NOT if also asking about tone/style
  if (messageLower.includes('platform') && !messageLower.includes('tone') && !messageLower.includes('style')) {
    return 'platform';
  }
  // Tone/style question
  if (messageLower.includes('tone') || messageLower.includes('style')) {
    return 'tone';
  }

  return null;
}

/**
 * Extract discovery data from all messages in the chat history.
 *
 * Analyzes user messages in context of assistant questions to extract:
 * - Marketing goal
 * - Brand name
 * - Product/service
 * - Industry
 * - Target audience
 * - Platform preference
 * - Tone preference
 *
 * @param messages - The full chat history
 * @returns Extracted discovery data (partial, only fields that were found)
 */
export function extractDiscoveryData(messages: Message[]): DiscoveryData {
  const data: DiscoveryData = {};

  // Process each user message in context
  for (let i = 0; i < messages.length; i++) {
    const message = messages[i];

    if (message.role !== 'user') continue;

    // Get messages before this one for context
    const previousMessages = messages.slice(0, i);

    // First, try to extract specific values (platform, tone, goal) from the message
    for (const pattern of FIELD_PATTERNS) {
      if (data[pattern.field]) continue;

      const value = extractFieldValue(
        message.content,
        pattern.field,
        previousMessages
      );

      if (value) {
        data[pattern.field] = value;
      }
    }

    // Then, check if this is a contextual response to a specific question
    const fieldBeingAsked = getFieldBeingAsked(previousMessages);
    if (fieldBeingAsked && !data[fieldBeingAsked]) {
      const trimmed = message.content.trim();
      if (trimmed.length < 100 && !trimmed.includes('?')) {
        const cleaned = trimmed
          .replace(/^(it's|its|we're|our|my|the)\s+/i, '')
          .replace(/[.,!]+$/, '')
          .trim();

        if (cleaned.length > 0 && cleaned.length < 50) {
          data[fieldBeingAsked] = cleaned;
        }
      }
    }
  }

  return data;
}

/**
 * Extract discovery data from a single new user message.
 * Use this for incremental updates after each message.
 *
 * @param newMessage - The new user message
 * @param previousMessages - All messages before the new one
 * @param existingData - Already extracted data
 * @returns Updated discovery data
 */
export function extractFromNewMessage(
  newMessage: Message,
  previousMessages: Message[],
  existingData: DiscoveryData
): DiscoveryData {
  if (newMessage.role !== 'user') {
    return existingData;
  }

  const updates: DiscoveryData = {};

  // First, try to extract specific values (platform, tone, goal) from the message
  for (const pattern of FIELD_PATTERNS) {
    if (existingData[pattern.field]) continue;

    const value = extractFieldValue(
      newMessage.content,
      pattern.field,
      previousMessages
    );

    if (value) {
      updates[pattern.field] = value;
    }
  }

  // Then, check if this is a contextual response to a specific question
  const fieldBeingAsked = getFieldBeingAsked(previousMessages);
  if (fieldBeingAsked && !existingData[fieldBeingAsked] && !updates[fieldBeingAsked]) {
    const trimmed = newMessage.content.trim();
    if (trimmed.length < 100 && !trimmed.includes('?')) {
      const cleaned = trimmed
        .replace(/^(it's|its|we're|our|my|the)\s+/i, '')
        .replace(/[.,!]+$/, '')
        .trim();

      if (cleaned.length > 0 && cleaned.length < 50) {
        updates[fieldBeingAsked] = cleaned;
      }
    }
  }

  // Merge with existing data
  return { ...existingData, ...updates };
}

/**
 * Count how many discovery fields have been collected
 *
 * @param data - The discovery data to count
 * @returns Number of non-empty fields
 */
export function countDiscoveryFields(data: DiscoveryData): number {
  const fields: (keyof DiscoveryData)[] = [
    'marketingGoal',
    'brandName',
    'product',
    'industry',
    'targetAudience',
    'platform',
    'tone',
  ];

  return fields.filter((f) => data[f] && data[f]!.length > 0).length;
}

/**
 * Total number of main discovery fields we track
 */
export const TOTAL_DISCOVERY_FIELDS = 7;
