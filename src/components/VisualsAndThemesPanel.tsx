import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  GripVertical,
  Image as ImageIcon,
  Moon,
  Palette,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AudioMeterFrame } from '../core/audioEngine';
import { THEMES, type PlayerTheme } from '../core/themes';
import type { PowerProfile, TimelineClip, Track, VisualizerConfig } from '../core/types';
import { VISUAL_EFFECTS, getVisualEffectById } from '../core/visualEffects';
import { AAA_3D_WORLDS, repositionClip, type World3DDefinition } from '../core/worlds3d';
import { MovieRecorderBar } from './MovieRecorderBar';
import { World3DViewport } from './World3DViewport';

interface VisualsAndThemesPanelProps {
  visuals: VisualizerConfig;
  activeThemeId: string;
  adaptiveAlbumTheme: boolean;
  internetEnabled: boolean;
  powerProfile: PowerProfile;
  currentTrack: Track;
  progressPct: number;
  getFrame: () => AudioMeterFrame;
  getAudioCaptureStream?: () => MediaStream | null;
  onUpdateVisuals: (next: VisualizerConfig) => void;
  onSelectTheme: (themeId: string) => void;
  onToggleAdaptiveTheme: () => void;
  onInline3dChange?: (visible: boolean) => void;
}

const BUILTIN_BACKDROP_IMAGES = [
  { name: 'Listening Room Dusk', url: '/assets/aistudio/image1_018fd898.jpg' },
  { name: 'Studio Telemetry Glow', url: '/assets/aistudio/image2_5e3e12b3.jpg' },
  { name: 'Warm Obsidian Lounge', url: '/assets/aistudio/image3_9d7626de.jpg' },
];

type WorldCategoryFilter = 'All' | World3DDefinition['category'];
const WORLD_CATEGORIES: WorldCategoryFilter[] = [
  'All',
  'Volcanic & Earth',
  'Cyber & Sci-Fi',
  'Ocean & Fluid',
  'Mythic & Architecture',
  'Cosmic & Atmospheric',
];

