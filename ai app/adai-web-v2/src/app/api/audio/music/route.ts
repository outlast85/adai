/**
 * Music API Route
 *
 * GET /api/audio/music
 *
 * Returns available music tracks and styles.
 *
 * Query parameters:
 * - style: Filter by music style (upbeat, dramatic, calm, etc.)
 * - duration: Target duration in seconds (returns best matches first)
 */

import { NextRequest, NextResponse } from 'next/server';
import { musicService, STYLE_INFO } from '@/lib/audio/music-service';
import { MusicStyleSchema } from '@/lib/schemas';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const styleParam = searchParams.get('style');
    const durationParam = searchParams.get('duration');

    // If style is specified, return tracks for that style
    if (styleParam) {
      const validationResult = MusicStyleSchema.safeParse(styleParam);
      if (!validationResult.success) {
        return NextResponse.json(
          { error: 'Invalid style', validStyles: Object.keys(STYLE_INFO) },
          { status: 400 }
        );
      }

      const style = validationResult.data;
      const styleInfo = musicService.getStyleInfo(style);

      // If duration is specified, sort by best match
      if (durationParam) {
        const targetDuration = parseInt(durationParam, 10);
        if (isNaN(targetDuration) || targetDuration < 1) {
          return NextResponse.json(
            { error: 'Duration must be a positive number' },
            { status: 400 }
          );
        }

        const tracks = musicService.findTracksForDuration(style, targetDuration);
        return NextResponse.json({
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
      return NextResponse.json({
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

    return NextResponse.json({
      styles,
      totalTracks: styles.reduce((sum, s) => sum + s.trackCount, 0),
    });
  } catch (error) {
    console.error('[Music API] Error:', error);
    const message = error instanceof Error ? error.message : 'Failed to fetch music data';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
