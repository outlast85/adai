/**
 * Audio services index
 *
 * Exports TTS and Music services for audio production.
 */

export { ttsService, TTSService, VOICE_INFO } from './tts-service';
export type { TTSOptions, TTSResult } from './tts-service';

export { musicService, MusicService, MUSIC_LIBRARY, STYLE_INFO } from './music-service';
export type { MusicTrack } from './music-service';
