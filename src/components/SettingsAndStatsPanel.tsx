import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Box,
  Cpu,
  Gauge,
  Globe,
  Mic,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import '../core/scriptWizardsKit';
import type { ThreeJsUpgradeStatus } from '../core/threeRuntime';
import type { AppSettings, PowerProfile, ResolutionMode, TasteProfile, Track } from '../core/types';
import { getPerformanceBudget } from '../core/worlds3d';

interface SettingsAndStatsPanelProps {
  settings: AppSettings;
  tasteProfile: TasteProfile;
  catalog: Track[];
  threeStatus: ThreeJsUpgradeStatus | null;
  threeBusy: boolean;
  onCheckThreeUpgrade: (autoUpgrade: boolean) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateTaste: (next: TasteProfile) => void;
  onResetTasteProfile: () => void;
  onVoiceCommand: (command: string) => void;
}

const RESOLUTION_OPTIONS: Array<{ id: ResolutionMode; label: string; dims: string }> = [
  { id: 'hd-full', label: 'HD Full Screen', dims: '100% × Full' },
  { id: 'desktop', label: 'Desktop Standard', dims: '1280 × 820' },
  { id: 'compact', label: 'Compact Desk', dims: '980 × 680' },
  { id: 'miniplayer', label: 'Miniplayer', dims: '440 × 280' },
  { id: 'mobile', label: 'Mobile Handset', dims: '390 × 844' },
  { id: 'widget', label: 'Micro Widget', dims: '340 × 150' },
];

