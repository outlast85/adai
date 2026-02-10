/**
 * Music API Route
 *
 * GET /api/audio/music - Returns available music tracks and styles.
 *
 * Query parameters:
 * - style: Filter by music style (upbeat, dramatic, calm, etc.)
 * - duration: Target duration in seconds (returns best matches first)
 */

import { NextRequest } from 'next/server';
import { musicService, STYLE_INFO } from '@/lib/audio/music-service';
import { MusicStyleSchema } from '@/lib/schemas';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { validationError, internalError } from '@/lib/api/error-response';

async function handleGet(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const styleParam = searchParams.get('style');
    const durationParam = searchParams.get('duration');

    // If style is specified, return tracks for that style
    if (styleParam) {
      const validationResult = MusicStyleSchema.safeParse(styleParam);
      if (!validationResult.success) {
        return validationError('Invalid style', { validStyles: Object.keys(STYLE_INFO) });
      }

      const style = validationResult.data;
      const styleInfo = musicService.getStyleInfo(style);

      // If duration is specified, sort by best match
      if (durationParam) {
        const targetDuration = parseInt(durationParam, 10);
        if (isNaN(targetDuration) || targetDuration < 1) {
          return validationError('Duration must be a positive number');
        }

        const tracks = musicService.findTracksForDuration(style, targetDuration);
        return Response.json({
          style,
          styleInfo,
          targetDuration,
          tracks: tracks.map((track) => ({
            ...track,
            url: musicService.getTrackUrl(track.id),
          })),
        });
      }

      // Return all tracks for the style
      const tracks = musicService.getTracksForStyle(style);
      return Response.json({
        style,
        styleInfo,
        tracks: tracks.map((track) => ({
          ...track,
          url: musicService.getTrackUrl(track.id),
        })),
      });
    }

    // Return all available styles and their tracks
    const availableStyles = musicService.getAvailableStyles();
    const styles = availableStyles.map((style) => ({
      style,
      ...musicService.getStyleInfo(style),
      trackCount: musicService.getTracksForStyle(style).length,
    }));

    return Response.json({
      styles,
      totalTracks: styles.reduce((sum, s) => sum + s.trackCount, 0),
    });
  } catch (error) {
    console.error('[Music API] Error:', error);
    return internalError(error instanceof Error ? error.message : 'Failed to fetch music data');
  }
}

// Rate limit: 100 requests per 15 minutes (cheap listing)
export const GET = withRateLimit(handleGet, getRateLimit('music'));

