import { describe, it, expect } from 'vitest';
import {
  extractDiscoveryData,
  extractFromNewMessage,
  countDiscoveryFields,
  TOTAL_DISCOVERY_FIELDS,
} from '../discovery-extractor';
import type { Message } from '../types';

function createMessage(role: 'user' | 'assistant', content: string): Message {
  return {
    id: `test-${Math.random()}`,
    role,
    content,
    timestamp: new Date(),
  };
}

describe('extractDiscoveryData', () => {
  it('should extract platform from user message', () => {
    const messages: Message[] = [
      createMessage('assistant', 'What platform are you targeting?'),
      createMessage('user', 'TikTok'),
    ];

    const result = extractDiscoveryData(messages);
    expect(result.platform).toBe('TikTok');
  });

  it('should extract normalized platform names', () => {
    const messages: Message[] = [
      createMessage('assistant', 'What platform are you targeting?'),
      createMessage('user', 'We want to post on instagram reels'),
    ];

    const result = extractDiscoveryData(messages);
    expect(result.platform).toBe('Instagram Reels');
  });

  it('should extract tone from user message', () => {
    const messages: Message[] = [
      createMessage('assistant', 'What tone do you want for the ad?'),
      createMessage('user', 'We want something humorous and fun'),
    ];

    const result = extractDiscoveryData(messages);
    expect(result.tone).toBe('Humorous');
  });

  it('should extract marketing goal', () => {
    const messages: Message[] = [
      createMessage('assistant', 'What is your main marketing goal?'),
      createMessage('user', 'We want to increase brand awareness'),
    ];

    const result = extractDiscoveryData(messages);
    expect(result.marketingGoal).toBe('Brand Awareness');
  });

  it('should extract brand name from "called" pattern', () => {
    const messages: Message[] = [
      createMessage('assistant', "What's your brand name?"),
      createMessage('user', 'Our company is called Acme Corp.'),
    ];

    const result = extractDiscoveryData(messages);
    expect(result.brandName).toBe('Acme Corp');
  });

  it('should not overwrite existing data with later messages', () => {
    const messages: Message[] = [
      createMessage('assistant', 'What platform are you targeting?'),
      createMessage('user', 'TikTok'),
      createMessage('assistant', 'Great! What about YouTube?'),
      createMessage('user', 'Maybe YouTube too'),
    ];

    const result = extractDiscoveryData(messages);
    expect(result.platform).toBe('TikTok');
  });

  it('should handle empty messages', () => {
    const result = extractDiscoveryData([]);
    expect(result).toEqual({});
  });
});

describe('extractFromNewMessage', () => {
  it('should update discovery data with new fields', () => {
    const existing = { brandName: 'Acme' };
    const previousMessages: Message[] = [
      createMessage('assistant', 'What platform do you want to target?'),
    ];
    const newMessage = createMessage('user', 'TikTok');

    const result = extractFromNewMessage(newMessage, previousMessages, existing);

    expect(result.brandName).toBe('Acme');
    expect(result.platform).toBe('TikTok');
  });

  it('should not overwrite existing fields', () => {
    const existing = { platform: 'TikTok' };
    const previousMessages: Message[] = [
      createMessage('assistant', 'Which platform?'),
    ];
    const newMessage = createMessage('user', 'YouTube');

    const result = extractFromNewMessage(newMessage, previousMessages, existing);

    expect(result.platform).toBe('TikTok');
  });

  it('should ignore assistant messages', () => {
    const existing = {};
    const previousMessages: Message[] = [];
    const newMessage = createMessage('assistant', 'TikTok is great!');

    const result = extractFromNewMessage(newMessage, previousMessages, existing);

    expect(result.platform).toBeUndefined();
  });
});

describe('countDiscoveryFields', () => {
  it('should count filled fields', () => {
    const data = {
      brandName: 'Acme',
      platform: 'TikTok',
      tone: 'Humorous',
    };

    expect(countDiscoveryFields(data)).toBe(3);
  });

  it('should return 0 for empty data', () => {
    expect(countDiscoveryFields({})).toBe(0);
  });

  it('should not count empty strings', () => {
    const data = {
      brandName: '',
      platform: 'TikTok',
    };

    expect(countDiscoveryFields(data)).toBe(1);
  });
});

describe('TOTAL_DISCOVERY_FIELDS', () => {
  it('should be 7', () => {
    expect(TOTAL_DISCOVERY_FIELDS).toBe(7);
  });
});
