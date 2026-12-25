import type { TimelineClip } from './types';

export interface VisualEffectDef {
  id: string;
  index: number;
  name: string;
  category: 'Plasma & Fluid' | 'Cosmic & Galaxy' | 'Geometric & Synth' | 'Landscapes & Mood' | 'Audio & Precision';
  description: string;
  palette: [string, string, string];
}

export const VISUAL_EFFECTS: VisualEffectDef[] = [
  // 1-10: Plasma & Fluid
  { id: 'fx-01', index: 1, name: 'Reactive Plasma Field', category: 'Plasma & Fluid', description: 'Flowing multi-octave plasma waves pulsing with low-end bass', palette: ['#0f172a', '#0284c7', '#38bdf8'] },
  { id: 'fx-02', index: 2, name: 'Listening Aurora', category: 'Plasma & Fluid', description: 'Silky northern ribbons flowing to harmonic energy', palette: ['#022c22', '#10b981', '#38bdf8'] },
  { id: 'fx-03', index: 3, name: 'Liquid Mercury', category: 'Plasma & Fluid', description: 'Chrome ripples distorting on transient kicks', palette: ['#111827', '#64748b', '#e2e8f0'] },
  { id: 'fx-04', index: 4, name: 'Thermal Magma', category: 'Plasma & Fluid', description: 'Molten spectral heat currents rising with intensity', palette: ['#1c0a00', '#ea580c', '#facc15'] },
  { id: 'fx-05', index: 5, name: 'Bioluminescent Tide', category: 'Plasma & Fluid', description: 'Deep ocean waves glowing cyan along the beat', palette: ['#04151f', '#0d9488', '#67e8f9'] },
  { id: 'fx-06', index: 6, name: 'Velvet Smoke Plumes', category: 'Plasma & Fluid', description: 'Layered translucent curls drifting on mid frequencies', palette: ['#181024', '#7c3aed', '#f472b6'] },
  { id: 'fx-07', index: 7, name: 'Solar Flare Corona', category: 'Plasma & Fluid', description: 'Radiant plasma loops erupting around a dark core', palette: ['#1c0705', '#dc2626', '#fbbf24'] },
  { id: 'fx-08', index: 8, name: 'Oil Slick Refraction', category: 'Plasma & Fluid', description: 'Iridescent thin-film interference patterns', palette: ['#0f172a', '#14b8a6', '#c084fc'] },
  { id: 'fx-09', index: 9, name: 'Silk Ribbon Weave', category: 'Plasma & Fluid', description: 'Interlaced harmonic threads bending smoothly', palette: ['#1e1b4b', '#6366f1', '#fb7185'] },
  { id: 'fx-10', index: 10, name: 'Watercolor Bloom', category: 'Plasma & Fluid', description: 'Soft organic ink blooms expanding on chord changes', palette: ['#141923', '#0ea5e9', '#fde047'] },

  // 11-20: Cosmic & Galaxy
  { id: 'fx-11', index: 11, name: 'Starfield Warp', category: 'Cosmic & Galaxy', description: '3D star streaks accelerating with track tempo', palette: ['#050811', '#3b82f6', '#f8fafc'] },
  { id: 'fx-12', index: 12, name: 'Nebula Dust Clouds', category: 'Cosmic & Galaxy', description: 'Slow cosmic clouds lit by vocal frequency bands', palette: ['#0c0617', '#9333ea', '#38bdf8'] },
  { id: 'fx-13', index: 13, name: 'Pulsar Rings', category: 'Cosmic & Galaxy', description: 'Concentric radio pulsar shockwaves radiating outward', palette: ['#070b14', '#06b6d4', '#a5f3fc'] },
  { id: 'fx-14', index: 14, name: 'Event Horizon Lens', category: 'Cosmic & Galaxy', description: 'Gravitational light ring bending with sub-bass', palette: ['#050508', '#f97316', '#fde68a'] },
  { id: 'fx-15', index: 15, name: 'Constellation Web', category: 'Cosmic & Galaxy', description: 'Connected star nodes forming acoustic triangles', palette: ['#090e1a', '#60a5fa', '#e0f2fe'] },
  { id: 'fx-16', index: 16, name: 'Meteor Shower', category: 'Cosmic & Galaxy', description: 'Diagonal luminous trails triggered by hi-hats', palette: ['#090d16', '#38bdf8', '#fbbf24'] },
  { id: 'fx-17', index: 17, name: 'Planetary Orbits', category: 'Cosmic & Galaxy', description: 'Harmonic ellipses rotating at rhythmic subdivisions', palette: ['#0c1220', '#818cf8', '#34d399'] },
  { id: 'fx-18', index: 18, name: 'Supernova Bloom', category: 'Cosmic & Galaxy', description: 'Expanding particle shell bursting on peaks', palette: ['#120714', '#e11d48', '#fbbf24'] },
  { id: 'fx-19', index: 19, name: 'Lunar Eclipse Halo', category: 'Cosmic & Galaxy', description: 'Serene silver-blue corona breathing softly', palette: ['#080c14', '#475569', '#bae6fd'] },
  { id: 'fx-20', index: 20, name: 'Wormhole Tunnel', category: 'Cosmic & Galaxy', description: 'Segmented perspective rings flying past the viewer', palette: ['#070a14', '#22d3ee', '#a855f7'] },

  // 21-30: Geometric & Synth
  { id: 'fx-21', index: 21, name: 'Retrowave Horizon Grid', category: 'Geometric & Synth', description: 'Perspective neon floor scrolling beneath a glowing sun', palette: ['#12071f', '#ec4899', '#38bdf8'] },
  { id: 'fx-22', index: 22, name: 'Sacred Mandala', category: 'Geometric & Synth', description: 'Audio fingerprint radial geometry mirroring symmetry', palette: ['#0d1117', '#f59e0b', '#38bdf8'] },
  { id: 'fx-23', index: 23, name: 'Hexagonal Hive', category: 'Geometric & Synth', description: 'Honeycomb cells lighting up across FFT bins', palette: ['#090f14', '#14b8a6', '#5eead4'] },
  { id: 'fx-24', index: 24, name: 'Isometric Sound Cubes', category: 'Geometric & Synth', description: 'Floating isometric blocks rising to spectrum height', palette: ['#0c101b', '#6366f1', '#38bdf8'] },
  { id: 'fx-25', index: 25, name: 'Kaleidoscope Prism', category: 'Geometric & Synth', description: 'Eight-fold crystalline mirror shards turning on beat', palette: ['#110a1a', '#c084fc', '#2dd4bf'] },
  { id: 'fx-26', index: 26, name: 'Laser Lattice', category: 'Geometric & Synth', description: 'Crisp intersecting beams sweeping with stereo balance', palette: ['#07090e', '#ef4444', '#38bdf8'] },
  { id: 'fx-27', index: 27, name: 'Voronoi Crystal', category: 'Geometric & Synth', description: 'Tessellated glass facets pulsing with harmonic treble', palette: ['#0b131e', '#0ea5e9', '#e0f2fe'] },
  { id: 'fx-28', index: 28, name: 'Bauhaus Kinetic', category: 'Geometric & Synth', description: 'Primary architectural circles and bars in balanced motion', palette: ['#141414', '#f59e0b', '#ef4444'] },
  { id: 'fx-29', index: 29, name: 'Origami Fold', category: 'Geometric & Synth', description: 'Triangulated paper planes catching dynamic light', palette: ['#111827', '#818cf8', '#f472b6'] },
  { id: 'fx-30', index: 30, name: 'Matrix Rain Pulse', category: 'Geometric & Synth', description: 'Vertical luminous columns pulsing to percussion', palette: ['#040d07', '#22c55e', '#86efac'] },

  // 31-40: Landscapes & Mood
  { id: 'fx-31', index: 31, name: 'Neon City Skyline', category: 'Landscapes & Mood', description: 'Sound-to-landscape glowing towers built from FFT bars', palette: ['#080c18', '#0ea5e9', '#f43f5e'] },
  { id: 'fx-32', index: 32, name: 'Acoustic Mountain Ridge', category: 'Landscapes & Mood', description: 'Layered misty ridges rolling softly with acoustic warmth', palette: ['#0f172a', '#475569', '#fbbf24'] },
  { id: 'fx-33', index: 33, name: 'Rainy Windshield Bokeh', category: 'Landscapes & Mood', description: 'Soft city bokeh orbs streaking gently through rain', palette: ['#0b101b', '#f59e0b', '#38bdf8'] },
  { id: 'fx-34', index: 34, name: 'Desert Dunes Dusk', category: 'Landscapes & Mood', description: 'Undulating warm sand waves swaying with rhythm', palette: ['#1c1108', '#d97706', '#fde68a'] },
  { id: 'fx-35', index: 35, name: 'Ocean Horizon Swell', category: 'Landscapes & Mood', description: 'Moonlit swells rising and cresting with dynamics', palette: ['#071422', '#0284c7', '#bae6fd'] },
  { id: 'fx-36', index: 36, name: 'Firefly Meadow', category: 'Landscapes & Mood', description: 'Floating warm embers drifting gently on quiet notes', palette: ['#08120c', '#84cc16', '#fde047'] },
  { id: 'fx-37', index: 37, name: 'Snowfall Quietude', category: 'Landscapes & Mood', description: 'Low-motion crystalline snow for calm focus sessions', palette: ['#0b111a', '#64748b', '#e2e8f0'] },
  { id: 'fx-38', index: 38, name: 'Sunbeam Cathedral', category: 'Landscapes & Mood', description: 'Angled volumetric light shafts breathing with chords', palette: ['#12100d', '#f59e0b', '#fef3c7'] },
  { id: 'fx-39', index: 39, name: 'Train Window Streaking', category: 'Landscapes & Mood', description: 'Horizontal passing night lights synced to BPM', palette: ['#090d1a', '#38bdf8', '#fb923c'] },
  { id: 'fx-40', index: 40, name: 'Sakura Drift', category: 'Landscapes & Mood', description: 'Delicate floating petals lifted by melodic gusts', palette: ['#190e16', '#f472b6', '#fce7f3'] },

  // 41-50: Audio & Precision
  { id: 'fx-41', index: 41, name: 'Circular Spectrum Ring', category: 'Audio & Precision', description: 'Radial 64-band FFT crown surrounding the stage', palette: ['#090d16', '#38bdf8', '#818cf8'] },
  { id: 'fx-42', index: 42, name: 'Lissajous Phase Scope', category: 'Audio & Precision', description: 'Analog X/Y phosphor Lissajous stereo figure', palette: ['#050c08', '#22c55e', '#86efac'] },
  { id: 'fx-43', index: 43, name: 'Waterfall Spectrogram', category: 'Audio & Precision', description: 'Scrolling full-backdrop harmonic frequency heatmap', palette: ['#0b0614', '#9333ea', '#fb923c'] },
  { id: 'fx-44', index: 44, name: 'Oscilloscope Ribbon', category: 'Audio & Precision', description: 'Multi-trace glowing waveform ribbons across the screen', palette: ['#070b12', '#06b6d4', '#f8fafc'] },
  { id: 'fx-45', index: 45, name: 'Instrument Stem Layers', category: 'Audio & Precision', description: 'Four animated bands for Vocals, Keys, Bass, and Drums', palette: ['#0c1018', '#38bdf8', '#f59e0b'] },
  { id: 'fx-46', index: 46, name: 'Beat-Reactive Typography', category: 'Audio & Precision', description: 'Subtle kinetic song title pulses scaled to beat', palette: ['#0b0d12', '#e2e8f0', '#38bdf8'] },
  { id: 'fx-47', index: 47, name: 'Transition World Blend', category: 'Audio & Precision', description: 'Dual-orb crossfade visualization blending two song worlds', palette: ['#0c0f1a', '#ec4899', '#38bdf8'] },
  { id: 'fx-48', index: 48, name: 'Vinyl Groove Reflection', category: 'Audio & Precision', description: 'Spinning microscopic record grooves catching specular sheen', palette: ['#0a0a0c', '#71717a', '#f59e0b'] },
  { id: 'fx-49', index: 49, name: 'Audio Fingerprint Totem', category: 'Audio & Precision', description: 'Unique symmetrical harmonic crest derived from the song', palette: ['#0c1220', '#2dd4bf', '#fbbf24'] },
  { id: 'fx-50', index: 50, name: 'Spatial Sound Field', category: 'Audio & Precision', description: '3D Atmos sound-source radar orbiting the listening room', palette: ['#080c14', '#38bdf8', '#34d399'] },
];

