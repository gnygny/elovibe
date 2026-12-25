import type {
  AppSettings,
  ListeningPostcard,
  MixRecipe,
  Playlist,
  TasteProfile,
  VisualizerConfig,
} from './types';

const STORAGE_KEYS = {
  playlists: 'elovibe_playlists_v1',
  postcards: 'elovibe_postcards_v1',
  recipes: 'elovibe_recipes_v1',
  taste: 'elovibe_taste_v1',
  settings: 'elovibe_settings_v1',
  visuals: 'elovibe_visuals_v1',
  offlineIds: 'elovibe_offline_ids_v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  internetEnabled: false, // Strictly local without internet by default
  adaptiveAlbumTheme: false,
  vuStyle: 'analog-70s',
  vuColor: '#f59e0b',
  showTopAnalyzers: true,
  crossfadeSeconds: 4,
  quietTransitions: true,
  djTransitions: false,
  highResAudio: true,
  voiceCommandsEnabled: false,
  audioCuesEnabled: true,
  resolutionMode: 'hd-full',
  themeId: 'astra-obsidian',
  powerProfile: 'balanced',
};

export const DEFAULT_TASTE_PROFILE: TasteProfile = {
  excludedArtists: [],
  excludedGenres: [],
  excludedMoods: [],
  noExplicit: false,
  maxLoudnessDb: 0,
  activePersona: 'default',
  aiRecommendationsEnabled: true,
  playCounts: {
    'trk-01': 14,
    'trk-02': 11,
    'trk-03': 9,
    'trk-06': 16,
    'trk-11': 8,
    'trk-13': 10,
    'trk-17': 7,
    'trk-24': 12,
  },
  recentEras: ['2020s Modern', '1970s Hi-Fi', '2010s Indie', '1980s Analog'],
};

export const DEFAULT_VISUALIZER_CONFIG: VisualizerConfig = {
  mode: 'effect',
  activeEffectId: 'fx-01',
  active3dWorldId: 'world-01',
  worldPhysics: {
    gravity: 1.0,
    turbulence: 48,
    audioImpulse: 72,
    tactileRipple: true,
    autoOrbit: true,
  },
  timelineClips: [
    { id: 'clip-1', effectId: 'fx-01', startPct: 0, endPct: 38, opacity: 0.9 },
    { id: 'clip-2', effectId: 'fx-02', startPct: 30, endPct: 70, opacity: 0.9 },
    { id: 'clip-3', effectId: 'fx-31', startPct: 62, endPct: 100, opacity: 0.9 },
  ],
  useTimeline: false,
  customImageUrl: null,
  gradientColors: ['#0b1120', '#1e1b4b', '#0f766e'],
  gradientAngle: 135,
  softVivid: 62,
  organicGeometric: 48,
  stillKinetic: 58,
  quietMode: false,
  beatReactiveType: true,
  livingAlbumArt: true,
  spatialCanvasEnabled: true,
  auroraIntensity: 68,
  sceneBanner: null,
  savedPresets: [
    { id: 'vp-1', name: 'Velvet Studio Glow', effectId: 'fx-02', softVivid: 45, organicGeometric: 30, stillKinetic: 35 },
    { id: 'vp-2', name: 'Midnight Telemetry', effectId: 'fx-41', softVivid: 76, organicGeometric: 82, stillKinetic: 70 },
  ],
};

