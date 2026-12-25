import type { PowerProfile, TimelineClip } from './types';

export type WorldArchetype =
  | 'volcanic-caldera'
  | 'alpine-glacier'
  | 'redwood-sanctuary'
  | 'desert-monolith'
  | 'neon-megacity'
  | 'orbital-station'
  | 'cyber-datavault'
  | 'magnetic-forge'
  | 'abyssal-trench'
  | 'storm-ocean'
  | 'mirror-saltflat'
  | 'coral-reef'
  | 'marble-cathedral'
  | 'floating-sanctuary'
  | 'clockwork-orrery'
  | 'crystal-cavern'
  | 'nebula-ringworld'
  | 'blackhole-horizon'
  | 'aurora-fjord'
  | 'bamboo-shrine';

export type TextureMaterialId =
  | 'basalt'
  | 'glacier'
  | 'moss-stone'
  | 'sandstone'
  | 'wet-asphalt'
  | 'brushed-titanium'
  | 'marble'
  | 'coral'
  | 'bronze'
  | 'obsidian';

export type PhysicsLawType =
  | 'ballistic-gravity'
  | 'fluid-buoyancy'
  | 'orbital-kepler'
  | 'harmonic-spring'
  | 'wind-turbulence'
  | 'magnetic-flux';

export interface World3DDefinition {
  id: string;
  index: number;
  name: string;
  category:
    | 'Volcanic & Earth'
    | 'Cyber & Sci-Fi'
    | 'Ocean & Fluid'
    | 'Mythic & Architecture'
    | 'Cosmic & Atmospheric';
  archetype: WorldArchetype;
  description: string;
  physicsLaw: PhysicsLawType;
  physicsSummary: string;
  groundTexture: TextureMaterialId;
  accentTexture: TextureMaterialId;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  keyLightColor: string;
  keyLightIntensity: number;
  hemiSky: string;
  hemiGround: string;
  emissiveColor: string;
  waterColor?: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export const AAA_3D_WORLDS: World3DDefinition[] = [
  {
    id: 'world-01',
    index: 1,
    name: 'Obsidian Volcanic Caldera',
    category: 'Volcanic & Earth',
    archetype: 'volcanic-caldera',
    description: 'Fractured basalt cliffs, molten magma channels, and rising thermal embers reacting to sub-bass tremors.',
    physicsLaw: 'ballistic-gravity',
    physicsSummary: 'Ballistic ember ejecta under gravity & bass seismic uplift',
    groundTexture: 'basalt',
    accentTexture: 'obsidian',
    skyTop: '#0d0708',
    skyHorizon: '#2a120d',
    fogColor: '#1f0e0a',
    fogDensity: 0.022,
    keyLightColor: '#ff7b3a',
    keyLightIntensity: 2.3,
    hemiSky: '#4a231c',
    hemiGround: '#1a0906',
    emissiveColor: '#ff5514',
    waterColor: '#ff3b08',
    cameraPos: [0, 7.5, 19],
    cameraTarget: [0, 2.2, 0],
  },
  {
    id: 'world-02',
    index: 2,
    name: 'Nordic Glacier Fjord',
    category: 'Volcanic & Earth',
    archetype: 'alpine-glacier',
    description: 'Carved ice spires, freezing fjord waters, and crisp snowfall drifting over glacial ridges.',
    physicsLaw: 'wind-turbulence',
    physicsSummary: 'Aerodynamic snow shear & buoyant ice shelf heave',
    groundTexture: 'glacier',
    accentTexture: 'basalt',
    skyTop: '#0b1829',
    skyHorizon: '#355c7d',
    fogColor: '#1f3b56',
    fogDensity: 0.018,
    keyLightColor: '#dbeafe',
    keyLightIntensity: 2.1,
    hemiSky: '#7dd3fc',
    hemiGround: '#1e293b',
    emissiveColor: '#38bdf8',
    waterColor: '#0c2d48',
    cameraPos: [10, 8.2, 18],
    cameraTarget: [0, 2.5, 0],
  },
  {
    id: 'world-03',
    index: 3,
    name: 'Ancient Redwood Sanctuary',
    category: 'Volcanic & Earth',
    archetype: 'redwood-sanctuary',
    description: 'Cathedral-scale mossy monolith trunks, firefly spores, and golden-hour forest shafts swaying with wind.',
    physicsLaw: 'wind-turbulence',
    physicsSummary: 'Cantilever canopy wind sway & warm spore drift',
    groundTexture: 'moss-stone',
    accentTexture: 'basalt',
    skyTop: '#0c1c16',
    skyHorizon: '#2e4736',
    fogColor: '#1a2f24',
    fogDensity: 0.024,
    keyLightColor: '#fde68a',
    keyLightIntensity: 2.0,
    hemiSky: '#6ee7b7',
    hemiGround: '#18241b',
    emissiveColor: '#a3e635',
    cameraPos: [-8, 5.2, 17],
    cameraTarget: [0, 3.8, 0],
  },
  {
    id: 'world-04',
    index: 4,
    name: 'Sahara Sandstone Monolith',
    category: 'Volcanic & Earth',
    archetype: 'desert-monolith',
    description: 'Wind-sculpted golden dunes framing an eroded sandstone obelisk vibrating with acoustic harmonic rings.',
    physicsLaw: 'harmonic-spring',
    physicsSummary: 'Acoustic sand-wave standing nodes & dune wind shear',
    groundTexture: 'sandstone',
    accentTexture: 'bronze',
    skyTop: '#1d1124',
    skyHorizon: '#c26b36',
    fogColor: '#6b3a22',
    fogDensity: 0.017,
    keyLightColor: '#fdba74',
    keyLightIntensity: 2.4,
    hemiSky: '#fb923c',
    hemiGround: '#3d1f12',
    emissiveColor: '#f59e0b',
    cameraPos: [9, 6.2, 18.5],
    cameraTarget: [0, 3.0, 0],
  },
  {
    id: 'world-05',
    index: 5,
    name: 'Neon Rain Megacity',
    category: 'Cyber & Sci-Fi',
    archetype: 'neon-megacity',
    description: 'Rain-slicked wet asphalt avenue flanked by towering brutalist arcologies, skybridges, and volumetric signage.',
    physicsLaw: 'ballistic-gravity',
    physicsSummary: 'Terminal-velocity rainfall & specular puddle ripples',
    groundTexture: 'wet-asphalt',
    accentTexture: 'brushed-titanium',
    skyTop: '#050811',
    skyHorizon: '#162447',
    fogColor: '#0e172a',
    fogDensity: 0.025,
    keyLightColor: '#38bdf8',
    keyLightIntensity: 1.9,
    hemiSky: '#3b82f6',
    hemiGround: '#090d16',
    emissiveColor: '#06b6d4',
    waterColor: '#081120',
    cameraPos: [0, 6.0, 20],
    cameraTarget: [0, 4.0, -4],
  },
  {
    id: 'world-06',
    index: 6,
    name: 'Orbital Drydock Station',
    category: 'Cyber & Sci-Fi',
    archetype: 'orbital-station',
    description: 'Machined titanium centrifuge rings, docked starship truss, and zero-G debris orbiting a planetary limb.',
    physicsLaw: 'orbital-kepler',
    physicsSummary: 'Keplerian ring angular momentum & thruster impulses',
    groundTexture: 'brushed-titanium',
    accentTexture: 'obsidian',
    skyTop: '#03050a',
    skyHorizon: '#0e1e36',
    fogColor: '#050a14',
    fogDensity: 0.012,
    keyLightColor: '#e2e8f0',
    keyLightIntensity: 2.4,
    hemiSky: '#60a5fa',
    hemiGround: '#0f172a',
    emissiveColor: '#38bdf8',
    cameraPos: [12, 8.5, 16],
    cameraTarget: [0, 1.5, 0],
  },
  {
    id: 'world-07',
    index: 7,
    name: 'Quantum Data Vault',
    category: 'Cyber & Sci-Fi',
    archetype: 'cyber-datavault',
    description: 'Suspended crystalline server pylons rising on spring actuators over an illuminated acoustic floor matrix.',
    physicsLaw: 'harmonic-spring',
    physicsSummary: 'Damped harmonic pillar actuators driven by FFT bands',
    groundTexture: 'obsidian',
    accentTexture: 'brushed-titanium',
    skyTop: '#040911',
    skyHorizon: '#10263b',
    fogColor: '#071322',
    fogDensity: 0.022,
    keyLightColor: '#67e8f9',
    keyLightIntensity: 2.1,
    hemiSky: '#22d3ee',
    hemiGround: '#08101c',
    emissiveColor: '#22d3ee',
    cameraPos: [11, 7.5, 16],
    cameraTarget: [0, 2.5, 0],
  },
  {
    id: 'world-08',
    index: 8,
    name: 'Ferrofluid Magnetic Forge',
    category: 'Cyber & Sci-Fi',
    archetype: 'magnetic-forge',
    description: 'Liquid-chrome ferrofluid spikes morphing inside an industrial copper induction coil reactor.',
    physicsLaw: 'magnetic-flux',
    physicsSummary: 'Magnetic flux field alignment & surface-tension spikes',
    groundTexture: 'brushed-titanium',
    accentTexture: 'bronze',
    skyTop: '#09090b',
    skyHorizon: '#292018',
    fogColor: '#14110f',
    fogDensity: 0.02,
    keyLightColor: '#f59e0b',
    keyLightIntensity: 2.3,
    hemiSky: '#94a3b8',
    hemiGround: '#1c1917',
    emissiveColor: '#f97316',
    cameraPos: [0, 6.2, 16.5],
    cameraTarget: [0, 2.6, 0],
  },
  {
    id: 'world-09',
    index: 9,
    name: 'Bioluminescent Abyssal Trench',
    category: 'Ocean & Fluid',
    archetype: 'abyssal-trench',
    description: 'Deep-sea hydrothermal vents, drifting luminous medusae, and pressure currents undulating with bass swells.',
    physicsLaw: 'fluid-buoyancy',
    physicsSummary: 'Archimedes buoyancy, drag damping & benthic currents',
    groundTexture: 'basalt',
    accentTexture: 'coral',
    skyTop: '#020914',
    skyHorizon: '#06263d',
    fogColor: '#031526',
    fogDensity: 0.028,
    keyLightColor: '#2dd4bf',
    keyLightIntensity: 1.9,
    hemiSky: '#0ea5e9',
    hemiGround: '#020617',
    emissiveColor: '#2dd4bf',
    waterColor: '#021a2e',
    cameraPos: [0, 6.8, 18],
    cameraTarget: [0, 2.5, 0],
  },
  {
    id: 'world-10',
    index: 10,
    name: 'North Atlantic Storm Sea',
    category: 'Ocean & Fluid',
    archetype: 'storm-ocean',
    description: 'Rolling Gerstner ocean swells crashing around an iron lighthouse beacon beneath sweeping lightning flashes.',
    physicsLaw: 'fluid-buoyancy',
    physicsSummary: 'Multi-directional Gerstner wave spectrum & buoy pitch',
    groundTexture: 'basalt',
    accentTexture: 'brushed-titanium',
    skyTop: '#070c14',
    skyHorizon: '#243447',
    fogColor: '#14202e',
    fogDensity: 0.02,
    keyLightColor: '#cbd5e1',
    keyLightIntensity: 2.0,
    hemiSky: '#64748b',
    hemiGround: '#0f172a',
    emissiveColor: '#facc15',
    waterColor: '#0a1f33',
    cameraPos: [12, 7.2, 17],
    cameraTarget: [0, 2.4, 0],
  },
  {
    id: 'world-11',
    index: 11,
    name: 'Salar Mirror Salt Flat',
    category: 'Ocean & Fluid',
    archetype: 'mirror-saltflat',
    description: 'Infinite shallow reflective salt lake mirroring geometric twilight arches and concentric acoustic ripples.',
    physicsLaw: 'harmonic-spring',
    physicsSummary: 'Shallow-water wave propagation & mirror reflection',
    groundTexture: 'glacier',
    accentTexture: 'marble',
    skyTop: '#161129',
    skyHorizon: '#d97757',
    fogColor: '#4a3548',
    fogDensity: 0.014,
    keyLightColor: '#fed7aa',
    keyLightIntensity: 2.2,
    hemiSky: '#c084fc',
    hemiGround: '#1e1b4b',
    emissiveColor: '#f472b6',
    waterColor: '#1f2438',
    cameraPos: [0, 4.8, 19],
    cameraTarget: [0, 2.6, 0],
  },
  {
    id: 'world-12',
    index: 12,
    name: 'Sunlit Pelagic Coral Reef',
    category: 'Ocean & Fluid',
    archetype: 'coral-reef',
    description: 'Caustic-drenched limestone reef arches, swaying kelp ribbons, and schooling reef fish orbiting melodies.',
    physicsLaw: 'fluid-buoyancy',
    physicsSummary: 'Flocking current drift & underwater caustic wave refraction',
    groundTexture: 'coral',
    accentTexture: 'sandstone',
    skyTop: '#06334a',
    skyHorizon: '#0e7490',
    fogColor: '#084b66',
    fogDensity: 0.022,
    keyLightColor: '#67e8f9',
    keyLightIntensity: 2.3,
    hemiSky: '#38bdf8',
    hemiGround: '#082f49',
    emissiveColor: '#fb7185',
    waterColor: '#064e63',
    cameraPos: [-9, 6.2, 17],
    cameraTarget: [0, 2.2, 0],
  },
  {
    id: 'world-13',
    index: 13,
    name: 'Sunken Marble Cathedral',
    category: 'Mythic & Architecture',
    archetype: 'marble-cathedral',
    description: 'Fluted travertine colonnades, rose-window light beams, and resonant stone arches bathed in amber dusk.',
    physicsLaw: 'harmonic-spring',
    physicsSummary: 'Acoustic cathedral standing resonance & dust thermals',
    groundTexture: 'marble',
    accentTexture: 'bronze',
    skyTop: '#141118',
    skyHorizon: '#423228',
    fogColor: '#241d1c',
    fogDensity: 0.022,
    keyLightColor: '#fde68a',
    keyLightIntensity: 2.2,
    hemiSky: '#d6d3d1',
    hemiGround: '#1c1917',
    emissiveColor: '#f59e0b',
    waterColor: '#14171f',
    cameraPos: [0, 5.5, 19.5],
    cameraTarget: [0, 3.5, 0],
  },
  {
    id: 'world-14',
    index: 14,
    name: 'Floating Ruin Sanctuary',
    category: 'Mythic & Architecture',
    archetype: 'floating-sanctuary',
    description: 'Tapered levitating stone islands tethered by luminous energy filaments above a sunlit sea of clouds.',
    physicsLaw: 'orbital-kepler',
    physicsSummary: 'Anti-gravity levitation springs & orbiting rune shards',
    groundTexture: 'moss-stone',
    accentTexture: 'marble',
    skyTop: '#0f203c',
    skyHorizon: '#8fb8de',
    fogColor: '#486c91',
    fogDensity: 0.015,
    keyLightColor: '#fef3c7',
    keyLightIntensity: 2.3,
    hemiSky: '#93c5fd',
    hemiGround: '#1e3a5f',
    emissiveColor: '#38bdf8',
    cameraPos: [10, 8.0, 18],
    cameraTarget: [0, 3.0, 0],
  },
  {
    id: 'world-15',
    index: 15,
    name: 'Brass Clockwork Orrery',
    category: 'Mythic & Architecture',
    archetype: 'clockwork-orrery',
    description: 'Interlocking hammered-bronze astrolabe rings, precision pendulum escapements, and celestial brass spheres.',
    physicsLaw: 'orbital-kepler',
    physicsSummary: 'Gear-ratio angular coupling & pendulum harmonic swing',
    groundTexture: 'bronze',
    accentTexture: 'obsidian',
    skyTop: '#0c0907',
    skyHorizon: '#332417',
    fogColor: '#1a130d',
    fogDensity: 0.018,
    keyLightColor: '#fbbf24',
    keyLightIntensity: 2.4,
    hemiSky: '#fcd34d',
    hemiGround: '#1c140d',
    emissiveColor: '#f59e0b',
    cameraPos: [10, 7.2, 16.5],
    cameraTarget: [0, 3.0, 0],
  },
  {
    id: 'world-16',
    index: 16,
    name: 'Amethyst Crystal Cavern',
    category: 'Mythic & Architecture',
    archetype: 'crystal-cavern',
    description: 'Subterranean quartz and amethyst clusters refracting harmonic light shafts across an underground mirror pool.',
    physicsLaw: 'magnetic-flux',
    physicsSummary: 'Piezoelectric crystal shimmer & cavern echo waves',
    groundTexture: 'obsidian',
    accentTexture: 'glacier',
    skyTop: '#090614',
    skyHorizon: '#2a1647',
    fogColor: '#150c29',
    fogDensity: 0.024,
    keyLightColor: '#e9d5ff',
    keyLightIntensity: 2.0,
    hemiSky: '#a855f7',
    hemiGround: '#0f0720',
    emissiveColor: '#c084fc',
    waterColor: '#0d071f',
    cameraPos: [-8, 5.8, 17.5],
    cameraTarget: [0, 2.5, 0],
  },
  {
    id: 'world-17',
    index: 17,
    name: 'Saturnine Nebula Ringworld',
    category: 'Cosmic & Atmospheric',
    archetype: 'nebula-ringworld',
    description: 'Crystalline planetary rings, tumbling asteroid belt, and twin moons illuminated by warm nebula scatter.',
    physicsLaw: 'orbital-kepler',
    physicsSummary: 'N-body Keplerian ring drift & bass gravitational pulse',
    groundTexture: 'obsidian',
    accentTexture: 'sandstone',
    skyTop: '#05040d',
    skyHorizon: '#26183d',
    fogColor: '#0e0a1c',
    fogDensity: 0.011,
    keyLightColor: '#fde68a',
    keyLightIntensity: 2.3,
    hemiSky: '#818cf8',
    hemiGround: '#0c0a18',
    emissiveColor: '#a78bfa',
    cameraPos: [12, 8.8, 17],
    cameraTarget: [0, 1.8, 0],
  },
  {
    id: 'world-18',
    index: 18,
    name: 'Gargantua Event Horizon',
    category: 'Cosmic & Atmospheric',
    archetype: 'blackhole-horizon',
    description: 'Relativistic accretion disk spiraling around a dark singularity with gravitational lensing halo arcs.',
    physicsLaw: 'orbital-kepler',
    physicsSummary: 'Relativistic spiral infall & Doppler accretion glow',
    groundTexture: 'obsidian',
    accentTexture: 'bronze',
    skyTop: '#030306',
    skyHorizon: '#241409',
    fogColor: '#080504',
    fogDensity: 0.01,
    keyLightColor: '#fb923c',
    keyLightIntensity: 2.5,
    hemiSky: '#fdba74',
    hemiGround: '#090504',
    emissiveColor: '#f97316',
    cameraPos: [0, 4.8, 18.5],
    cameraTarget: [0, 2.4, 0],
  },
  {
    id: 'world-19',
    index: 19,
    name: 'Arctic Aurora Valley',
    category: 'Cosmic & Atmospheric',
    archetype: 'aurora-fjord',
    description: 'Snow-blanketed pine ridges beneath towering magnetic aurora curtains shimmering across a starlit dome.',
    physicsLaw: 'magnetic-flux',
    physicsSummary: 'Geomagnetic curtain ripples & sub-zero snow drift',
    groundTexture: 'glacier',
    accentTexture: 'moss-stone',
    skyTop: '#030c14',
    skyHorizon: '#0e3633',
    fogColor: '#071f24',
    fogDensity: 0.018,
    keyLightColor: '#5eead4',
    keyLightIntensity: 2.0,
    hemiSky: '#34d399',
    hemiGround: '#081b21',
    emissiveColor: '#10b981',
    waterColor: '#041d24',
    cameraPos: [0, 6.2, 19],
    cameraTarget: [0, 3.2, 0],
  },
  {
    id: 'world-20',
    index: 20,
    name: 'Kyoto Mist Bamboo Shrine',
    category: 'Cosmic & Atmospheric',
    archetype: 'bamboo-shrine',
    description: 'Vermilion torii gate, stepping stones over a koi mirror pond, swaying bamboo stalks, and warm paper lanterns.',
    physicsLaw: 'wind-turbulence',
    physicsSummary: 'Flexible bamboo wind bend, lantern pendulum & pond ripples',
    groundTexture: 'moss-stone',
    accentTexture: 'bronze',
    skyTop: '#0b1018',
    skyHorizon: '#2c2224',
    fogColor: '#1a171c',
    fogDensity: 0.023,
    keyLightColor: '#fca5a5',
    keyLightIntensity: 2.1,
    hemiSky: '#94a3b8',
    hemiGround: '#141a16',
    emissiveColor: '#f43f5e',
    waterColor: '#0a161b',
    cameraPos: [0, 5.2, 18.5],
    cameraTarget: [0, 2.8, 0],
  },
];

export function getWorld3DById(id: string): World3DDefinition {
  return AAA_3D_WORLDS.find((w) => w.id === id) ?? AAA_3D_WORLDS[0];
}

/* ============================================================================
   PURE PHYSICS & UI HELPERS (Unit-tested via node:test)
   ============================================================================ */

export interface VuBallisticsState {
  position: number; // 0..1.15 (+3dB overshoot range)
  velocity: number;
  peakHold: number;
  peakHoldFrames: number;
}

/**
 * 2nd-order damped spring-mass galvanometer simulation (ANSI C16.5 / IEC 60268-17 feel).
 * Realistic needle inertia, crisp attack, subtle physical overshoot on hot transients, and peak-hold latch.
 */
export function stepVuBallistics(
  state: VuBallisticsState,
  targetLevel: number,
  dtSec: number
): VuBallisticsState {
  const dt = Math.max(0.004, Math.min(0.05, dtSec));
  const clampedTarget = Math.max(0, Math.min(1.12, targetLevel));
  const stiffness = clampedTarget > state.position ? 195 : 105; // faster rise, smooth warm decay
  const damping = clampedTarget > state.position ? 19.5 : 15.5;

  const accel = (clampedTarget - state.position) * stiffness - state.velocity * damping;
  const nextVel = state.velocity + accel * dt;
  const nextPos = Math.max(0, Math.min(1.15, state.position + nextVel * dt));

  let peakHold = state.peakHold;
  let peakHoldFrames = state.peakHoldFrames;
  if (nextPos >= peakHold) {
    peakHold = nextPos;
    peakHoldFrames = 26;
  } else if (peakHoldFrames > 0) {
    peakHoldFrames -= 1;
  } else {
    peakHold = Math.max(nextPos, peakHold - 0.55 * dt);
  }

  return {
    position: nextPos,
    velocity: nextPos <= 0 && nextVel < 0 ? 0 : nextVel,
    peakHold,
    peakHoldFrames,
  };
}

/** Deterministic drag-and-drop list reorder helper */
export function reorderList<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

/** Drag a timeline clip horizontally while preserving clip duration within [0, 100] */
export function repositionClip(clip: TimelineClip, deltaPct: number): TimelineClip {
  const duration = Math.max(5, clip.endPct - clip.startPct);
  const nextStart = Math.round(Math.max(0, Math.min(100 - duration, clip.startPct + deltaPct)));
  return {
    ...clip,
    startPct: nextStart,
    endPct: Math.min(100, nextStart + duration),
  };
}

export interface PerformanceBudget {
  maxDpr: number;
  targetFps: number;
  analyzerIntervalMs: number;
  backdropIntervalMs: number;
  enableShadows: boolean;
  instanceScale: number; // 0.5 .. 1.0 multiplier for instanced particles/props
}

/** Computes strict CPU/GPU rendering budgets from user PowerProfile + software-WebGL detection */
export function getPerformanceBudget(
  profile: PowerProfile,
  isSoftwareGl: boolean,
  quietMode: boolean
): PerformanceBudget {
  if (isSoftwareGl) {
    return {
      maxDpr: 1,
      targetFps: 15,
      analyzerIntervalMs: quietMode ? 140 : 65,
      backdropIntervalMs: quietMode ? 160 : 80,
      enableShadows: false,
      instanceScale: 1.0, // Keep identical scene content per threejs skill; only reduce GPU cost!
    };
  }
  if (profile === 'eco' || quietMode) {
    return {
      maxDpr: 1,
      targetFps: 30,
      analyzerIntervalMs: 75,
      backdropIntervalMs: 90,
      enableShadows: false,
      instanceScale: 0.7,
    };
  }
  if (profile === 'ultra') {
    return {
      maxDpr: 2,
      targetFps: 60,
      analyzerIntervalMs: 22,
      backdropIntervalMs: 30,
      enableShadows: true,
      instanceScale: 1.0,
    };
  }
  // Balanced default: ultra crisp with low GPU/CPU draw
  return {
    maxDpr: 1.5,
    targetFps: 45,
    analyzerIntervalMs: 40,
    backdropIntervalMs: 50,
    enableShadows: true,
    instanceScale: 0.9,
  };
}
