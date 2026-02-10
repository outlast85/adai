/**
 * Background Music Service
 *
 * Provides curated background music tracks for video production.
 * Tracks are organized by style/mood for easy selection.
 *
 * All tracks should be royalty-free from sources like:
 * - Pixabay (https://pixabay.com/music/)
 * - Uppbeat (https://uppbeat.io/)
 * - Bensound (https://www.bensound.com/)
 */

import type { MusicStyle } from '@/lib/types';

/**
 * Music track metadata
 */
export interface MusicTrack {
  id: string;
  name: string;
  style: MusicStyle;
  durationSeconds: number;
  bpm?: number;
  description: string;
  filename: string;
  attribution?: string;
}

/**
 * Curated music library organized by style
 *
 * Each style has 2-3 tracks to provide variety.
 * Filenames point to tracks in /public/audio/music/
 */
export const MUSIC_LIBRARY: Record<MusicStyle, MusicTrack[]> = {
  upbeat: [
    {
      id: 'upbeat-01',
      name: 'Bright Morning',
      style: 'upbeat',
      durationSeconds: 120,
      bpm: 120,
      description: 'Energetic and positive, perfect for product reveals',
      filename: 'upbeat-01.mp3',
    },
    {
      id: 'upbeat-02',
      name: 'Summer Vibes',
      style: 'upbeat',
      durationSeconds: 90,
      bpm: 128,
      description: 'Fun and catchy, great for lifestyle content',
      filename: 'upbeat-02.mp3',
    },
  ],
  dramatic: [
    {
      id: 'dramatic-01',
      name: 'Epic Rise',
      style: 'dramatic',
      durationSeconds: 60,
      bpm: 90,
      description: 'Building tension and impact, ideal for reveals',
      filename: 'dramatic-01.mp3',
    },
    {
      id: 'dramatic-02',
      name: 'Cinematic Impact',
      style: 'dramatic',
      durationSeconds: 45,
      bpm: 85,
      description: 'Powerful and emotional, great for brand stories',
      filename: 'dramatic-02.mp3',
    },
  ],
  calm: [
    {
      id: 'calm-01',
      name: 'Peaceful Moment',
      style: 'calm',
      durationSeconds: 180,
      bpm: 70,
      description: 'Relaxing and soothing, perfect for wellness brands',
      filename: 'calm-01.mp3',
    },
    {
      id: 'calm-02',
      name: 'Gentle Flow',
      style: 'calm',
      durationSeconds: 120,
      bpm: 65,
      description: 'Soft ambient tones, great for testimonials',
      filename: 'calm-02.mp3',
    },
  ],
  corporate: [
    {
      id: 'corporate-01',
      name: 'Business Forward',
      style: 'corporate',
      durationSeconds: 90,
      bpm: 110,
      description: 'Professional and confident, ideal for B2B',
      filename: 'corporate-01.mp3',
    },
    {
      id: 'corporate-02',
      name: 'Innovation',
      style: 'corporate',
      durationSeconds: 60,
      bpm: 100,
      description: 'Modern and tech-forward feel',
      filename: 'corporate-02.mp3',
    },
  ],
  energetic: [
    {
      id: 'energetic-01',
      name: 'Power Up',
      style: 'energetic',
      durationSeconds: 60,
      bpm: 140,
      description: 'High energy, perfect for fitness and action',
      filename: 'energetic-01.mp3',
    },
    {
      id: 'energetic-02',
      name: 'Rush Hour',
      style: 'energetic',
      durationSeconds: 45,
      bpm: 135,
      description: 'Fast-paced and exciting',
      filename: 'energetic-02.mp3',
    },
  ],
  emotional: [
    {
      id: 'emotional-01',
      name: 'Heartfelt',
      style: 'emotional',
      durationSeconds: 120,
      bpm: 75,
      description: 'Moving and sincere, great for testimonials',
      filename: 'emotional-01.mp3',
    },
    {
      id: 'emotional-02',
      name: 'Journey',
      style: 'emotional',
      durationSeconds: 90,
      bpm: 80,
      description: 'Inspiring and uplifting',
      filename: 'emotional-02.mp3',
    },
  ],
  none: [], // No music tracks for this style
};

/**
 * Style descriptions for UI display
 */
export const STYLE_INFO: Record<MusicStyle, { name: string; description: string; icon: string }> = {
  upbeat: {
    name: 'Upbeat',
    description: 'Energetic and positive vibes',
    icon: '🎵',
  },
  dramatic: {
    name: 'Dramatic',
    description: 'Tension and impact',
    icon: '🎬',
  },
  calm: {
    name: 'Calm',
    description: 'Relaxed and soothing',
    icon: '🌊',
  },
  corporate: {
    name: 'Corporate',
    description: 'Professional and business-like',
    icon: '💼',
  },
  energetic: {
    name: 'Energetic',
    description: 'High energy and action',
    icon: '⚡',
  },
  emotional: {
    name: 'Emotional',
    description: 'Heartfelt and moving',
    icon: '❤️',
  },
  none: {
    name: 'No Music',
    description: 'Audio-only narration',
    icon: '🔇',
  },
};

/**
 * Music Service for managing background music tracks
 */
export class MusicService {
  private basePath = '/audio/music';

  /**
   * Get all tracks for a specific style
   */
  getTracksForStyle(style: MusicStyle): MusicTrack[] {
    return MUSIC_LIBRARY[style] || [];
  }

  /**
   * Get a specific track by ID
   */
  getTrackById(trackId: string): MusicTrack | undefined {
    for (const tracks of Object.values(MUSIC_LIBRARY)) {
      const track = tracks.find((t) => t.id === trackId);
      if (track) return track;
    }
    return undefined;
  }

  /**
   * Get the URL for a track
   */
  getTrackUrl(trackId: string): string | undefined {
    const track = this.getTrackById(trackId);
    if (!track) return undefined;
    return `${this.basePath}/${track.filename}`;
  }

  /**
   * Get all available styles (excluding 'none')
   */
  getAvailableStyles(): MusicStyle[] {
    return Object.keys(MUSIC_LIBRARY).filter(
      (style) => style !== 'none' && MUSIC_LIBRARY[style as MusicStyle].length > 0
    ) as MusicStyle[];
  }

  /**
   * Get style information for UI display
   */
  getStyleInfo(style: MusicStyle) {
    return STYLE_INFO[style];
  }

  /**
   * Find tracks that match a target duration
   * Returns tracks sorted by closest match to target duration
   */
  findTracksForDuration(style: MusicStyle, targetSeconds: number): MusicTrack[] {
    const tracks = this.getTracksForStyle(style);

    // Sort by how close the track duration is to the target
    return [...tracks].sort((a, b) => {
      const diffA = Math.abs(a.durationSeconds - targetSeconds);
      const diffB = Math.abs(b.durationSeconds - targetSeconds);
      return diffA - diffB;
    });
  }

  /**
   * Get a random track for a style
   */
  getRandomTrack(style: MusicStyle): MusicTrack | undefined {
    const tracks = this.getTracksForStyle(style);
    if (tracks.length === 0) return undefined;
    const index = Math.floor(Math.random() * tracks.length);
    return tracks[index];
  }
}

// Singleton instance for convenience
export const musicService = new MusicService();