export const DEFAULT_PLAYLISTS: Playlist[] = [
  {
    id: 'pl-rainy-drive',
    name: 'Rainy Night Highway',
    description: 'Instrumental synthwave, nocturnal jazz, and sleek electronic pulses for late drives.',
    trackIds: ['trk-01', 'trk-03', 'trk-04', 'trk-17', 'trk-24'],
    createdAt: '2026-10-12T20:00:00Z',
    updatedAt: '2026-12-10T21:15:00Z',
    source: 'user',
    weatherReport: 'Electric steady opening, moody night cruise middle, bright horizon finish.',
  },
  {
    id: 'pl-warm-analog',
    name: '70s Hi-Fi & Warm Vinyl',
    description: 'High-resolution analog masters celebrating horn sections, Rhodes piano, and tube warmth.',
    trackIds: ['trk-03', 'trk-11', 'trk-09', 'trk-16', 'trk-20'],
    createdAt: '2026-11-04T14:30:00Z',
    updatedAt: '2026-12-18T11:00:00Z',
    source: 'user',
    weatherReport: 'Warm sunlit opening, soulful mid-tempo groove, serene vinyl fade.',
  },
  {
    id: 'pl-focus-sanctuary',
    name: 'Deep Focus Sanctuary',
    description: 'Felt piano, chillhop, and Nordic ambient curated to stay out of the way while you think.',
    trackIds: ['trk-06', 'trk-10', 'trk-12', 'trk-23', 'trk-17'],
    createdAt: '2026-11-22T09:10:00Z',
    updatedAt: '2026-12-20T08:40:00Z',
    source: 'local-ai',
    weatherReport: 'Misty stillness opening, warm focused calm middle, weightless quiet finish.',
  },
];

export const DEFAULT_POSTCARDS: ListeningPostcard[] = [
  {
    id: 'pc-1',
    trackId: 'trk-02',
    place: 'Highway 1 Coastal Overlook',
    note: 'Played with the windows down just as the Pacific mist turned amber.',
    createdAt: '2026-08-19T18:45:00Z',
  },
  {
    id: 'pc-2',
    trackId: 'trk-17',
    place: 'Night Express Car 4',
    note: 'City lights blurring past the window matched the koto arpeggio beat for beat.',
    createdAt: '2026-11-03T22:15:00Z',
  },
];

export const DEFAULT_RECIPES: MixRecipe[] = [
  {
    id: 'rec-1',
    name: 'Mostly Familiar, One Surprise Every Five',
    prompt: 'warm evening groove with subtle discoveries',
    chillIntense: 48,
    familiarSurprising: 28,
    backgroundFocus: 62,
    noLyrics: false,
    createdAt: '2026-12-01T12:00:00Z',
  },
  {
    id: 'rec-2',
    name: 'Rainy Night Instrumental Drive',
    prompt: 'something upbeat for a rainy-night drive, but no lyrics',
    chillIntense: 74,
    familiarSurprising: 42,
    backgroundFocus: 70,
    noLyrics: true,
    createdAt: '2026-12-09T22:00:00Z',
  },
];

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded — fail gracefully without crashing
  }
}

export const storage = {
  loadPlaylists: () => safeRead<Playlist[]>(STORAGE_KEYS.playlists, DEFAULT_PLAYLISTS),
  savePlaylists: (v: Playlist[]) => safeWrite(STORAGE_KEYS.playlists, v),

  loadPostcards: () => safeRead<ListeningPostcard[]>(STORAGE_KEYS.postcards, DEFAULT_POSTCARDS),
  savePostcards: (v: ListeningPostcard[]) => safeWrite(STORAGE_KEYS.postcards, v),

  loadRecipes: () => safeRead<MixRecipe[]>(STORAGE_KEYS.recipes, DEFAULT_RECIPES),
  saveRecipes: (v: MixRecipe[]) => safeWrite(STORAGE_KEYS.recipes, v),

  loadTaste: () => safeRead<TasteProfile>(STORAGE_KEYS.taste, DEFAULT_TASTE_PROFILE),
  saveTaste: (v: TasteProfile) => safeWrite(STORAGE_KEYS.taste, v),

  loadSettings: () => ({ ...DEFAULT_SETTINGS, ...safeRead<Partial<AppSettings>>(STORAGE_KEYS.settings, {}) }),
  saveSettings: (v: AppSettings) => safeWrite(STORAGE_KEYS.settings, v),

  loadVisuals: () => ({ ...DEFAULT_VISUALIZER_CONFIG, ...safeRead<Partial<VisualizerConfig>>(STORAGE_KEYS.visuals, {}) }),
  saveVisuals: (v: VisualizerConfig) => safeWrite(STORAGE_KEYS.visuals, v),

  loadOfflineIds: () => safeRead<string[] | null>(STORAGE_KEYS.offlineIds, null),
  saveOfflineIds: (v: string[]) => safeWrite(STORAGE_KEYS.offlineIds, v),
};
