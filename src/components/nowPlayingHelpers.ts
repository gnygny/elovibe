import { explainTrackBridge } from '../core/aiEngine';
import type { Track } from '../core/types';

export { explainTrackBridge };

export function formatWhyFallback(track: Track): string {
  return `Chosen for its ${track.moods.slice(0, 2).join(' & ')} atmosphere, ${track.instruments[0] ?? track.genre}, and ${track.bpm} BPM ${track.musicalKey} flow.`;
}
