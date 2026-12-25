export interface PlayerTheme {
  id: string;
  name: string;
  category: 'Studio Dark' | 'Vintage 70s Hi-Fi' | 'Daylight & Paper' | 'Cinema & Synth' | 'Organic & Earth';
  isLight: boolean;
  vars: {
    '--bg-canvas': string;
    '--bg-surface': string;
    '--bg-elevated': string;
    '--bg-deck': string;
    '--border-subtle': string;
    '--border-strong': string;
    '--text-primary': string;
    '--text-secondary': string;
    '--text-muted': string;
    '--accent': string;
    '--accent-contrast': string;
    '--accent-soft': string;
    '--vu-face': string;
    '--vu-glow': string;
    '--vu-needle': string;
    '--vu-scale': string;
    '--oled-bg': string;
    '--oled-fg': string;
  };
}

interface ThemeSeed {
  id: string;
  name: string;
  category: PlayerTheme['category'];
  isLight: boolean;
  canvas: string;
  surface: string;
  elevated: string;
  deck: string;
  accent: string;
  vuFace: string;
  vuGlow: string;
  vuNeedle: string;
  oledFg: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildTheme(seed: ThemeSeed): PlayerTheme {
  const isLight = seed.isLight;
  return {
    id: seed.id,
    name: seed.name,
    category: seed.category,
    isLight,
    vars: {
      '--bg-canvas': seed.canvas,
      '--bg-surface': seed.surface,
      '--bg-elevated': seed.elevated,
      '--bg-deck': seed.deck,
      '--border-subtle': isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.08)',
      '--border-strong': isLight ? 'rgba(15, 23, 42, 0.20)' : 'rgba(255, 255, 255, 0.16)',
      '--text-primary': isLight ? '#0f172a' : '#f1f5f9',
      '--text-secondary': isLight ? '#475569' : '#94a3b8',
      '--text-muted': isLight ? '#64748b' : '#64748b',
      '--accent': seed.accent,
      '--accent-contrast': isLight ? '#ffffff' : '#071018',
      '--accent-soft': hexToRgba(seed.accent, isLight ? 0.14 : 0.18),
      '--vu-face': seed.vuFace,
      '--vu-glow': seed.vuGlow,
      '--vu-needle': seed.vuNeedle,
      '--vu-scale': isLight ? '#1e293b' : '#fef3c7',
      '--oled-bg': isLight ? '#0f172a' : '#06080c',
      '--oled-fg': seed.oledFg,
    },
  };
}

