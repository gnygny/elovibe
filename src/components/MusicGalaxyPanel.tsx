import React, { useMemo, useState } from 'react';
import { CheckCircle2, Compass, GitBranch, Play, Sparkles, Trophy } from 'lucide-react';
import { explainTrackBridge } from '../core/aiEngine';
import type { DiscoveryMission, Playlist, Track } from '../core/types';

interface MusicGalaxyPanelProps {
  catalog: Track[];
  currentTrack: Track;
  playlists: Playlist[];
  activePlaylistId: string | null;
  missions: DiscoveryMission[];
  playCounts: Record<string, number>;
  onSelectTrack: (track: Track) => void;
  onPlayPlaylist: (playlist: Playlist) => void;
}

export const MusicGalaxyPanel: React.FC<MusicGalaxyPanelProps> = ({
  catalog,
  currentTrack,
  playlists,
  activePlaylistId,
  missions,
  playCounts,
  onSelectTrack,
  onPlayPlaylist,
}) => {
  const [subView, setSubView] = useState<'galaxy' | 'journey' | 'dna' | 'missions'>('galaxy');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(
    activePlaylistId || playlists[0]?.id || ''
  );

  const activeRoutePlaylist = playlists.find((p) => p.id === selectedPlaylistId) ?? playlists[0];

  // Related tracks forming the Now-Playing Constellation
  const constellation = useMemo(() => {
    return catalog
      .filter((t) => t.id !== currentTrack.id)
      .map((t) => ({ track: t, bridge: explainTrackBridge(currentTrack, t) }))
      .sort((a, b) => b.bridge.compatibility - a.bridge.compatibility)
      .slice(0, 5);
  }, [catalog, currentTrack]);

  // Musical DNA genre/instrument stats
  const dnaProfile = useMemo(() => {
    const genres = new Map<string, number>();
    const instruments = new Map<string, number>();
    for (const t of catalog) {
      const weight = 1 + (playCounts[t.id] ?? 0);
      genres.set(t.genre, (genres.get(t.genre) ?? 0) + weight);
      for (const inst of t.instruments) {
        instruments.set(inst, (instruments.get(inst) ?? 0) + weight);
      }
    }
    return {
      genres: Array.from(genres.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8),
      instruments: Array.from(instruments.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8),
      unexplored: catalog.filter((t) => (playCounts[t.id] ?? 0) === 0).slice(0, 5),
    };
  }, [catalog, playCounts]);

  const toScreen = (pos: { x: number; y: number }) => ({
    x: 420 + pos.x * 4.7,
    y: 230 - pos.y * 2.7,
  });

  const routeTracks = (activeRoutePlaylist?.trackIds ?? [])
    .map((id) => catalog.find((t) => t.id === id))
    .filter((t): t is Track => Boolean(t));

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 p-3.5">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Compass className="w-4 h-4 text-[var(--accent)]" />
            Music Galaxy & Musical DNA Explorer
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Your library forms an explorable starfield — playlists become constellations and rare tracks appear as undiscovered stars.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)]">
          {(
            [
              { id: 'galaxy', label: 'Music Galaxy' },
              { id: 'journey', label: 'Track Journey Map' },
              { id: 'dna', label: 'Musical DNA Map' },
              { id: 'missions', label: 'Discovery Missions' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubView(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                subView === t.id
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* VIEW 1: SIGNATURE MUSIC GALAXY */}
      {subView === 'galaxy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 rounded-xl border border-[var(--border-subtle)] bg-[#060912] p-3 relative overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span>Playlist Route:</span>
                <select
                  aria-label="Select playlist constellation route"
                  value={activeRoutePlaylist?.id ?? ''}
                  onChange={(e) => setSelectedPlaylistId(e.target.value)}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100"
                >
                  {playlists.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.name} ({pl.trackIds.length} stars)
                    </option>
                  ))}
                </select>
                {activeRoutePlaylist && (
                  <button
                    type="button"
                    onClick={() => onPlayPlaylist(activeRoutePlaylist)}
                    className="px-2.5 py-1 rounded bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-medium flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Fly Route
                  </button>
                )}
              </div>
              <div className="text-[11px] font-mono-tabular text-slate-400">
                Solid = Familiar · Hollow Ring = Undiscovered Star
              </div>
            </div>

            <svg
              viewBox="0 0 840 460"
              data-testid="music-galaxy-svg"
              className="w-full h-[390px] rounded-lg bg-[#05070f] border border-white/10"
            >
              <defs>
                <radialGradient id="nebulaA" cx="30%" cy="35%" r="55%">
                  <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#05070f" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="nebulaB" cx="75%" cy="65%" r="50%">
                  <stop offset="0%" stopColor="#0d9488" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#05070f" stopOpacity="0" />
                </radialGradient>
              </defs>

              <rect width="840" height="460" fill="#05070f" />
              <rect width="840" height="460" fill="url(#nebulaA)" />
              <rect width="840" height="460" fill="url(#nebulaB)" />

              {/* Subtle axis sectors */}
              <line x1="420" y1="20" x2="420" y2="440" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 6" />
              <line x1="20" y1="230" x2="820" y2="230" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 6" />
              <text x="30" y="34" fill="#64748b" fontSize="11" fontFamily="monospace">Acoustic & Organic</text>
              <text x="695" y="34" fill="#64748b" fontSize="11" fontFamily="monospace">Electronic & Kinetic</text>
              <text x="30" y="446" fill="#64748b" fontSize="11" fontFamily="monospace">Warm & Nostalgic</text>
              <text x="695" y="446" fill="#64748b" fontSize="11" fontFamily="monospace">Cosmic & Futuristic</text>

              {/* Playlist route constellation lines */}
              {routeTracks.length > 1 && (
                <polyline
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2"
                  strokeOpacity="0.65"
                  strokeDasharray="6 4"
                  points={routeTracks
                    .map((t) => {
                      const pt = toScreen(t.galaxyPos);
                      return `${pt.x},${pt.y}`;
                    })
                    .join(' ')}
                />
              )}

              {/* Now-Playing Constellation links */}
              {constellation.map(({ track }) => {
                const a = toScreen(currentTrack.galaxyPos);
                const b = toScreen(track.galaxyPos);
                return (
                  <line
                    key={`link-${track.id}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="#f8fafc"
                    strokeWidth="1"
                    strokeOpacity="0.28"
                  />
                );
              })}

              {/* Library Star Nodes */}
              {catalog.map((track) => {
                const pt = toScreen(track.galaxyPos);
                const isCurrent = track.id === currentTrack.id;
                const isUndiscovered = (playCounts[track.id] ?? 0) === 0 && track.familiarity < 65;
                const r = isCurrent ? 11 : 6 + (track.energy / 100) * 3.5;

                return (
                  <g
                    key={track.id}
                    onClick={() => onSelectTrack(track)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Star ${track.title} by ${track.artist}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') onSelectTrack(track);
                    }}
                    className="cursor-pointer"
                  >
                    {isCurrent && (
                      <circle cx={pt.x} cy={pt.y} r="20" fill="none" stroke="var(--accent)" strokeWidth="2" strokeOpacity="0.7" />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={r}
                      fill={isUndiscovered ? '#05070f' : track.coverColors[2]}
                      stroke={isCurrent ? '#ffffff' : track.coverColors[2]}
                      strokeWidth={isUndiscovered ? 2.2 : 1.5}
                    />
                    <text
                      x={pt.x}
                      y={pt.y + r + 13}
                      textAnchor="middle"
                      fill={isCurrent ? '#ffffff' : '#cbd5e1'}
                      fontSize={isCurrent ? '11' : '9.5'}
                      fontWeight={isCurrent ? '700' : '500'}
                    >
                      {track.title.length > 18 ? `${track.title.slice(0, 17)}…` : track.title}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Now-Playing Constellation Side Inspector */}
          <div className="lg:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              Now-Playing Constellation
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Tracks orbiting <strong className="text-[var(--text-primary)]">{currentTrack.title}</strong> with visible sonic bridges:
            </p>
            <div className="space-y-2">
              {constellation.map(({ track, bridge }) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onSelectTrack(track)}
                  className="w-full text-left p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] hover:border-[var(--accent)] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{track.title}</span>
                    <span className="text-[11px] font-mono-tabular text-[var(--accent)] shrink-0">
                      {bridge.compatibility}% match
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{track.artist} · {track.genre}</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-1">{bridge.sharedTraits.join(' · ') || 'Harmonic contrast path'}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: TRACK JOURNEY MAP */}
      {subView === 'journey' && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[var(--accent)]" />
                Track Journey Map & Mood Weather Forecast
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {activeRoutePlaylist?.weatherReport || 'Each song becomes a stop showing how energy and mood evolve along the route.'}
              </p>
            </div>
            <select
              aria-label="Choose playlist journey"
              value={activeRoutePlaylist?.id ?? ''}
              onChange={(e) => setSelectedPlaylistId(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
            >
              {playlists.map((pl) => (
                <option key={pl.id} value={pl.id}>{pl.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {routeTracks.map((track, idx) => {
              const next = routeTracks[idx + 1];
              const bridge = next ? explainTrackBridge(track, next) : null;
              return (
                <div
                  key={`${track.id}-${idx}`}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[var(--accent)]">
                    <span>Stop 0{idx + 1} · {track.moods[0]}</span>
                    <span>{track.energy}% energy · {track.bpm} BPM</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTrack(track)}
                    className="flex items-center gap-2.5 text-left group"
                  >
                    <img src={track.coverArtUrl} alt={track.title} referrerPolicy="no-referrer" className="w-11 h-11 rounded object-cover" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] truncate">
                        {track.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">{track.artist}</div>
                    </div>
                  </button>
                  <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                    <div className="h-full bg-[var(--accent)]" style={{ width: `${track.energy}%` }} />
                  </div>
                  {bridge && next && (
                    <div className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                      → Next bridge ({bridge.compatibility}%): {bridge.sharedTraits[0] ?? 'Smooth crossfade'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 3: MUSICAL DNA MAP */}
      {subView === 'dna' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Genre Strands</h3>
            <div className="space-y-2.5">
              {dnaProfile.genres.map(([genre, score]) => {
                const max = dnaProfile.genres[0]?.[1] || 1;
                return (
                  <div key={genre}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[var(--text-primary)]">{genre}</span>
                      <span className="font-mono-tabular text-[var(--text-secondary)]">{Math.round((score / max) * 100)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-deck)] overflow-hidden">
                      <div className="h-full bg-[var(--accent)]" style={{ width: `${(score / max) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Signature Instruments</h3>
            <div className="space-y-2">
              {dnaProfile.instruments.map(([inst, score]) => (
                <div
                  key={inst}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-[var(--border-subtle)] last:border-0"
                >
                  <span className="text-[var(--text-primary)]">{inst}</span>
                  <span className="font-mono-tabular text-[var(--text-secondary)]">{score} affinity</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-2">Paths to Unfamiliar Sounds</h3>
            <p className="text-xs text-[var(--text-secondary)] mb-3">
              Undiscovered corners of your local archive ready to expand your DNA:
            </p>
            <div className="space-y-2">
              {dnaProfile.unexplored.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTrack(t)}
                  className="w-full text-left p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] hover:border-[var(--accent)]"
                >
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{t.title}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {t.artist} · {t.genre} · {t.instruments[0]}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 4: DISCOVERY MISSIONS */}
      {subView === 'missions' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {missions.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Trophy className="w-5 h-5 text-[var(--accent)]" />
                  <span className={`text-xs font-medium ${m.completed ? 'text-emerald-400' : 'text-[var(--text-muted)]'}`}>
                    {m.completed ? 'Completed' : 'Active Mission'}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{m.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{m.description}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">Target: {m.targetValue}</span>
                {m.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const match = catalog.find(
                        (t) =>
                          t.genre === m.targetValue ||
                          t.era === m.targetValue ||
                          t.instruments.some((i) => i.includes(m.targetValue))
                      );
                      if (match) onSelectTrack(match);
                    }}
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Try matching track →
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
