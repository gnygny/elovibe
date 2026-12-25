export type ResolutionMode =
  | 'hd-full'
  | 'desktop'
  | 'compact'
  | 'miniplayer'
  | 'mobile'
  | 'widget';

export type AppSection =
  | 'studio'
  | 'playlists'
  | 'dsp'
  | 'visuals'
  | 'galaxy'
  | 'dj'
  | 'settings';

export type WaveformType = 'sine' | 'triangle' | 'sawtooth' | 'square';

export type InstrumentSpotlight = 'none' | 'vocals' | 'bass' | 'keys' | 'percussion';

export interface LyricLine {
  time: number;
  text: string;
  section?: string;
}

export interface SongSection {
  name: string;
  start: number;
  end: number;
  energy: number;
}

export interface SynthArrangement {
  rootMidi: number;
  scale: number[];
  chords: number[][];
  bassPattern: number[];
  melodyPattern: number[];
  drumStyle: 'none' | 'soft-brush' | 'four-floor' | 'breakbeat' | 'hiphop' | 'polyrhythm' | 'driving';
  leadWave: WaveformType;
  padWave: WaveformType;
  swing: number;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: number;
  era: string;
  season: 'Spring' | 'Summer' | 'Autumn' | 'Winter';
  genre: string;
  subgenre: string;
  duration: number; // seconds
  bpm: number;
  musicalKey: string;
  energy: number; // 0..100
  valence: number; // 0..100 (melancholic..uplifting)
  focusScore: number; // 0..100 (background..deep focus)
  acousticness: number; // 0..100
  familiarity: number; // 0..100
  hasLyrics: boolean;
  explicit: boolean;
  loudnessDb: number;
  sampleRate: number;
  bitDepth: number;
  format: 'FLAC' | 'ALAC' | 'WAV' | 'OPUS' | 'LOCAL';
  moods: string[];
  instruments: string[];
  textures: string[];
  themeSummary: string;
  lyrics: LyricLine[];
  sections: SongSection[];
  coverColors: [string, string, string];
  coverPattern: number;
  coverArtUrl?: string;
  audioUrl?: string; // ObjectURL for user-uploaded local files
  cachedOffline: boolean;
  sizeMb: number;
  galaxyPos: { x: number; y: number; z: number };
  arrangement: SynthArrangement;
}

export interface DspEffectsState {
  // Parameter bank 3-band EQ (-12 to +12 dB)
  bassGain: number;
  midGain: number;
  highGain: number;
  // 10-band graphic EQ (-12 to +12 dB)
  eqBands: number[];
  // Main effects rack
  filterFrequency: number; // 120 .. 20000 Hz
  decay: number; // 0.05 .. 1.0
  waveform: WaveformType;
  pan: number; // -1 .. +1 (Shuttle L/R balance)
  pitch: number; // 0.5 .. 1.5
  reverse: boolean;
  randomMod: number; // 0 .. 100
  dissonance: number; // 0 .. 100
  echoMix: number; // 0 .. 100
  echoTime: number; // 0.08 .. 0.85 s
  reverbMix: number; // 0 .. 100
  chorusMix: number; // 0 .. 100
  compressorThreshold: number; // -48 .. 0 dB
  compressorRatio: number; // 1 .. 20
  dolbyAtmos: boolean;
  spatialX: number; // -1 .. 1
  spatialY: number; // -1 .. 1
  spatialZ: number; // -1 .. 1
  spatialAutoOrbit: boolean;
  volumeNormalization: boolean;
  spotlight: InstrumentSpotlight;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: string;
  updatedAt: string;
  source: 'user' | 'local-ai' | 'gemini' | 'museum' | 'social';
  whyNotes?: Record<string, string>;
  weatherReport?: string;
  arcStyle?: string;
}

export interface ListeningPostcard {
  id: string;
  trackId: string;
  place: string;
  note: string;
  createdAt: string;
}

export interface MixRecipe {
  id: string;
  name: string;
  prompt: string;
  chillIntense: number;
  familiarSurprising: number;
  backgroundFocus: number;
  noLyrics: boolean;
  createdAt: string;
}

export interface TasteProfile {
  excludedArtists: string[];
  excludedGenres: string[];
  excludedMoods: string[];
  noExplicit: boolean;
  maxLoudnessDb: number; // e.g. -6 means nothing louder
  activePersona: 'default' | 'focus-work' | 'late-night' | 'workout' | 'discovery';
  aiRecommendationsEnabled: boolean;
  playCounts: Record<string, number>;
  recentEras: string[];
}

export interface TimelineClip {
  id: string;
  effectId: string;
  startPct: number; // 0 .. 100
  endPct: number; // 0 .. 100
  opacity: number; // 0.1 .. 1
}

export type PowerProfile = 'eco' | 'balanced' | 'ultra';

export interface WorldPhysicsSettings {
  gravity: number; // 0 .. 2 (1 = Earth 9.81 m/s^2)
  turbulence: number; // 0 .. 100 wind / fluid turbulence
  audioImpulse: number; // 0 .. 100 music-to-physics force coupling
  tactileRipple: boolean; // touch/pointer raycast shockwave physics
  autoOrbit: boolean;
}

export interface VisualizerConfig {
  mode: 'effect' | 'world-3d' | 'gradient' | 'image' | 'plasma' | 'aurora' | 'off';
  activeEffectId: string;
  active3dWorldId: string;
  worldPhysics: WorldPhysicsSettings;
  timelineClips: TimelineClip[];
  useTimeline: boolean;
  customImageUrl: string | null;
  gradientColors: [string, string, string];
  gradientAngle: number;
  softVivid: number; // 0 .. 100
  organicGeometric: number; // 0 .. 100
  stillKinetic: number; // 0 .. 100
  quietMode: boolean;
  beatReactiveType: boolean;
  livingAlbumArt: boolean;
  spatialCanvasEnabled: boolean;
  auroraIntensity: number;
  sceneBanner: string | null;
  savedPresets: Array<{
    id: string;
    name: string;
    effectId: string;
    softVivid: number;
    organicGeometric: number;
    stillKinetic: number;
  }>;
}

export interface AppSettings {
  internetEnabled: boolean; // Default false: strictly local without internet!
  adaptiveAlbumTheme: boolean;
  vuStyle: 'analog-70s' | 'led-bar';
  vuColor: string;
  showTopAnalyzers: boolean;
  crossfadeSeconds: number;
  quietTransitions: boolean;
  djTransitions: boolean;
  highResAudio: boolean;
  voiceCommandsEnabled: boolean;
  audioCuesEnabled: boolean;
  resolutionMode: ResolutionMode;
  themeId: string;
  powerProfile: PowerProfile;
}

export interface SocialMember {
  id: string;
  name: string;
  favoriteGenres: string[];
  energyPref: number;
  acousticPref: number;
}

export interface DiscoveryMission {
  id: string;
  title: string;
  description: string;
  targetType: 'genre' | 'instrument' | 'era';
  targetValue: string;
  completed: boolean;
}