export const VisualsAndThemesPanel: React.FC<VisualsAndThemesPanelProps> = ({
  visuals,
  activeThemeId,
  adaptiveAlbumTheme,
  internetEnabled,
  powerProfile,
  currentTrack,
  progressPct,
  getFrame,
  getAudioCaptureStream,
  onUpdateVisuals,
  onSelectTheme,
  onToggleAdaptiveTheme,
  onInline3dChange,
}) => {
  const [subTab, setSubTab] = useState<'worlds3d' | 'effects' | 'themes' | 'backdrop' | 'presets'>('worlds3d');
  const [worldCategory, setWorldCategory] = useState<WorldCategoryFilter>('All');
  const [effectCategory, setEffectCategory] = useState<string>('All');
  const [themeCategory, setThemeCategory] = useState<string>('All');
  const [presetName, setPresetName] = useState('');
  const [scenePrompt, setScenePrompt] = useState('A moonlit train through a neon city');
  const [sceneStatus, setSceneStatus] = useState<string | null>(null);
  const [sceneLoading, setSceneLoading] = useState(false);
  const [timelineDropActive, setTimelineDropActive] = useState(false);

  // Horizontal clip drag state
  const clipDragRef = useRef<{
    clip: TimelineClip;
    originX: number;
    trackWidth: number;
  } | null>(null);

  useEffect(() => {
    onInline3dChange?.(subTab === 'worlds3d');
    return () => {
      onInline3dChange?.(false);
    };
  }, [subTab, onInline3dChange]);

  const effectCategories = [
    'All',
    'Plasma & Fluid',
    'Cosmic & Galaxy',
    'Geometric & Synth',
    'Landscapes & Mood',
    'Audio & Precision',
  ];
  const themeCategories = [
    'All',
    'Studio Dark',
    'Vintage 70s Hi-Fi',
    'Daylight & Paper',
    'Cinema & Synth',
    'Organic & Earth',
  ];

  const filteredWorlds =
    worldCategory === 'All'
      ? AAA_3D_WORLDS
      : AAA_3D_WORLDS.filter((w) => w.category === worldCategory);

  const filteredEffects =
    effectCategory === 'All'
      ? VISUAL_EFFECTS
      : VISUAL_EFFECTS.filter((e) => e.category === effectCategory);

  const filteredThemes: PlayerTheme[] =
    themeCategory === 'All' ? THEMES : THEMES.filter((t) => t.category === themeCategory);

  const addTimelineClip = (effectId: string, startOverride?: number) => {
    const existingCount = visuals.timelineClips.length;
    const startPct =
      startOverride !== undefined
        ? Math.max(0, Math.min(75, Math.round(startOverride)))
        : Math.min(80, existingCount * 20);
    const endPct = Math.min(100, startPct + 28);
    const nextClip: TimelineClip = {
      id: `clip-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      effectId,
      startPct,
      endPct,
      opacity: 0.9,
    };
    onUpdateVisuals({
      ...visuals,
      mode: 'effect',
      useTimeline: true,
      timelineClips: [...visuals.timelineClips, nextClip],
    });
  };

  const updateClip = (id: string, patch: Partial<TimelineClip>) => {
    onUpdateVisuals({
      ...visuals,
      timelineClips: visuals.timelineClips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const removeClip = (id: string) => {
    onUpdateVisuals({
      ...visuals,
      timelineClips: visuals.timelineClips.filter((c) => c.id !== id),
    });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateVisuals({ ...visuals, mode: 'image', customImageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    onUpdateVisuals({
      ...visuals,
      savedPresets: [
        ...visuals.savedPresets,
        {
          id: `vp-${Date.now()}`,
          name: presetName.trim(),
          effectId: visuals.activeEffectId,
          softVivid: visuals.softVivid,
          organicGeometric: visuals.organicGeometric,
          stillKinetic: visuals.stillKinetic,
        },
      ],
    });
    setPresetName('');
  };

  const handleGenerateScene = async () => {
    if (!scenePrompt.trim()) return;

    if (!internetEnabled) {
      const lower = scenePrompt.toLowerCase();
      let effectId = 'fx-01';
      if (lower.includes('train') || lower.includes('neon') || lower.includes('city')) effectId = 'fx-39';
      else if (lower.includes('aurora') || lower.includes('northern')) effectId = 'fx-02';
      else if (lower.includes('space') || lower.includes('star') || lower.includes('galaxy')) effectId = 'fx-11';
      else if (lower.includes('mountain') || lower.includes('forest') || lower.includes('acoustic')) effectId = 'fx-32';
      else if (lower.includes('rain') || lower.includes('night')) effectId = 'fx-33';
      else if (lower.includes('desert') || lower.includes('dune')) effectId = 'fx-34';

      const def = getVisualEffectById(effectId);
      onUpdateVisuals({
        ...visuals,
        mode: 'effect',
        activeEffectId: effectId,
        useTimeline: false,
        sceneBanner: `Local Music-Inspired Scene: "${scenePrompt.trim()}" → ${def.name}`,
      });
      setSceneStatus(
        `Applied local music-inspired scene "${def.name}" (Offline Mode). Enable Online Mode in Settings to use Gemini Scene Generation.`
      );
      return;
    }

    setSceneLoading(true);
    setSceneStatus(null);
    try {
      const resp = await fetch('/api/gemini/scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: scenePrompt,
          currentTrack: {
            title: currentTrack.title,
            artist: currentTrack.artist,
            genre: currentTrack.genre,
            mood: currentTrack.moods.join(', '),
          },
          availableEffects: VISUAL_EFFECTS.map((e) => ({ id: e.id, name: e.name, category: e.category })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setSceneStatus(data.error || 'Gemini scene request failed.');
      } else {
        const matched = getVisualEffectById(data.effectId);
        onUpdateVisuals({
          ...visuals,
          mode: 'effect',
          activeEffectId: matched.id,
          useTimeline: false,
          softVivid: Math.max(0, Math.min(100, Number(data.softVivid) || 65)),
          organicGeometric: Math.max(0, Math.min(100, Number(data.organicGeometric) || 50)),
          stillKinetic: Math.max(0, Math.min(100, Number(data.stillKinetic) || 60)),
          sceneBanner: `Gemini Music-Inspired Scene: ${data.sceneName} — ${data.description}`,
        });
        setSceneStatus(`Gemini crafted "${data.sceneName}" using ${matched.name}.`);
      }
    } catch {
      setSceneStatus('Network error contacting /api/gemini/scene.');
    } finally {
      setSceneLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header Toolbar */}
      <div className="kit-frame p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            20 AAA 3D Worlds, 50 Reactive Effects & 50 Custom Themes
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Explore real-time PBR 3D environments with physical laws, drag effects onto the timeline mixer, or customize themes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] overflow-x-auto max-w-full">
            {(
              [
                { id: 'worlds3d', label: '20 AAA 3D Worlds' },
                { id: 'effects', label: '50 Effects & Timeline' },
                { id: 'themes', label: '50 Themes' },
                { id: 'backdrop', label: 'Image / Gradient' },
                { id: 'presets', label: 'Instruments & Scene' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  subTab === t.id
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onUpdateVisuals({ ...visuals, quietMode: !visuals.quietMode })}
            className={`kit-key px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
              visuals.quietMode ? 'kit-key-active' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Quiet {visuals.quietMode ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateVisuals({
                ...visuals,
                mode: visuals.mode === 'off' ? 'effect' : 'off',
              })
            }
            className="kit-key px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
          >
            {visuals.mode === 'off' ? 'Visuals On' : 'Visuals Off'}
          </button>
        </div>
      </div>

      {/* Movie Recorder Studio (1:1 / 16:9 / 9:16 × 720p / 1080p / 4K → MP4 / AV1) */}
      <MovieRecorderBar
        visuals={visuals}
        activeThemeId={activeThemeId}
        currentTrack={currentTrack}
        getFrame={getFrame}
        getAudioCaptureStream={getAudioCaptureStream}
      />

      {visuals.sceneBanner && (
        <div className="rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs text-[var(--text-primary)] flex items-center justify-between">
          <span>{visuals.sceneBanner}</span>
          <button
            type="button"
            onClick={() => onUpdateVisuals({ ...visuals, sceneBanner: null })}
            className="text-[11px] text-[var(--text-secondary)] hover:underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 0: 20 AAA REAL-TIME 3D PBR ENVIRONMENTS */}
      {subTab === 'worlds3d' && (
        <div className="flex flex-col gap-4">
          <World3DViewport
            worldId={visuals.active3dWorldId}
            physics={visuals.worldPhysics}
            powerProfile={powerProfile}
            quietMode={visuals.quietMode}
            getFrame={getFrame}
            onSelectWorld={(worldId) =>
              onUpdateVisuals({ ...visuals, active3dWorldId: worldId })
            }
            onUpdatePhysics={(worldPhysics) =>
              onUpdateVisuals({ ...visuals, worldPhysics })
            }
            onUseAsBackdrop={() =>
              onUpdateVisuals({
                ...visuals,
                mode: visuals.mode === 'world-3d' ? 'effect' : 'world-3d',
              })
            }
          />

          <div className="kit-frame p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {WORLD_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setWorldCategory(cat)}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                      worldCategory === cat
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-medium'
                        : 'bg-[var(--bg-deck)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateVisuals({
                      ...visuals,
                      mode: visuals.mode === 'world-3d' ? 'effect' : 'world-3d',
                    })
                  }
                  className={`kit-key px-3 py-1 text-xs font-medium flex items-center gap-1.5 ${
                    visuals.mode === 'world-3d' ? 'kit-key-active' : 'text-[var(--text-primary)]'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  {visuals.mode === 'world-3d' ? 'Live 3D Backdrop Active' : 'Use Active World as App Backdrop'}
                </button>
                <span className="text-xs font-mono-tabular text-[var(--text-muted)]">
                  {filteredWorlds.length} / {AAA_3D_WORLDS.length} Worlds
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {filteredWorlds.map((w) => {
                const active = visuals.active3dWorldId === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() =>
                      onUpdateVisuals({
                        ...visuals,
                        active3dWorldId: w.id,
                      })
                    }
                    className={`rounded-xl border p-3 text-left transition-colors flex flex-col gap-1.5 ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-deck)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div
                      className="h-2 w-full rounded-full"
                      style={{
                        background: `linear-gradient(90deg, ${w.skyTop}, ${w.emissiveColor}, ${w.keyLightColor})`,
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {String(w.index).padStart(2, '0')}. {w.name}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-[var(--accent)] shrink-0">
                        {w.physicsLaw.split('-')[0]}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                      {w.description}
                    </div>
                    <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] truncate mt-auto pt-1 border-t border-[var(--border-subtle)]">
                      {w.physicsSummary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: 50 MUSIC-REACTIVE EFFECTS + DRAG-AND-DROP TIMELINE MIXER */}
      {subTab === 'effects' && (
        <div className="flex flex-col gap-4">
          {/* Timeline Mixer (Drop Target + Horizontal Drag Clips) */}
          <div
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('application/x-elovibe-effect')) {
                e.preventDefault();
                setTimelineDropActive(true);
              }
            }}
            onDragLeave={() => setTimelineDropActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setTimelineDropActive(false);
              const fxId = e.dataTransfer.getData('application/x-elovibe-effect');
              if (fxId) {
                const rect = e.currentTarget.getBoundingClientRect();
                const dropPct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                addTimelineClip(fxId, dropPct - 10);
              }
            }}
            className={`kit-frame p-4 transition-all ${timelineDropActive ? 'kit-drop-active' : ''}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Drag-and-Drop Background Effect Timeline Mixer
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Drag any of the 50 effects below onto this timeline, then drag clip bars horizontally to crossfade live.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateVisuals({ ...visuals, mode: 'effect', useTimeline: !visuals.useTimeline })}
                  className={`kit-key px-3 py-1.5 text-xs font-medium ${
                    visuals.useTimeline ? 'kit-key-active' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {visuals.useTimeline ? 'Timeline Mix Active' : 'Enable Timeline Mix'}
                </button>
                <button
                  type="button"
                  onClick={() => addTimelineClip(visuals.activeEffectId)}
                  className="kit-key px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Active Effect
                </button>
              </div>
            </div>

            {/* Playhead ruler + draggable clip tracks */}
            <div className="kit-oled relative p-3 space-y-2">
              <div className="flex justify-between text-[10px] font-mono-tabular text-[var(--text-muted)]">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>

              <div
                style={{ left: `${progressPct}%` }}
                className="absolute top-2 bottom-2 w-0.5 bg-[var(--accent)] pointer-events-none z-10"
              />

              {visuals.timelineClips.map((clip) => {
                const def = getVisualEffectById(clip.effectId);
                return (
                  <div
                    key={clip.id}
                    className="grid grid-cols-12 gap-2 items-center bg-[var(--bg-surface)]/80 rounded p-2 border border-[var(--border-subtle)]"
                  >
                    <div className="col-span-12 sm:col-span-3 flex items-center gap-2 min-w-0">
                      <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: def.palette[2] }} />
                      <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                        #{def.index} {def.name}
                      </span>
                    </div>

                    <div
                      className="col-span-12 sm:col-span-5 relative h-7 rounded bg-[var(--bg-deck)] overflow-hidden select-none"
                      style={{ touchAction: 'none' }}
                    >
                      <div
                        role="slider"
                        tabIndex={0}
                        aria-label={`Drag ${def.name} clip position (${clip.startPct}% to ${clip.endPct}%)`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={clip.startPct}
                        onPointerDown={(e) => {
                          const parent = e.currentTarget.parentElement;
                          if (!parent) return;
                          e.currentTarget.setPointerCapture(e.pointerId);
                          clipDragRef.current = {
                            clip,
                            originX: e.clientX,
                            trackWidth: Math.max(80, parent.clientWidth),
                          };
                        }}
                        onPointerMove={(e) => {
                          const drag = clipDragRef.current;
                          if (!drag || drag.clip.id !== clip.id) return;
                          const deltaPct = ((e.clientX - drag.originX) / drag.trackWidth) * 100;
                          const next = repositionClip(drag.clip, deltaPct);
                          updateClip(clip.id, { startPct: next.startPct, endPct: next.endPct });
                        }}
                        onPointerUp={() => {
                          clipDragRef.current = null;
                        }}
                        style={{
                          left: `${clip.startPct}%`,
                          width: `${Math.max(8, clip.endPct - clip.startPct)}%`,
                          background: `linear-gradient(90deg, ${def.palette[1]}, ${def.palette[2]})`,
                          opacity: clip.opacity,
                        }}
                        className="absolute top-1 bottom-1 rounded text-[10px] font-mono-tabular text-white px-1.5 flex items-center gap-1 truncate cursor-grab active:cursor-grabbing"
                      >
                        <GripVertical className="w-2.5 h-2.5 shrink-0 opacity-80" />
                        <span>
                          {clip.startPct}%–{clip.endPct}%
                        </span>
                      </div>
                    </div>

                    <div className="col-span-12 sm:col-span-4 flex items-center gap-2 text-[11px] font-mono-tabular">
                      <label className="flex items-center gap-1 text-[var(--text-muted)]">
                        In
                        <input
                          type="number"
                          min={0}
                          max={95}
                          value={clip.startPct}
                          onChange={(e) =>
                            updateClip(clip.id, { startPct: Math.min(clip.endPct - 5, Number(e.target.value) || 0) })
                          }
                          className="w-12 px-1 py-0.5 rounded bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[var(--text-muted)]">
                        Out
                        <input
                          type="number"
                          min={5}
                          max={100}
                          value={clip.endPct}
                          onChange={(e) =>
                            updateClip(clip.id, {
                              endPct: Math.max(clip.startPct + 5, Math.min(100, Number(e.target.value) || 100)),
                            })
                          }
                          className="w-12 px-1 py-0.5 rounded bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => removeClip(clip.id)}
                        aria-label={`Remove ${def.name} from timeline`}
                        className="ml-auto p-1 text-[var(--text-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 50 Selectable & Draggable Reactive Effect Cards */}
          <div className="kit-frame p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex flex-wrap items-center gap-1">
                {effectCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setEffectCategory(cat)}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                      effectCategory === cat
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-medium'
                        : 'bg-[var(--bg-deck)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <span className="text-xs font-mono-tabular text-[var(--text-muted)]">
                Showing {filteredEffects.length} / {VISUAL_EFFECTS.length} effects (drag onto timeline)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {filteredEffects.map((fx) => {
                const selected = visuals.mode === 'effect' && visuals.activeEffectId === fx.id && !visuals.useTimeline;
                return (
                  <div
                    key={fx.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-elovibe-effect', fx.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition-colors cursor-grab active:cursor-grabbing ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-deck)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateVisuals({
                          ...visuals,
                          mode: 'effect',
                          activeEffectId: fx.id,
                          useTimeline: false,
                        })
                      }
                      className="text-left w-full"
                    >
                      <div
                        className="h-2 w-full rounded-full mb-2"
                        style={{
                          background: `linear-gradient(90deg, ${fx.palette[0]}, ${fx.palette[1]}, ${fx.palette[2]})`,
                        }}
                      />
                      <div className="text-xs font-semibold text-[var(--text-primary)] leading-tight">
                        {String(fx.index).padStart(2, '0')}. {fx.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-1 line-clamp-2">{fx.description}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => addTimelineClip(fx.id)}
                      className="text-[10px] font-medium text-[var(--accent)] hover:underline text-left"
                    >
                      + Mix on timeline
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 50 CUSTOM THEMES */}
      {subTab === 'themes' && (
        <div className="kit-frame p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-1">
              {themeCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setThemeCategory(cat)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                    themeCategory === cat
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-medium'
                      : 'bg-[var(--bg-deck)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleAdaptiveTheme}
              className={`kit-key px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 ${
                adaptiveAlbumTheme ? 'kit-key-active' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Adapt Accent to Album Art: {adaptiveAlbumTheme ? 'On' : 'Off'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {filteredThemes.map((theme, i) => {
              const active = theme.id === activeThemeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onSelectTheme(theme.id)}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--accent)] ring-1 ring-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-deck)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="w-5 h-5 rounded border border-white/15" style={{ backgroundColor: theme.vars['--bg-canvas'] }} />
                    <span className="w-5 h-5 rounded border border-white/15" style={{ backgroundColor: theme.vars['--bg-surface'] }} />
                    <span className="w-5 h-5 rounded border border-white/15" style={{ backgroundColor: theme.vars['--accent'] }} />
                    <span className="w-5 h-5 rounded border border-white/15" style={{ backgroundColor: theme.vars['--vu-glow'] }} />
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {String(i + 1).padStart(2, '0')}. {theme.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {theme.category} · {theme.isLight ? 'Light' : 'Dark'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CUSTOM BACKGROUND IMAGE, GRADIENT, PLASMA & AURORA */}
      {subTab === 'backdrop' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="kit-frame p-4 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[var(--accent)]" />
              Custom Background Picture
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Upload any local image (kept strictly in your browser) or choose a built-in studio backdrop.
            </p>
            <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-deck)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer">
              <Upload className="w-4 h-4 text-[var(--accent)]" />
              Upload Background Image
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>

            <div className="grid grid-cols-3 gap-2">
              {BUILTIN_BACKDROP_IMAGES.map((img) => (
                <button
                  key={img.name}
                  type="button"
                  onClick={() => onUpdateVisuals({ ...visuals, mode: 'image', customImageUrl: img.url })}
                  className="rounded-lg overflow-hidden border border-[var(--border-subtle)] hover:border-[var(--accent)] text-left bg-[var(--bg-deck)]"
                >
                  <img src={img.url} alt={img.name} referrerPolicy="no-referrer" className="w-full h-16 object-cover" />
                  <div className="p-1.5 text-[11px] text-[var(--text-primary)] truncate">{img.name}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="kit-frame p-4 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Gradient, Reactive Plasma, Aurora & 3D</h3>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'world-3d', label: '3D PBR World' },
                  { id: 'plasma', label: 'Reactive Plasma' },
                  { id: 'aurora', label: 'Listening Aurora' },
                  { id: 'gradient', label: 'Custom Gradient' },
                  { id: 'effect', label: 'Selected Effect' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateVisuals({ ...visuals, mode: m.id })}
                  className={`kit-key px-3 py-1.5 text-xs font-medium ${
                    visuals.mode === m.id ? 'kit-key-active' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((idx) => (
                <label key={idx} className="flex flex-col gap-1 text-[11px] text-[var(--text-secondary)]">
                  Color {idx + 1}
                  <input
                    type="color"
                    value={visuals.gradientColors[idx]}
                    onChange={(e) => {
                      const next = [...visuals.gradientColors] as [string, string, string];
                      next[idx] = e.target.value;
                      onUpdateVisuals({ ...visuals, mode: 'gradient', gradientColors: next });
                    }}
                    className="w-full h-9 rounded cursor-pointer bg-transparent border border-[var(--border-subtle)]"
                  />
                </label>
              ))}
            </div>

            <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
              Gradient Angle ({visuals.gradientAngle}°)
              <input
                type="range"
                min={0}
                max={360}
                value={visuals.gradientAngle}
                onChange={(e) => onUpdateVisuals({ ...visuals, mode: 'gradient', gradientAngle: Number(e.target.value) })}
                className="hw-slider"
              />
            </label>
          </div>
        </div>
      )}

      {/* TAB 4: VISUALIZER PRESETS AS INSTRUMENTS + GEMINI SCENE GENERATION */}
      {subTab === 'presets' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="kit-frame p-4 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[var(--accent)]" />
              Visualizer Presets as Instruments
            </h3>

            {[
              { key: 'softVivid' as const, left: 'Soft', right: 'Vivid', val: visuals.softVivid },
              { key: 'organicGeometric' as const, left: 'Organic', right: 'Geometric', val: visuals.organicGeometric },
              { key: 'stillKinetic' as const, left: 'Still', right: 'Kinetic', val: visuals.stillKinetic },
            ].map((s) => (
              <div key={s.key} className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                  <span>{s.left}</span>
                  <span className="font-mono-tabular text-[var(--accent)]">{s.val}%</span>
                  <span>{s.right}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={s.val}
                  aria-label={`${s.left} to ${s.right}`}
                  onChange={(e) => onUpdateVisuals({ ...visuals, [s.key]: Number(e.target.value) })}
                  className="hw-slider"
                />
              </div>
            ))}

            <div className="flex flex-wrap gap-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
              <label className="flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={visuals.livingAlbumArt}
                  onChange={(e) => onUpdateVisuals({ ...visuals, livingAlbumArt: e.target.checked })}
                />
                Living Album Art
              </label>
              <label className="flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={visuals.beatReactiveType}
                  onChange={(e) => onUpdateVisuals({ ...visuals, beatReactiveType: e.target.checked })}
                />
                Beat-Reactive Typography
              </label>
            </div>

            <form onSubmit={handleSavePreset} className="flex gap-2 mt-1">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Save current instrument preset..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Save
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {visuals.savedPresets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    onUpdateVisuals({
                      ...visuals,
                      mode: 'effect',
                      activeEffectId: p.effectId,
                      softVivid: p.softVivid,
                      organicGeometric: p.organicGeometric,
                      stillKinetic: p.stillKinetic,
                    })
                  }
                  className="kit-key px-2.5 py-1 text-xs text-[var(--text-primary)]"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="kit-frame p-4 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              Scene Generation ({internetEnabled ? 'Gemini Online' : 'Local Offline Mode'})
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Describe a visual atmosphere — clearly marked as music-inspired art rather than official album covers.
            </p>
            <textarea
              value={scenePrompt}
              onChange={(e) => setScenePrompt(e.target.value)}
              rows={3}
              placeholder="e.g. A moonlit train through a neon city"
              className="w-full p-2.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
            />
            <button
              type="button"
              disabled={sceneLoading}
              onClick={handleGenerateScene}
              className="self-start px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] disabled:opacity-50"
            >
              {sceneLoading ? 'Composing Scene...' : internetEnabled ? 'Generate with Gemini' : 'Generate Local Scene'}
            </button>
            {sceneStatus && <p className="text-xs text-[var(--text-secondary)]">{sceneStatus}</p>}
          </div>
        </div>
      )}
    </div>
  );
};