export const SettingsAndStatsPanel: React.FC<SettingsAndStatsPanelProps> = ({
  settings,
  tasteProfile,
  catalog,
  threeStatus,
  threeBusy,
  onCheckThreeUpgrade,
  onUpdateSettings,
  onUpdateTaste,
  onResetTasteProfile,
  onVoiceCommand,
}) => {
  const [blockArtistInput, setBlockArtistInput] = useState('');
  const [blockGenreInput, setBlockGenreInput] = useState('');
  const [voiceListening, setVoiceListening] = useState(false);
  const [lastVoiceText, setLastVoiceText] = useState<string | null>(null);

  const listeningStats = useMemo(() => {
    const eraCounts = new Map<string, number>();
    let totalSpins = 0;
    let discoveredCount = 0;
    for (const t of catalog) {
      const c = tasteProfile.playCounts[t.id] ?? 0;
      totalSpins += c;
      if (c > 0 && t.familiarity < 65) discoveredCount++;
      eraCounts.set(t.era, (eraCounts.get(t.era) ?? 0) + c);
    }
    return {
      totalSpins,
      discoveredCount,
      eras: Array.from(eraCounts.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [catalog, tasteProfile.playCounts]);

  const startVoiceRecognition = () => {
    interface BrowserSpeechRec {
      lang: string;
      interimResults: boolean;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRec;
      webkitSpeechRecognition?: new () => BrowserSpeechRec;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setLastVoiceText('Browser speech input unavailable here — use the quick spoken-command pads below.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    setVoiceListening(true);
    rec.onresult = (ev) => {
      const text = ev.results[0]?.[0]?.transcript ?? '';
      setLastVoiceText(`Heard: "${text}"`);
      onVoiceCommand(text);
      setVoiceListening(false);
    };
    rec.onerror = () => setVoiceListening(false);
    rec.onend = () => setVoiceListening(false);
    rec.start();
  };

  return (
    <div className="flex flex-col gap-4">
      {/* MASTER OFFLINE / OPTIONAL INTERNET PANEL */}
      <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <div className="w-10 h-10 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
            {settings.internetEnabled ? (
              <Globe className="w-5 h-5 text-[var(--accent)]" />
            ) : (
              <WifiOff className="w-5 h-5 text-emerald-400" />
            )}
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Network & Optional Internet Features ({settings.internetEnabled ? 'Online Features Active' : 'Strictly Local Offline Mode'})
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              Elovibe runs 100% locally without an internet connection — playback, DSP effects, 20 AAA 3D Worlds, MP4/AV1 Movie Recorder, 50 themes, 50 visualizers, local AI DJ, Music Galaxy, and playlists work completely offline. Toggle below only if you want optional cloud Gemini features or automatic mrdoob/three.js release checks on startup.
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.internetEnabled}
          aria-label="Toggle optional internet features"
          onClick={() => onUpdateSettings({ ...settings, internetEnabled: !settings.internetEnabled })}
          className={`px-4 py-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
            settings.internetEnabled
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
          }`}
        >
          {settings.internetEnabled ? 'Cut Internet (Go Local Only)' : 'Activate Optional Internet'}
        </button>
      </div>

      {/* CPU & GPU POWER PROFILE OPTIMIZER */}
      <div className="kit-frame p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Gauge className="w-4 h-4 text-[var(--accent)]" />
              CPU & GPU Render Optimizer
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Dynamically scales 3D PBR pixel ratio, instanced actor counts, VU meter pacing, and pauses hidden canvases automatically.
            </p>
          </div>
          <span className="kit-oled px-2.5 py-1 text-[11px] font-mono-tabular text-[var(--accent)]">
            Active: {settings.powerProfile.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              { id: 'eco' as PowerProfile, label: 'Eco · Low CPU/GPU', note: 'Best battery life & silent fans' },
              { id: 'balanced' as PowerProfile, label: 'Balanced Studio', note: 'Crisp PBR + smooth 60fps VU meters' },
              { id: 'ultra' as PowerProfile, label: 'Ultra Fidelity', note: 'Full particle density & cast shadows' },
            ] as const
          ).map((mode) => {
            const active = settings.powerProfile === mode.id;
            const b = getPerformanceBudget(mode.id, false, false);
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, powerProfile: mode.id })}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-deck)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-semibold text-[var(--text-primary)]">{mode.label}</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{mode.note}</div>
                <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] mt-1.5">
                  DPR ≤{b.maxDpr} · {b.targetFps} FPS 3D · {Math.round(b.instanceScale * 100)}% actors ·{' '}
                  {b.enableShadows ? 'Shadows' : 'No shadows'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* THREE.JS ENGINE (mrdoob/three.js) STARTUP CHECK & UPGRADER */}
      <kit-chassis data-testid="threejs-engine-panel" className="p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <div className="w-10 h-10 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
            <Box className="w-5 h-5 text-[var(--accent)]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              Three.js 3D Engine (github.com/mrdoob/three.js)
              <kit-led color={threeStatus?.updateAvailable ? 'amber' : 'green'} on={true} />
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {threeStatus?.message ?? 'Checking bundled Three.js revision...'}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-mono-tabular text-[var(--text-muted)]">
              <kit-vfd className="px-2 py-0.5 text-[11px]">
                Installed: r{threeStatus?.installedRevision ?? 188} ({threeStatus?.installedVersion ?? '0.188.0'})
              </kit-vfd>
              {threeStatus?.latestTag && (
                <kit-vfd className="px-2 py-0.5 text-[11px]">
                  Upstream: {threeStatus.latestTag} ({threeStatus.latestVersion})
                </kit-vfd>
              )}
            </div>
          </div>
        </div>

        <kit-well className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={threeBusy}
            onClick={() => onCheckThreeUpgrade(false)}
            className="kit-key px-3 py-2 text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[var(--accent)] ${threeBusy ? 'animate-spin' : ''}`} />
            Check Release
          </button>
          <button
            type="button"
            disabled={threeBusy}
            onClick={() => onCheckThreeUpgrade(true)}
            className="kit-key px-3 py-2 text-xs font-semibold text-[var(--accent)] whitespace-nowrap disabled:opacity-50"
          >
            {threeBusy ? 'Checking...' : 'Check & Upgrade'}
          </button>
        </kit-well>
      </kit-chassis>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 6 RESIZABLE RESOLUTIONS + PLAYBACK SETTINGS */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Monitor className="w-4 h-4 text-[var(--accent)]" />
            Display Resolution Modes (6 Layouts)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {RESOLUTION_OPTIONS.map((res) => {
              const active = settings.resolutionMode === res.id;
              return (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, resolutionMode: res.id })}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-deck)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{res.label}</div>
                  <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] mt-0.5">{res.dims}</div>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5 text-xs">
            <label className="flex flex-col gap-1 text-[var(--text-secondary)]">
              <div className="flex justify-between">
                <span>Beat-Aware Crossfade Duration</span>
                <span className="font-mono-tabular text-[var(--text-primary)]">{settings.crossfadeSeconds}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                value={settings.crossfadeSeconds}
                onChange={(e) => onUpdateSettings({ ...settings, crossfadeSeconds: Number(e.target.value) })}
                className="hw-slider"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              {[
                { key: 'quietTransitions' as const, label: 'Quiet Tail Transitions' },
                { key: 'djTransitions' as const, label: 'DJ Beat-Match Crossfade' },
                { key: 'highResAudio' as const, label: '24-bit Lossless Engine' },
                { key: 'showTopAnalyzers' as const, label: 'Show Top Scopes & VU' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2 p-2 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] cursor-pointer text-[var(--text-primary)]"
                >
                  <input
                    type="checkbox"
                    checked={settings[item.key]}
                    onChange={(e) => onUpdateSettings({ ...settings, [item.key]: e.target.checked })}
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* TASTE PROFILE, AI BOUNDARIES & SURPRISE ME SAFELY */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
              Taste Profile, Clear AI Boundaries & Safe Surprise
            </h3>
            <button
              type="button"
              onClick={onResetTasteProfile}
              className="text-xs text-rose-400 hover:underline flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              Reset Profile
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <label className="flex items-center gap-2 p-2 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] cursor-pointer text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={tasteProfile.aiRecommendationsEnabled}
                onChange={(e) => onUpdateTaste({ ...tasteProfile, aiRecommendationsEnabled: e.target.checked })}
              />
              Enable AI Recommendations
            </label>
            <label className="flex items-center gap-2 p-2 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] cursor-pointer text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={tasteProfile.noExplicit}
                onChange={(e) => onUpdateTaste({ ...tasteProfile, noExplicit: e.target.checked })}
              />
              Safe: No Explicit Lyrics
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
            <div className="flex justify-between">
              <span>Safe Loudness Ceiling (Nothing Too Loud)</span>
              <span className="font-mono-tabular text-[var(--text-primary)]">{tasteProfile.maxLoudnessDb} dBFS</span>
            </div>
            <input
              type="range"
              min={-16}
              max={0}
              value={tasteProfile.maxLoudnessDb}
              onChange={(e) => onUpdateTaste({ ...tasteProfile, maxLoudnessDb: Number(e.target.value) })}
              className="hw-slider"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
            Temporary Listening Profile
            <select
              value={tasteProfile.activePersona}
              onChange={(e) =>
                onUpdateTaste({
                  ...tasteProfile,
                  activePersona: e.target.value as TasteProfile['activePersona'],
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
            >
              <option value="default">Personal Default Profile</option>
              <option value="focus-work">Deep Focus / Work</option>
              <option value="late-night">Late-Night Quiet</option>
              <option value="workout">High-Energy Workout</option>
              <option value="discovery">Pure Discovery Mode</option>
            </select>
          </label>

          {/* Exclude Artists & Genres */}
          <div className="grid grid-cols-2 gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!blockArtistInput.trim()) return;
                onUpdateTaste({
                  ...tasteProfile,
                  excludedArtists: [...tasteProfile.excludedArtists, blockArtistInput.trim()],
                });
                setBlockArtistInput('');
              }}
              className="flex gap-1"
            >
              <input
                type="text"
                value={blockArtistInput}
                onChange={(e) => setBlockArtistInput(e.target.value)}
                placeholder="Exclude artist..."
                className="min-w-0 flex-1 px-2 py-1 rounded bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <button type="submit" className="px-2 py-1 rounded text-xs bg-[var(--bg-elevated)] border border-[var(--border-strong)]">
                Block
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!blockGenreInput.trim()) return;
                onUpdateTaste({
                  ...tasteProfile,
                  excludedGenres: [...tasteProfile.excludedGenres, blockGenreInput.trim()],
                });
                setBlockGenreInput('');
              }}
              className="flex gap-1"
            >
              <input
                type="text"
                value={blockGenreInput}
                onChange={(e) => setBlockGenreInput(e.target.value)}
                placeholder="Exclude genre..."
                className="min-w-0 flex-1 px-2 py-1 rounded bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <button type="submit" className="px-2 py-1 rounded text-xs bg-[var(--bg-elevated)] border border-[var(--border-strong)]">
                Block
              </button>
            </form>
          </div>

          {(tasteProfile.excludedArtists.length > 0 || tasteProfile.excludedGenres.length > 0) && (
            <div className="text-[11px] text-[var(--text-muted)]">
              Blocked: {[...tasteProfile.excludedArtists, ...tasteProfile.excludedGenres].join(' · ')}
            </div>
          )}
        </div>

        {/* MUSIC WITHOUT A SCREEN (VOICE + AUDIO CUES) */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Mic className="w-4 h-4 text-[var(--accent)]" />
              Music Without a Screen (Driving & Exercise Voice Cues)
            </h3>
            <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={settings.audioCuesEnabled}
                onChange={(e) => onUpdateSettings({ ...settings, audioCuesEnabled: e.target.checked })}
              />
              Audio Earcons
            </label>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Speak short commands or tap tactile cue pads to skip, save, or shift mood with distinct musical earcons.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={startVoiceRecognition}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
            >
              {voiceListening ? 'Listening...' : 'Speak Command'}
            </button>
            {['Play next track', 'Something gentler', 'Keep energy up', 'Save this song'].map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => {
                  setLastVoiceText(`Executed cue: "${cmd}"`);
                  onVoiceCommand(cmd);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-subtle)] bg-[var(--bg-deck)] text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                "{cmd}"
              </button>
            ))}
          </div>
          {lastVoiceText && <div className="text-xs text-[var(--accent)]">{lastVoiceText}</div>}
        </div>

        {/* LISTENING STATS & PERSONAL LISTENING TIMELINE + CROSS-PLATFORM RUST TARGETS */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--accent)]" />
            Personal Listening Timeline & Stats (Non-Competitive)
          </h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] p-2.5">
              <div className="text-lg font-bold font-mono-tabular text-[var(--text-primary)]">{listeningStats.totalSpins}</div>
              <div className="text-[11px] text-[var(--text-muted)]">Local Spins</div>
            </div>
            <div className="rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] p-2.5">
              <div className="text-lg font-bold font-mono-tabular text-[var(--accent)]">{listeningStats.discoveredCount}</div>
              <div className="text-[11px] text-[var(--text-muted)]">Discoveries</div>
            </div>
            <div className="rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] p-2.5">
              <div className="text-lg font-bold font-mono-tabular text-[var(--text-primary)]">{listeningStats.eras.length}</div>
              <div className="text-[11px] text-[var(--text-muted)]">Eras Explored</div>
            </div>
          </div>

          <div className="space-y-1.5">
            {listeningStats.eras.map(([era, count]) => (
              <div key={era} className="flex items-center gap-2 text-xs">
                <span className="w-28 text-[var(--text-secondary)] truncate">{era}</span>
                <div className="flex-1 h-2 rounded-full bg-[var(--bg-deck)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)]"
                    style={{ width: `${Math.min(100, (count / Math.max(1, listeningStats.totalSpins)) * 180)}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-[var(--text-muted)] w-8 text-right">{count}</span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <Cpu className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span>
              Rust / Tauri v2 Native Workspace (`src-tauri/`) & GitHub Actions builds ready for Linux, Windows, macOS, and Android.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
