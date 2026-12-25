import React, { useEffect, useState } from 'react';
import {
  Clock,
  Disc3,
  Film,
  Layers,
  Play,
  Radio,
  Save,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import {
  applyDirectorsCutArc,
  blendTwoWorlds,
  buildContextPlaylist,
  buildLocalAiDjMix,
  buildTimeMachineMix,
  soundtrackMemoryLocal,
  translateGroupTaste,
  type MixResult,
  type MoodControls,
} from '../core/aiEngine';
import type { MixRecipe, Playlist, SocialMember, TasteProfile, Track } from '../core/types';

interface AiDjAndSocialPanelProps {
  catalog: Track[];
  tasteProfile: TasteProfile;
  recipes: MixRecipe[];
  internetEnabled: boolean;
  onApplyMix: (mix: MixResult, source?: Playlist['source']) => void;
  onSaveMixAsPlaylist: (name: string, mix: MixResult, source: Playlist['source']) => void;
  onSaveRecipe: (recipe: Omit<MixRecipe, 'id' | 'createdAt'>) => void;
  onDeleteRecipe: (id: string) => void;
  onSyncTrackBroadcast: (trackId: string, roomCode: string) => void;
}

const DEFAULT_SOCIAL_MEMBERS: SocialMember[] = [
  { id: 'm1', name: 'You (Host)', favoriteGenres: ['Synthwave', 'Jazz'], energyPref: 66, acousticPref: 42 },
  { id: 'm2', name: 'Maya', favoriteGenres: ['Indie Folk', 'Acoustic', 'Soul'], energyPref: 46, acousticPref: 78 },
  { id: 'm3', name: 'Devon', favoriteGenres: ['Electronic', 'House', 'City Pop'], energyPref: 82, acousticPref: 18 },
];

export const AiDjAndSocialPanel: React.FC<AiDjAndSocialPanelProps> = ({
  catalog,
  tasteProfile,
  recipes,
  internetEnabled,
  onApplyMix,
  onSaveMixAsPlaylist,
  onSaveRecipe,
  onDeleteRecipe,
  onSyncTrackBroadcast,
}) => {
  const [tab, setTab] = useState<'dj' | 'context' | 'creative' | 'social'>('dj');

  // Local AI DJ state
  const [djPrompt, setDjPrompt] = useState('something upbeat for a rainy-night drive, but no lyrics');
  const [mood, setMood] = useState<MoodControls>({
    chillIntense: 70,
    familiarSurprising: 42,
    backgroundFocus: 68,
  });
  const [noLyrics, setNoLyrics] = useState(true);
  const [recipeName, setRecipeName] = useState('');

  // Context Playlist state
  const [contextType, setContextType] = useState<'workout' | 'study' | 'commute' | 'party' | 'wind-down'>('study');
  const [ctxEnergy, setCtxEnergy] = useState(42);
  const [ctxBpm, setCtxBpm] = useState(90);
  const [ctxVocals, setCtxVocals] = useState<'any' | 'instrumental' | 'vocal'>('instrumental');
  const [ctxLength, setCtxLength] = useState(6);

  // Creative Modes state
  const [eraPrompt, setEraPrompt] = useState('songs that feel like my first year of college');
  const [yearFilter, setYearFilter] = useState<string>('2004');
  const [seasonFilter, setSeasonFilter] = useState<Track['season'] | 'Any'>('Autumn');
  const [memoryPrompt, setMemoryPrompt] = useState('Midnight train gliding past glowing harbor lanterns into a quiet sunrise');
  const [directorArc, setDirectorArc] = useState<'slow-build' | 'sudden-shift' | 'dreamy-landing'>('slow-build');
  const [worldA, setWorldA] = useState('jazz club');
  const [worldB, setWorldB] = useState('space adventure');
  const [radioSeed, setRadioSeed] = useState('warm analog synths');

  // Social Listening Together & Group Taste Translator
  const [roomCode, setRoomCode] = useState('ELOVIBE-74');
  const [members, setMembers] = useState<SocialMember[]>(DEFAULT_SOCIAL_MEMBERS);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberGenre, setNewMemberGenre] = useState('Jazz');
  const [syncLog, setSyncLog] = useState<string>('Session ready on local channel ELOVIBE-74.');

  // Preview output
  const [previewMix, setPreviewMix] = useState<MixResult | null>(() =>
    buildLocalAiDjMix(catalog, 'something upbeat for a rainy-night drive, but no lyrics', mood, tasteProfile, 6, true)
  );
  const [previewSource, setPreviewSource] = useState<Playlist['source']>('local-ai');
  const [geminiBusy, setGeminiBusy] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`elovibe-room-${roomCode}`);
    ch.onmessage = (ev) => {
      if (ev.data?.type === 'sync-track') {
        setSyncLog(`Synced playback in room ${roomCode} to track ${ev.data.trackId}.`);
      }
    };
    return () => ch.close();
  }, [roomCode]);

  const runLocalDj = () => {
    const res = buildLocalAiDjMix(catalog, djPrompt, mood, tasteProfile, 6, noLyrics);
    setPreviewMix(res);
    setPreviewSource('local-ai');
    onApplyMix(res, 'local-ai');
  };

  const runContextSet = () => {
    const res = buildContextPlaylist(
      catalog,
      contextType,
      { energy: ctxEnergy, targetBpm: ctxBpm, vocals: ctxVocals, length: ctxLength },
      tasteProfile
    );
    setPreviewMix(res);
    setPreviewSource('local-ai');
    onApplyMix(res, 'local-ai');
  };

  const runSoundtrackMemory = async (useGemini: boolean) => {
    setGeminiError(null);
    if (!useGemini || !internetEnabled) {
      const res = soundtrackMemoryLocal(catalog, memoryPrompt, tasteProfile);
      setPreviewMix(res);
      setPreviewSource('local-ai');
      onApplyMix(res, 'local-ai');
      return;
    }

    setGeminiBusy(true);
    try {
      const resp = await fetch('/api/gemini/soundtrack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memory: memoryPrompt,
          catalogSummary: catalog.map((t) => ({
            id: t.id,
            title: t.title,
            artist: t.artist,
            genre: t.genre,
            mood: t.moods.join(', '),
            energy: t.energy,
            bpm: t.bpm,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setGeminiError(data.error || 'Gemini soundtrack generation failed.');
      } else {
        const tracks: Track[] = [];
        const whyNotes: Record<string, string> = {};
        for (const act of data.acts ?? []) {
          const found = catalog.find((t) => t.id === act.trackId);
          if (found && !tracks.some((x) => x.id === found.id)) {
            tracks.push(found);
            whyNotes[found.id] = `${act.actName} — ${act.reason}`;
          }
        }
        if (tracks.length > 0) {
          const res: MixResult = {
            tracks,
            whyNotes,
            weatherReport: data.weatherReport || 'Gemini narrative arc',
            liveNotes: [data.arcSummary || 'Crafted by Gemini 3-act soundtrack engine.'],
            label: `Gemini Soundtrack: ${data.playlistTitle || memoryPrompt.slice(0, 28)}`,
          };
          setPreviewMix(res);
          setPreviewSource('gemini');
          onApplyMix(res, 'gemini');
        }
      }
    } catch {
      setGeminiError('Network error reaching /api/gemini/soundtrack.');
    } finally {
      setGeminiBusy(false);
    }
  };

  const handleAddSocialMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    setMembers((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        name: newMemberName.trim(),
        favoriteGenres: [newMemberGenre],
        energyPref: 55,
        acousticPref: 50,
      },
    ]);
    setNewMemberName('');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 p-3.5">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-[var(--accent)]" />
            Local Personal AI DJ, Creative Modes & Social Listening
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Runs 100% locally offline by default. Generated recommendations are explicitly labeled and respect your taste profile.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)]">
          {(
            [
              { id: 'dj', label: 'Local AI DJ & Recipes' },
              { id: 'context', label: 'Context Sets' },
              { id: 'creative', label: 'Time Machine & Worlds' },
              { id: 'social', label: 'Listening Together' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {!tasteProfile.aiRecommendationsEnabled && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
          AI recommendations are currently paused in Settings → Taste Profile Controls. Re-enable anytime.
        </div>
      )}

      {/* TAB 1: LOCAL PERSONAL AI DJ + ONE-TAP MOOD CONTROLS + REMIX THE RULES */}
      {tab === 'dj' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Personal AI DJ (100% Local Offline)</h3>
              <span className="text-[11px] font-mono-tabular text-[var(--accent)]">No Internet Required</span>
            </div>

            <textarea
              value={djPrompt}
              onChange={(e) => setDjPrompt(e.target.value)}
              rows={2}
              aria-label="Personal AI DJ natural language prompt"
              placeholder='e.g. "something upbeat for a rainy-night drive, but no lyrics"'
              className="w-full p-2.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
            />

            {/* One-tap Mood Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {[
                { key: 'chillIntense' as const, left: 'Chill', right: 'Intense', val: mood.chillIntense },
                { key: 'familiarSurprising' as const, left: 'Familiar', right: 'Surprising', val: mood.familiarSurprising },
                { key: 'backgroundFocus' as const, left: 'Background', right: 'Focus', val: mood.backgroundFocus },
              ].map((s) => (
                <div key={s.key} className="rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] p-2.5">
                  <div className="flex justify-between text-[11px] text-[var(--text-secondary)] mb-1">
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
                    onChange={(e) => setMood((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))}
                    className="hw-slider w-full"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input type="checkbox" checked={noLyrics} onChange={(e) => setNoLyrics(e.target.checked)} />
                Instrumental only (no lyrics)
              </label>
              <button
                type="button"
                onClick={runLocalDj}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Build Local AI DJ Mix
              </button>
            </div>
          </div>

          {/* Remix the Rules: Reusable Mix Recipes */}
          <div className="lg:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Remix the Rules — Mix Recipes</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!recipeName.trim()) return;
                onSaveRecipe({
                  name: recipeName.trim(),
                  prompt: djPrompt,
                  chillIntense: mood.chillIntense,
                  familiarSurprising: mood.familiarSurprising,
                  backgroundFocus: mood.backgroundFocus,
                  noLyrics,
                });
                setRecipeName('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="Save current instructions as recipe..."
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)]"
              >
                Save
              </button>
            </form>

            <div className="space-y-2 max-h-[210px] overflow-y-auto">
              {recipes.map((r) => (
                <div
                  key={r.id}
                  className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setDjPrompt(r.prompt);
                      setNoLyrics(r.noLyrics);
                      const nextMood = {
                        chillIntense: r.chillIntense,
                        familiarSurprising: r.familiarSurprising,
                        backgroundFocus: r.backgroundFocus,
                      };
                      setMood(nextMood);
                      const res = buildLocalAiDjMix(catalog, r.prompt, nextMood, tasteProfile, 6, r.noLyrics);
                      setPreviewMix(res);
                      setPreviewSource('local-ai');
                      onApplyMix(res, 'local-ai');
                    }}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{r.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{r.prompt}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRecipe(r.id)}
                    className="text-[11px] text-[var(--text-muted)] hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CONTEXT-AWARE PLAYLISTS */}
      {tab === 'context' && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'workout', label: 'Workout', e: 88, b: 130, v: 'any' },
                { id: 'study', label: 'Study Session', e: 36, b: 84, v: 'instrumental' },
                { id: 'commute', label: 'Commute', e: 60, b: 106, v: 'any' },
                { id: 'party', label: 'Party', e: 86, b: 122, v: 'any' },
                { id: 'wind-down', label: 'Winding Down', e: 26, b: 76, v: 'instrumental' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setContextType(preset.id);
                  setCtxEnergy(preset.e);
                  setCtxBpm(preset.b);
                  setCtxVocals(preset.v);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border ${
                  contextType === preset.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-deck)] text-[var(--text-secondary)]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
              Energy ({ctxEnergy}%)
              <input type="range" min={10} max={100} value={ctxEnergy} onChange={(e) => setCtxEnergy(Number(e.target.value))} className="hw-slider" />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
              Target Tempo ({ctxBpm} BPM)
              <input type="range" min={65} max={140} value={ctxBpm} onChange={(e) => setCtxBpm(Number(e.target.value))} className="hw-slider" />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
              Vocals
              <select
                value={ctxVocals}
                onChange={(e) => setCtxVocals(e.target.value as 'any' | 'instrumental' | 'vocal')}
                className="px-2.5 py-1.5 rounded bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              >
                <option value="any">Mixed Vocals & Instrumental</option>
                <option value="instrumental">Instrumental Only</option>
                <option value="vocal">Vocal Tracks Only</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
              Set Length ({ctxLength} tracks)
              <input type="range" min={3} max={12} value={ctxLength} onChange={(e) => setCtxLength(Number(e.target.value))} className="hw-slider" />
            </label>
          </div>

          <div>
            <button
              type="button"
              onClick={runContextSet}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
            >
              Generate Context Set
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: TIME MACHINE, SOUNDTRACK A MEMORY, DIRECTOR'S CUT, BLEND TWO WORLDS, PERSONAL RADIO */}
      {tab === 'creative' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Musical Time Machine */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[var(--accent)]" />
              Musical Time Machine
            </h3>
            <input
              type="text"
              value={eraPrompt}
              onChange={(e) => setEraPrompt(e.target.value)}
              placeholder='e.g. "songs that feel like my first year of college"'
              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
            />
            <div className="flex gap-2">
              <input
                type="number"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                placeholder="Year"
                aria-label="Time machine year"
                className="w-24 px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono-tabular"
              />
              <select
                value={seasonFilter}
                onChange={(e) => setSeasonFilter(e.target.value as Track['season'] | 'Any')}
                aria-label="Time machine season"
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              >
                <option value="Any">Any Season</option>
                <option value="Spring">Spring</option>
                <option value="Summer">Summer</option>
                <option value="Autumn">Autumn</option>
                <option value="Winter">Winter</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const res = buildTimeMachineMix(catalog, eraPrompt, yearFilter ? Number(yearFilter) : null, seasonFilter, tasteProfile);
                  setPreviewMix(res);
                  setPreviewSource('local-ai');
                  onApplyMix(res, 'local-ai');
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Travel
              </button>
            </div>
          </div>

          {/* Blend Two Worlds */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[var(--accent)]" />
              Blend Two Worlds
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={worldA}
                onChange={(e) => setWorldA(e.target.value)}
                aria-label="First musical world"
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={worldB}
                onChange={(e) => setWorldB(e.target.value)}
                aria-label="Second musical world"
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const res = blendTwoWorlds(catalog, worldA, worldB, tasteProfile, 6);
                setPreviewMix(res);
                setPreviewSource('local-ai');
                onApplyMix(res, 'local-ai');
              }}
              className="self-start px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
            >
              Morph Between Worlds
            </button>
          </div>

          {/* Soundtrack a Memory (Local + Optional Gemini Online) */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Film className="w-4 h-4 text-[var(--accent)]" />
              Soundtrack a Memory (Beginning · Middle · Ending)
            </h3>
            <textarea
              value={memoryPrompt}
              onChange={(e) => setMemoryPrompt(e.target.value)}
              rows={2}
              className="w-full p-2.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => runSoundtrackMemory(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Score Locally (Offline)
              </button>
              <button
                type="button"
                disabled={!internetEnabled || geminiBusy}
                onClick={() => runSoundtrackMemory(true)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-deck)] text-[var(--text-primary)] disabled:opacity-45"
              >
                {geminiBusy ? 'Scoring with Gemini...' : internetEnabled ? 'Score with Gemini Online' : 'Gemini Locked (Offline Mode)'}
              </button>
            </div>
            {geminiError && <p className="text-xs text-rose-400">{geminiError}</p>}
          </div>

          {/* Director's Cut Mood Arc + Personal Radio Station */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-2">Playlist Director's Cut Mood Arc</h3>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'slow-build', label: 'Slow Build' },
                    { id: 'sudden-shift', label: 'Sudden Energy Shift' },
                    { id: 'dreamy-landing', label: 'Dreamy Landing' },
                  ] as const
                ).map((arc) => (
                  <button
                    key={arc.id}
                    type="button"
                    onClick={() => {
                      setDirectorArc(arc.id);
                      const base = previewMix?.tracks ?? catalog.slice(0, 6);
                      const arranged = applyDirectorsCutArc(base, arc.id);
                      const next: MixResult = {
                        tracks: arranged,
                        whyNotes: previewMix?.whyNotes ?? {},
                        weatherReport: `Director's Cut (${arc.label}) arc sequence.`,
                        liveNotes: [`Arranged like scenes in a film using ${arc.label}.`],
                        label: `Director's Cut · ${arc.label}`,
                      };
                      setPreviewMix(next);
                      onApplyMix(next, 'local-ai');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs border ${
                      directorArc === arc.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-deck)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {arc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)]">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5 mb-2">
                <Radio className="w-4 h-4 text-[var(--accent)]" />
                Personal Radio Station
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={radioSeed}
                  onChange={(e) => setRadioSeed(e.target.value)}
                  placeholder='e.g. "warm analog synths" or "desert-night percussion"'
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const res = buildLocalAiDjMix(catalog, radioSeed, { chillIntense: 52, familiarSurprising: 62, backgroundFocus: 60 }, tasteProfile, 8);
                    res.label = `Radio: ${radioSeed}`;
                    setPreviewMix(res);
                    setPreviewSource('local-ai');
                    onApplyMix(res, 'local-ai');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
                >
                  Tune In
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LISTENING TOGETHER & GROUP TASTE TRANSLATOR */}
      {tab === 'social' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[var(--accent)]" />
              Listening Together — Synchronized Room
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Synchronize playback across local windows or LAN peers using a shared room code, then translate everyone's taste into one cohesive bridge mix.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                aria-label="Listening room code"
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs font-mono-tabular text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => {
                  const firstId = previewMix?.tracks[0]?.id ?? catalog[0].id;
                  onSyncTrackBroadcast(firstId, roomCode);
                  setSyncLog(`Broadcasted synchronized track cue to room ${roomCode}.`);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Sync Now
              </button>
            </div>
            <div className="text-[11px] font-mono-tabular text-[var(--accent)]">{syncLog}</div>

            <form onSubmit={handleAddSocialMember} className="flex gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <input
                type="text"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="Friend name"
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <select
                value={newMemberGenre}
                onChange={(e) => setNewMemberGenre(e.target.value)}
                className="px-2 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              >
                <option value="Jazz">Jazz</option>
                <option value="Electronic">Electronic</option>
                <option value="Indie Folk">Indie Folk</option>
                <option value="Soul">Soul</option>
                <option value="City Pop">City Pop</option>
                <option value="Dub">Dub</option>
              </select>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)]"
              >
                Join
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Group Taste Translator</h3>
              <button
                type="button"
                onClick={() => {
                  const res = translateGroupTaste(catalog, members, tasteProfile);
                  setPreviewMix(res);
                  setPreviewSource('social');
                  onApplyMix(res, 'social');
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Translate Shared Path
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {members.map((m) => (
                <div key={m.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-2.5">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{m.name}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{m.favoriteGenres.join(', ')}</div>
                  <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] mt-1">
                    Energy {m.energyPref}% · Acoustic {m.acousticPref}%
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* GENERATED MIX PREVIEW WITH CLEAR AI LABELING & SAVE BUTTON */}
      {previewMix && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Disc3 className="w-4 h-4 text-[var(--accent)]" />
                {previewMix.label}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {previewMix.weatherReport} ·{' '}
                <span className="text-[var(--accent)]">
                  {previewSource === 'gemini' ? 'Gemini Generated Recommendation' : previewSource === 'social' ? 'Group Translated Mix' : 'Local AI Generated Recommendation'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onApplyMix(previewMix, previewSource)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center gap-1"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play Mix
              </button>
              <button
                type="button"
                onClick={() => onSaveMixAsPlaylist(previewMix.label, previewMix, previewSource)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-deck)] text-[var(--text-primary)] flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                Save Playlist
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {previewMix.tracks.map((t, idx) => (
              <div
                key={`${t.id}-${idx}`}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-2.5 flex items-start gap-2.5"
              >
                <img src={t.coverArtUrl} alt={t.title} referrerPolicy="no-referrer" className="w-10 h-10 rounded object-cover shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{t.title}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">{t.artist}</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                    {previewMix.whyNotes[t.id]}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