const THEME_SEEDS: ThemeSeed[] = [
  // 1-10: Studio Dark
  { id: 'astra-obsidian', name: 'Astra Obsidian', category: 'Studio Dark', isLight: false, canvas: '#090b10', surface: '#11151e', elevated: '#181e2b', deck: '#0d1017', accent: '#38bdf8', vuFace: '#19140e', vuGlow: '#f59e0b', vuNeedle: '#ef4444', oledFg: '#38bdf8' },
  { id: 'melosik-noir', name: 'Melosik Warm Noir', category: 'Studio Dark', isLight: false, canvas: '#141115', surface: '#1d1920', elevated: '#27222c', deck: '#18141a', accent: '#5eead4', vuFace: '#1c1712', vuGlow: '#fbbf24', vuNeedle: '#f97316', oledFg: '#5eead4' },
  { id: 'mtoc-graphite', name: 'MTOC Deep Graphite', category: 'Studio Dark', isLight: false, canvas: '#0f1116', surface: '#171b24', elevated: '#212735', deck: '#13161e', accent: '#818cf8', vuFace: '#181512', vuGlow: '#f59e0b', vuNeedle: '#fb7185', oledFg: '#a5b4fc' },
  { id: 'mastering-slate', name: 'Mastering Slate', category: 'Studio Dark', isLight: false, canvas: '#0b0f17', surface: '#131a27', elevated: '#1c2638', deck: '#0e141f', accent: '#60a5fa', vuFace: '#161b22', vuGlow: '#38bdf8', vuNeedle: '#ef4444', oledFg: '#60a5fa' },
  { id: 'carbon-rack', name: 'Carbon Rack 19"', category: 'Studio Dark', isLight: false, canvas: '#0a0a0c', surface: '#141418', elevated: '#1f1f25', deck: '#101014', accent: '#f97316', vuFace: '#19140c', vuGlow: '#fb923c', vuNeedle: '#ef4444', oledFg: '#fb923c' },
  { id: 'cobalt-console', name: 'Cobalt Console', category: 'Studio Dark', isLight: false, canvas: '#070c18', surface: '#0f172a', elevated: '#192642', deck: '#0b1120', accent: '#22d3ee', vuFace: '#0b1829', vuGlow: '#22d3ee', vuNeedle: '#f43f5e', oledFg: '#22d3ee' },
  { id: 'titanium-monolith', name: 'Titanium Monolith', category: 'Studio Dark', isLight: false, canvas: '#111214', surface: '#1a1c20', elevated: '#24272d', deck: '#15171a', accent: '#e2e8f0', vuFace: '#1c1a16', vuGlow: '#fcd34d', vuNeedle: '#ef4444', oledFg: '#e2e8f0' },
  { id: 'emerald-patchbay', name: 'Emerald Patchbay', category: 'Studio Dark', isLight: false, canvas: '#07110e', surface: '#0e1d18', elevated: '#152b24', deck: '#0b1713', accent: '#34d399', vuFace: '#0f1f19', vuGlow: '#34d399', vuNeedle: '#f59e0b', oledFg: '#34d399' },
  { id: 'abyssal-sub', name: 'Abyssal Sub', category: 'Studio Dark', isLight: false, canvas: '#050810', surface: '#0b1120', elevated: '#131d36', deck: '#080d18', accent: '#3b82f6', vuFace: '#0d1526', vuGlow: '#60a5fa', vuNeedle: '#fb7185', oledFg: '#60a5fa' },
  { id: 'onyx-crimson', name: 'Onyx Crimson', category: 'Studio Dark', isLight: false, canvas: '#0d090b', surface: '#181115', elevated: '#241a20', deck: '#120d10', accent: '#f43f5e', vuFace: '#1f1215', vuGlow: '#fb7185', vuNeedle: '#facc15', oledFg: '#fb7185' },

  // 11-20: Vintage 70s Hi-Fi
  { id: 'marantz-1974', name: 'Marantz Blue 1974', category: 'Vintage 70s Hi-Fi', isLight: false, canvas: '#0d1117', surface: '#161d27', elevated: '#202a38', deck: '#121820', accent: '#38bdf8', vuFace: '#0b2239', vuGlow: '#38bdf8', vuNeedle: '#fb923c', oledFg: '#7dd3fc' },
  { id: 'mcintosh-glass', name: 'McIntosh Blue Glass', category: 'Vintage 70s Hi-Fi', isLight: false, canvas: '#080b10', surface: '#10151e', elevated: '#18202e', deck: '#0c1018', accent: '#2563eb', vuFace: '#0a2540', vuGlow: '#60a5fa', vuNeedle: '#ffffff', oledFg: '#34d399' },
  { id: 'pioneer-silver', name: 'Pioneer Silver Face', category: 'Vintage 70s Hi-Fi', isLight: true, canvas: '#e5e7eb', surface: '#f3f4f6', elevated: '#ffffff', deck: '#d1d5db', accent: '#d97706', vuFace: '#fef3c7', vuGlow: '#f59e0b', vuNeedle: '#dc2626', oledFg: '#fbbf24' },
  { id: 'sansui-walnut', name: 'Sansui Walnut Amber', category: 'Vintage 70s Hi-Fi', isLight: false, canvas: '#140f0c', surface: '#211914', elevated: '#2e231c', deck: '#1a1410', accent: '#f59e0b', vuFace: '#271b0e', vuGlow: '#fbbf24', vuNeedle: '#ef4444', oledFg: '#fbbf24' },
  { id: 'technics-1200', name: 'Technics 1200 MK2', category: 'Vintage 70s Hi-Fi', isLight: false, canvas: '#121316', surface: '#1c1e22', elevated: '#282b31', deck: '#17191d', accent: '#ef4444', vuFace: '#1c1813', vuGlow: '#f59e0b', vuNeedle: '#ef4444', oledFg: '#f87171' },
  { id: 'revox-reel', name: 'Revox Reel-to-Reel', category: 'Vintage 70s Hi-Fi', isLight: false, canvas: '#141513', surface: '#1f211e', elevated: '#2b2e29', deck: '#191b18', accent: '#84cc16', vuFace: '#242116', vuGlow: '#fde047', vuNeedle: '#dc2626', oledFg: '#bef264' },
  { id: 'braun-atelier', name: 'Braun Atelier Dieter', category: 'Vintage 70s Hi-Fi', isLight: true, canvas: '#f1f0ec', surface: '#faf9f6', elevated: '#ffffff', deck: '#e6e4de', accent: '#ea580c', vuFace: '#faf5e8', vuGlow: '#ea580c', vuNeedle: '#dc2626', oledFg: '#fb923c' },
  { id: 'nakamichi-dragon', name: 'Nakamichi Dragon', category: 'Vintage 70s Hi-Fi', isLight: false, canvas: '#0d0c0b', surface: '#181614', elevated: '#24211e', deck: '#131110', accent: '#f97316', vuFace: '#1a130b', vuGlow: '#f97316', vuNeedle: '#ef4444', oledFg: '#fb923c' },
  { id: 'accuphase-gold', name: 'Accuphase Champagne', category: 'Vintage 70s Hi-Fi', isLight: false, canvas: '#16140f', surface: '#221f17', elevated: '#302c21', deck: '#1c1913', accent: '#eab308', vuFace: '#2b2412', vuGlow: '#facc15', vuNeedle: '#dc2626', oledFg: '#fde047' },
  { id: 'nagra-field', name: 'Nagra Field Recorder', category: 'Vintage 70s Hi-Fi', isLight: false, canvas: '#121514', surface: '#1c211f', elevated: '#262d2a', deck: '#171b19', accent: '#10b981', vuFace: '#1c1a12', vuGlow: '#fde047', vuNeedle: '#ef4444', oledFg: '#34d399' },

  // 21-30: Daylight & Paper
  { id: 'nordic-alabaster', name: 'Nordic Alabaster', category: 'Daylight & Paper', isLight: true, canvas: '#f8fafc', surface: '#ffffff', elevated: '#f1f5f9', deck: '#e2e8f0', accent: '#0284c7', vuFace: '#fef9c3', vuGlow: '#d97706', vuNeedle: '#dc2626', oledFg: '#38bdf8' },
  { id: 'kyoto-washi', name: 'Kyoto Washi Paper', category: 'Daylight & Paper', isLight: true, canvas: '#f6f3ec', surface: '#fcfbf7', elevated: '#ece7dc', deck: '#e4dfd3', accent: '#b45309', vuFace: '#fef3c7', vuGlow: '#d97706', vuNeedle: '#b91c1c', oledFg: '#f59e0b' },
  { id: 'swiss-grid', name: 'Swiss Editorial Grid', category: 'Daylight & Paper', isLight: true, canvas: '#f4f4f5', surface: '#ffffff', elevated: '#e4e4e7', deck: '#e4e4e7', accent: '#dc2626', vuFace: '#fffbeb', vuGlow: '#f59e0b', vuNeedle: '#dc2626', oledFg: '#f87171' },
  { id: 'glacier-frost', name: 'Glacier Frost', category: 'Daylight & Paper', isLight: true, canvas: '#eff6ff', surface: '#ffffff', elevated: '#dbeafe', deck: '#e0f2fe', accent: '#2563eb', vuFace: '#e0f2fe', vuGlow: '#0284c7', vuNeedle: '#e11d48', oledFg: '#60a5fa' },
  { id: 'sage-pavilion', name: 'Sage Pavilion', category: 'Daylight & Paper', isLight: true, canvas: '#f2f7f4', surface: '#ffffff', elevated: '#e2efe7', deck: '#dce9e1', accent: '#059669', vuFace: '#ecfdf5', vuGlow: '#10b981', vuNeedle: '#dc2626', oledFg: '#34d399' },
  { id: 'sandstone-studio', name: 'Sandstone Studio', category: 'Daylight & Paper', isLight: true, canvas: '#f5f0e8', surface: '#fdfbf7', elevated: '#eae1d3', deck: '#e3d8c7', accent: '#c2410c', vuFace: '#ffedd5', vuGlow: '#ea580c', vuNeedle: '#dc2626', oledFg: '#fb923c' },
  { id: 'porcelain-cobalt', name: 'Porcelain Cobalt', category: 'Daylight & Paper', isLight: true, canvas: '#f5f7fb', surface: '#ffffff', elevated: '#e6ebf5', deck: '#dde4f0', accent: '#1d4ed8', vuFace: '#eff6ff', vuGlow: '#3b82f6', vuNeedle: '#dc2626', oledFg: '#60a5fa' },
  { id: 'mint-drafting', name: 'Mint Drafting Table', category: 'Daylight & Paper', isLight: true, canvas: '#f0fdfa', surface: '#ffffff', elevated: '#ccfbf1', deck: '#d9f7f2', accent: '#0d9488', vuFace: '#f0fdfa', vuGlow: '#14b8a6', vuNeedle: '#e11d48', oledFg: '#2dd4bf' },
  { id: 'lilac-daylight', name: 'Lilac Daylight', category: 'Daylight & Paper', isLight: true, canvas: '#f6f4fb', surface: '#ffffff', elevated: '#ebe6f7', deck: '#e4ddf5', accent: '#7c3aed', vuFace: '#f5f3ff', vuGlow: '#8b5cf6', vuNeedle: '#e11d48', oledFg: '#a78bfa' },
  { id: 'linen-monochrome', name: 'Linen Monochrome', category: 'Daylight & Paper', isLight: true, canvas: '#f5f5f4', surface: '#ffffff', elevated: '#e7e5e4', deck: '#e7e5e4', accent: '#18181b', vuFace: '#fefce8', vuGlow: '#ca8a04', vuNeedle: '#dc2626', oledFg: '#facc15' },

  // 31-40: Cinema & Synth
  { id: 'shibuya-rain', name: 'Shibuya Rain', category: 'Cinema & Synth', isLight: false, canvas: '#090b16', surface: '#12162a', elevated: '#1c2240', deck: '#0e1121', accent: '#06b6d4', vuFace: '#0b1829', vuGlow: '#06b6d4', vuNeedle: '#f43f5e', oledFg: '#22d3ee' },
  { id: 'outrun-dusk', name: 'Outrun Dusk', category: 'Cinema & Synth', isLight: false, canvas: '#12091a', surface: '#1e102b', elevated: '#2d1940', deck: '#180c22', accent: '#ec4899', vuFace: '#240f2e', vuGlow: '#ec4899', vuNeedle: '#38bdf8', oledFg: '#f472b6' },
  { id: 'blade-amber', name: 'Blade Amber Rain', category: 'Cinema & Synth', isLight: false, canvas: '#0c0a08', surface: '#181410', elevated: '#261f18', deck: '#120f0c', accent: '#f59e0b', vuFace: '#241809', vuGlow: '#f59e0b', vuNeedle: '#ef4444', oledFg: '#fbbf24' },
  { id: 'aurora-polar', name: 'Aurora Polar', category: 'Cinema & Synth', isLight: false, canvas: '#060e12', surface: '#0c1b22', elevated: '#142b36', deck: '#09151b', accent: '#2dd4bf', vuFace: '#092226', vuGlow: '#2dd4bf', vuNeedle: '#facc15', oledFg: '#5eead4' },
  { id: 'solaris-crimson', name: 'Solaris Crimson', category: 'Cinema & Synth', isLight: false, canvas: '#14080a', surface: '#220e12', elevated: '#33151b', deck: '#1b0b0e', accent: '#fb7185', vuFace: '#291015', vuGlow: '#fb7185', vuNeedle: '#fde047', oledFg: '#fda4af' },
  { id: 'velvet-indigo', name: 'Velvet Indigo', category: 'Cinema & Synth', isLight: false, canvas: '#0b0a1a', surface: '#14132e', elevated: '#201e47', deck: '#100f24', accent: '#a78bfa', vuFace: '#161433', vuGlow: '#a78bfa', vuNeedle: '#f472b6', oledFg: '#c4b5fd' },
  { id: 'horizon-teal', name: 'Horizon Teal', category: 'Cinema & Synth', isLight: false, canvas: '#061214', surface: '#0c2024', elevated: '#133138', deck: '#09191c', accent: '#14b8a6', vuFace: '#0b2429', vuGlow: '#14b8a6', vuNeedle: '#fb923c', oledFg: '#2dd4bf' },
  { id: 'tokyo-magenta', name: 'Tokyo Skyline', category: 'Cinema & Synth', isLight: false, canvas: '#110914', surface: '#1d1022', elevated: '#2b1933', deck: '#170d1b', accent: '#e879f9', vuFace: '#210f29', vuGlow: '#e879f9', vuNeedle: '#38bdf8', oledFg: '#f0abfc' },
  { id: 'phosphor-crt', name: 'Phosphor CRT Green', category: 'Cinema & Synth', isLight: false, canvas: '#050c07', surface: '#0b180f', elevated: '#13281a', deck: '#08120b', accent: '#22c55e', vuFace: '#081a0e', vuGlow: '#22c55e', vuNeedle: '#facc15', oledFg: '#4ade80' },
  { id: 'ultraviolet-club', name: 'Ultraviolet Club', category: 'Cinema & Synth', isLight: false, canvas: '#0c0717', surface: '#160e29', elevated: '#231740', deck: '#110b20', accent: '#8b5cf6', vuFace: '#1a0f33', vuGlow: '#8b5cf6', vuNeedle: '#22d3ee', oledFg: '#a78bfa' },

  // 41-50: Organic & Earth
  { id: 'cedar-cabin', name: 'Cedar Cabin', category: 'Organic & Earth', isLight: false, canvas: '#140f0c', surface: '#201813', elevated: '#2e221b', deck: '#1a130f', accent: '#d97706', vuFace: '#261a0f', vuGlow: '#f59e0b', vuNeedle: '#ef4444', oledFg: '#fbbf24' },
  { id: 'moss-forest', name: 'Moss & Pine', category: 'Organic & Earth', isLight: false, canvas: '#0b120d', surface: '#141f17', elevated: '#1e2e22', deck: '#101912', accent: '#4ade80', vuFace: '#142116', vuGlow: '#4ade80', vuNeedle: '#f59e0b', oledFg: '#86efac' },
  { id: 'sahara-dune', name: 'Sahara Dusk', category: 'Organic & Earth', isLight: false, canvas: '#17110b', surface: '#241b12', elevated: '#34271a', deck: '#1d160e', accent: '#fb923c', vuFace: '#2b1e10', vuGlow: '#fb923c', vuNeedle: '#ef4444', oledFg: '#fdba74' },
  { id: 'pacific-kelp', name: 'Pacific Kelp', category: 'Organic & Earth', isLight: false, canvas: '#091213', surface: '#112022', elevated: '#1a3033', deck: '#0d191b', accent: '#2dd4bf', vuFace: '#0f2326', vuGlow: '#2dd4bf', vuNeedle: '#f97316', oledFg: '#5eead4' },
  { id: 'terracotta-clay', name: 'Terracotta Kiln', category: 'Organic & Earth', isLight: false, canvas: '#170e0c', surface: '#251714', elevated: '#35221d', deck: '#1e1310', accent: '#f97316', vuFace: '#2a1812', vuGlow: '#fb923c', vuNeedle: '#facc15', oledFg: '#fdba74' },
  { id: 'volcanic-basalt', name: 'Volcanic Basalt', category: 'Organic & Earth', isLight: false, canvas: '#0f0f10', surface: '#1a1a1c', elevated: '#262629', deck: '#141416', accent: '#a8a29e', vuFace: '#1f1d1b', vuGlow: '#fbbf24', vuNeedle: '#ef4444', oledFg: '#e7e5e4' },
  { id: 'espresso-roast', name: 'Espresso Roast', category: 'Organic & Earth', isLight: false, canvas: '#120d0a', surface: '#1e1611', elevated: '#2c2019', deck: '#18110d', accent: '#eab308', vuFace: '#241910', vuGlow: '#eab308', vuNeedle: '#ef4444', oledFg: '#fde047' },
  { id: 'fjord-slate', name: 'Fjord Mist', category: 'Organic & Earth', isLight: false, canvas: '#0c1116', surface: '#151d26', elevated: '#1f2b38', deck: '#11171e', accent: '#7dd3fc', vuFace: '#12202b', vuGlow: '#7dd3fc', vuNeedle: '#fb7185', oledFg: '#bae6fd' },
  { id: 'canyon-ochre', name: 'Canyon Ochre', category: 'Organic & Earth', isLight: false, canvas: '#17100c', surface: '#251a13', elevated: '#36261c', deck: '#1e150f', accent: '#facc15', vuFace: '#2b1e10', vuGlow: '#facc15', vuNeedle: '#ef4444', oledFg: '#fef08a' },
  { id: 'midnight-quiet', name: 'Bedtime Quiet Mode', category: 'Organic & Earth', isLight: false, canvas: '#060709', surface: '#0c0e12', elevated: '#12161c', deck: '#090b0e', accent: '#64748b', vuFace: '#0d0f12', vuGlow: '#64748b', vuNeedle: '#94a3b8', oledFg: '#94a3b8' },
];

export const THEMES: PlayerTheme[] = THEME_SEEDS.map(buildTheme);

export function getThemeById(id: string): PlayerTheme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function buildAdaptiveThemeFromCover(
  baseTheme: PlayerTheme,
  coverColors: [string, string, string]
): PlayerTheme {
  const [, , accent] = coverColors;
  return {
    ...baseTheme,
    id: `${baseTheme.id}-adaptive`,
    name: `${baseTheme.name} (Album Adaptive)`,
    vars: {
      ...baseTheme.vars,
      '--accent': accent,
      '--accent-soft': hexToRgba(accent, baseTheme.isLight ? 0.16 : 0.2),
      '--oled-fg': accent,
      '--vu-glow': accent,
    },
  };
}