export interface ActiveTimelineLayer {
  effectId: string;
  weight: number;
}

/**
 * Resolves which background effects are active at a given playback progress percentage (0..100),
 * supporting smooth overlap crossfades between multiple timeline clips.
 */
export function resolveTimelineEffects(
  progressPct: number,
  clips: TimelineClip[],
  fallbackEffectId: string
): ActiveTimelineLayer[] {
  const clamped = Math.max(0, Math.min(100, progressPct));
  const active: ActiveTimelineLayer[] = [];

  for (const clip of clips) {
    if (clamped >= clip.startPct && clamped <= clip.endPct) {
      const span = Math.max(1, clip.endPct - clip.startPct);
      const fadeZone = Math.min(8, span * 0.25);
      let envelope = 1;
      if (clamped - clip.startPct < fadeZone) {
        envelope = (clamped - clip.startPct) / fadeZone;
      } else if (clip.endPct - clamped < fadeZone) {
        envelope = (clip.endPct - clamped) / fadeZone;
      }
      active.push({
        effectId: clip.effectId,
        weight: Math.max(0.08, Math.min(1, clip.opacity * envelope)),
      });
    }
  }

  if (active.length === 0) {
    return [{ effectId: fallbackEffectId, weight: 1 }];
  }
  return active;
}

export function getVisualEffectById(id: string): VisualEffectDef {
  return VISUAL_EFFECTS.find((e) => e.id === id) ?? VISUAL_EFFECTS[0];
}
