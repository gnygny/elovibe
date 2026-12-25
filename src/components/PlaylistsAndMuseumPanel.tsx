import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FolderPlus,
  GripVertical,
  HardDrive,
  Landmark,
  Mail,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { buildPersonalMusicMuseum, generatePlaylistWeatherReport } from '../core/aiEngine';
import type { ListeningPostcard, Playlist, Track } from '../core/types';
import { reorderList } from '../core/worlds3d';

interface PlaylistsAndMuseumPanelProps {
  catalog: Track[];
  playlists: Playlist[];
  postcards: ListeningPostcard[];
  playCounts: Record<string, number>;
  currentTrackId: string;
  onCreatePlaylist: (name: string, description: string, trackIds: string[]) => void;
  onUpdatePlaylist: (playlist: Playlist) => void;
  onDeletePlaylist: (id: string) => void;
  onRestorePlaylists: (restored: Playlist[]) => void;
  onPlayPlaylist: (playlist: Playlist) => void;
  onSelectTrack: (track: Track) => void;
  onToggleOfflineTrack: (trackId: string) => void;
  onCachePlaylistOffline: (trackIds: string[]) => void;
  onDeletePostcard: (id: string) => void;
}

export const PlaylistsAndMuseumPanel: React.FC<PlaylistsAndMuseumPanelProps> = ({
  catalog,
  playlists,
  postcards,
  playCounts,
  currentTrackId,
  onCreatePlaylist,
  onUpdatePlaylist,
  onDeletePlaylist,
  onRestorePlaylists,
  onPlayPlaylist,
  onSelectTrack,
  onToggleOfflineTrack,
  onCachePlaylistOffline,
  onDeletePostcard,
}) => {
  const [subTab, setSubTab] = useState<'playlists' | 'museum' | 'postcards' | 'offline'>('playlists');
  const [selectedId, setSelectedId] = useState<string>(playlists[0]?.id ?? '');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [collageSeed, setCollageSeed] = useState(0);
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);
  const [removedMuseumIds, setRemovedMuseumIds] = useState<string[]>([]);
  const [museumRenames, setMuseumRenames] = useState<Record<string, string>>({});

  const selectedPlaylist = playlists.find((p) => p.id === selectedId) ?? playlists[0] ?? null;

  const selectedTracks = useMemo(() => {
    if (!selectedPlaylist) return [];
    return selectedPlaylist.trackIds
      .map((id) => catalog.find((t) => t.id === id))
      .filter((t): t is Track => Boolean(t));
  }, [selectedPlaylist, catalog]);

  // Dynamic mixed-cover mosaic array
  const collageTracks = useMemo(() => {
    if (selectedTracks.length === 0) return [];
    const rotated = [...selectedTracks];
    const shift = collageSeed % rotated.length;
    return [...rotated.slice(shift), ...rotated.slice(0, shift)];
  }, [selectedTracks, collageSeed]);

  const museumWings = useMemo(() => {
    return buildPersonalMusicMuseum(catalog, playCounts).filter((w) => !removedMuseumIds.includes(w.id));
  }, [catalog, playCounts, removedMuseumIds]);

  const offlineStats = useMemo(() => {
    const cached = catalog.filter((t) => t.cachedOffline);
    const totalMb = cached.reduce((s, t) => s + t.sizeMb, 0);
    return { count: cached.length, totalMb: Math.round(totalMb * 10) / 10 };
  }, [catalog]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreatePlaylist(newName.trim(), newDesc.trim() || 'Custom local playlist', [currentTrackId]);
    setNewName('');
    setNewDesc('');
  };

  const handleAddTrackToSelected = (trackId: string) => {
    if (!selectedPlaylist || selectedPlaylist.trackIds.includes(trackId)) return;
    const nextIds = [...selectedPlaylist.trackIds, trackId];
    const nextTracks = nextIds.map((id) => catalog.find((t) => t.id === id)).filter((t): t is Track => Boolean(t));
    onUpdatePlaylist({
      ...selectedPlaylist,
      trackIds: nextIds,
      weatherReport: generatePlaylistWeatherReport(nextTracks),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRemoveTrackFromSelected = (trackId: string) => {
    if (!selectedPlaylist) return;
    const nextIds = selectedPlaylist.trackIds.filter((id) => id !== trackId);
    const nextTracks = nextIds.map((id) => catalog.find((t) => t.id === id)).filter((t): t is Track => Boolean(t));
    onUpdatePlaylist({
      ...selectedPlaylist,
      trackIds: nextIds,
      weatherReport: generatePlaylistWeatherReport(nextTracks),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleReorderSelectedTrack = (fromIdx: number, toIdx: number) => {
    if (!selectedPlaylist || fromIdx === toIdx) return;
    const nextIds = reorderList(selectedPlaylist.trackIds, fromIdx, toIdx);
    onUpdatePlaylist({
      ...selectedPlaylist,
      trackIds: nextIds,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDropTrackToPlaylist = (pl: Playlist, trackId: string) => {
    if (pl.trackIds.includes(trackId)) return;
    const nextIds = [...pl.trackIds, trackId];
    const nextTracks = nextIds.map((id) => catalog.find((t) => t.id === id)).filter((t): t is Track => Boolean(t));
    onUpdatePlaylist({
      ...pl,
      trackIds: nextIds,
      weatherReport: generatePlaylistWeatherReport(nextTracks),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(playlists, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'elovibe-playlists-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setRestoreFeedback('Exported playlists backup to elovibe-playlists-backup.json.');
  };

  const handleImportRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].trackIds) {
          onRestorePlaylists(parsed as Playlist[]);
          setRestoreFeedback(`Restored ${parsed.length} playlists from backup.`);
        } else {
          setRestoreFeedback('Invalid playlist backup file format.');
        }
      } catch {
        setRestoreFeedback('Could not parse JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 p-3.5">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Playlists, Mixed-Cover Collage & Personal Music Museum
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Create, save, restore, and edit playlists with live mixed-cover art mosaics and offline trip readiness.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)]">
          {(
            [
              { id: 'playlists', label: `Playlists (${playlists.length})` },
              { id: 'museum', label: 'Music Museum' },
              { id: 'postcards', label: `Postcards (${postcards.length})` },
              { id: 'offline', label: `Offline (${offlineStats.count}/${catalog.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PLAYLISTS + MIXED-COVER COLLAGE */}
      {subTab === 'playlists' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left column: Create + List + Backup/Restore */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <form
              onSubmit={handleCreate}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-3.5 flex flex-col gap-2"
            >
              <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <FolderPlus className="w-3.5 h-3.5 text-[var(--accent)]" />
                Create New Playlist
              </div>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Playlist name (e.g. Late Studio Drive)"
                aria-label="New playlist name"
                required
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short note or mood"
                aria-label="New playlist description"
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Create & Save Playlist
              </button>
            </form>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">Saved Playlists</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="px-2 py-1 rounded text-[11px] border border-[var(--border-subtle)] bg-[var(--bg-deck)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    Save JSON
                  </button>
                  <label className="px-2 py-1 rounded text-[11px] border border-[var(--border-subtle)] bg-[var(--bg-deck)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    Restore
                    <input type="file" accept="application/json" onChange={handleImportRestore} className="hidden" />
                  </label>
                </div>
              </div>
              {restoreFeedback && <p className="text-[11px] text-[var(--accent)]">{restoreFeedback}</p>}

              <div className="space-y-1.5 max-h-[340px] overflow-y-auto">
                {playlists.map((pl) => {
                  const active = selectedPlaylist?.id === pl.id;
                  return (
                    <div
                      key={pl.id}
                      onDragOver={(e) => {
                        if (e.dataTransfer.types.includes('application/x-elovibe-track')) {
                          e.preventDefault();
                        }
                      }}
                      onDrop={(e) => {
                        const trackId = e.dataTransfer.getData('application/x-elovibe-track');
                        if (trackId) {
                          e.preventDefault();
                          handleDropTrackToPlaylist(pl, trackId);
                          setSelectedId(pl.id);
                        }
                      }}
                      className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-deck)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(pl.id)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{pl.name}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {pl.trackIds.length} tracks · {pl.source === 'local-ai' ? 'Local AI' : pl.source === 'gemini' ? 'Gemini' : 'Saved'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlayPlaylist(pl)}
                        aria-label={`Play playlist ${pl.name}`}
                        className="p-1.5 rounded-md bg-[var(--accent)] text-[var(--accent-contrast)] shrink-0"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: Special Mixed-Cover Collage Panel + Editor */}
          {selectedPlaylist && (
            <div className="lg:col-span-8 flex flex-col gap-4">
              {/* SPECIAL MIXED-COVER COLLAGE PANEL */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {selectedPlaylist.name} — Live Mixed-Cover Collage
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">{selectedPlaylist.description}</p>
                    {selectedPlaylist.weatherReport && (
                      <p className="text-[11px] text-[var(--accent)] mt-0.5">{selectedPlaylist.weatherReport}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCollageSeed((s) => s + 1)}
                      className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-subtle)] bg-[var(--bg-deck)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Rearrange Mosaic
                    </button>
                    <button
                      type="button"
                      onClick={() => onCachePlaylistOffline(selectedPlaylist.trackIds)}
                      className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-subtle)] bg-[var(--bg-deck)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
                    >
                      <HardDrive className="w-3.5 h-3.5" />
                      Save Offline
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlayPlaylist(selectedPlaylist)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center gap-1"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Play Set
                    </button>
                    {playlists.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          onDeletePlaylist(selectedPlaylist.id);
                          setSelectedId(playlists.find((p) => p.id !== selectedPlaylist.id)?.id ?? '');
                        }}
                        aria-label={`Delete playlist ${selectedPlaylist.name}`}
                        className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Mixed-Cover Mosaic */}
                <div
                  data-testid="mixed-cover-collage"
                  className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 rounded-xl overflow-hidden p-1.5 bg-[var(--oled-bg)] border border-[var(--border-strong)]"
                >
                  {collageTracks.slice(0, 6).map((t, idx) => (
                    <button
                      key={`${t.id}-${idx}`}
                      type="button"
                      onClick={() => onSelectTrack(t)}
                      className={`relative overflow-hidden rounded-md group ${
                        idx === 0 && collageTracks.length >= 4 ? 'sm:col-span-2 sm:row-span-2 aspect-square' : 'aspect-square'
                      }`}
                    >
                      <img
                        src={t.coverArtUrl}
                        alt={t.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-1.5 text-left">
                        <div className="text-[10px] font-semibold text-white truncate">{t.title}</div>
                      </div>
                    </button>
                  ))}
                  {collageTracks.length === 0 && (
                    <div className="col-span-6 py-8 text-center text-xs text-[var(--text-muted)]">
                      Add tracks below to generate a live mixed-cover mosaic.
                    </div>
                  )}
                </div>
              </div>

              {/* Tracklist & Add Track Editor */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Playlist Tracks ({selectedTracks.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Add track to playlist"
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          handleAddTrackToSelected(e.target.value);
                          e.target.value = '';
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="">+ Add track to playlist...</option>
                      {catalog
                        .filter((t) => !selectedPlaylist.trackIds.includes(t.id))
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title} — {t.artist}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-subtle)]">
                  {selectedTracks.map((t, i) => (
                    <div
                      key={`${t.id}-${i}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-elovibe-pl-idx', String(i));
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        if (e.dataTransfer.types.includes('application/x-elovibe-pl-idx')) {
                          e.preventDefault();
                        }
                      }}
                      onDrop={(e) => {
                        const fromStr = e.dataTransfer.getData('application/x-elovibe-pl-idx');
                        if (fromStr !== '') {
                          e.preventDefault();
                          handleReorderSelectedTrack(Number(fromStr), i);
                        }
                      }}
                      className="py-2 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
                    >
                      <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <button
                        type="button"
                        onClick={() => onSelectTrack(t)}
                        className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                      >
                        <span className="text-xs font-mono-tabular text-[var(--text-muted)] w-5">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <img
                          src={t.coverArtUrl}
                          alt={t.title}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-9 h-9 rounded object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{t.title}</div>
                          <div className="text-[11px] text-[var(--text-secondary)] truncate">
                            {t.artist} · {selectedPlaylist.whyNotes?.[t.id] ?? `${t.genre} · ${t.bpm} BPM`}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {i > 0 && (
                          <button
                            type="button"
                            onClick={() => handleReorderSelectedTrack(i, i - 1)}
                            aria-label={`Move ${t.title} up`}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {i < selectedTracks.length - 1 && (
                          <button
                            type="button"
                            onClick={() => handleReorderSelectedTrack(i, i + 1)}
                            aria-label={`Move ${t.title} down`}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveTrackFromSelected(t.id)}
                          aria-label={`Remove ${t.title} from playlist`}
                          className="p-1.5 text-[var(--text-muted)] hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PERSONAL MUSIC MUSEUM */}
      {subTab === 'museum' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {museumWings.map((wing) => {
            const displayName = museumRenames[wing.id] ?? wing.name;
            const wingTracks = wing.trackIds
              .map((id) => catalog.find((t) => t.id === id))
              .filter((t): t is Track => Boolean(t));
            return (
              <div
                key={wing.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <Landmark className="w-4 h-4 text-[var(--accent)]" />
                    <button
                      type="button"
                      onClick={() => setRemovedMuseumIds((prev) => [...prev, wing.id])}
                      aria-label={`Remove museum wing ${displayName}`}
                      className="text-[11px] text-[var(--text-muted)] hover:text-rose-400"
                    >
                      Remove
                    </button>
                  </div>
                  <input
                    type="text"
                    value={displayName}
                    aria-label="Rename music museum collection"
                    onChange={(e) => setMuseumRenames((prev) => ({ ...prev, [wing.id]: e.target.value }))}
                    className="w-full bg-transparent text-sm font-bold text-[var(--text-primary)] border-b border-transparent focus:border-[var(--accent)] pb-0.5"
                  />
                  <p className="text-xs text-[var(--text-secondary)] mt-1">{wing.description}</p>
                  <div className="grid grid-cols-4 gap-1 mt-3">
                    {wingTracks.slice(0, 4).map((t) => (
                      <img key={t.id} src={t.coverArtUrl} alt={t.title} referrerPolicy="no-referrer" className="w-full aspect-square rounded object-cover" />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onPlayPlaylist({ ...wing, name: displayName })}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Tour Wing ({wingTracks.length} tracks)
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: LISTENING POSTCARDS */}
      {subTab === 'postcards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {postcards.map((pc) => {
            const track = catalog.find((t) => t.id === pc.trackId);
            if (!track) return null;
            return (
              <div
                key={pc.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <img src={track.coverArtUrl} alt={track.title} referrerPolicy="no-referrer" className="w-14 h-14 rounded-lg object-cover shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[var(--accent)] flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {pc.place}
                    </div>
                    <div className="text-sm font-bold text-[var(--text-primary)] truncate mt-0.5">{track.title}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{track.artist}</div>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed bg-[var(--bg-deck)] rounded-lg p-2.5 border border-[var(--border-subtle)]">
                  "{pc.note}"
                </p>
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>{new Date(pc.createdAt).toLocaleDateString()}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectTrack(track)}
                      className="text-[var(--accent)] hover:underline font-medium"
                    >
                      Play Memory
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePostcard(pc.id)}
                      aria-label={`Delete postcard for ${track.title}`}
                      className="hover:text-rose-400"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {postcards.length === 0 && (
            <div className="col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-secondary)]">
              No postcards yet. Open the Insights panel while playing any song and click "Postcard" to capture a listening memory.
            </div>
          )}
        </div>
      )}

      {/* TAB 4: OFFLINE-READY LISTENING STORAGE MANAGER */}
      {subTab === 'offline' && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[var(--accent)]" />
                Offline Storage Manager ({offlineStats.count} tracks · {offlineStats.totalMb} MB local)
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Ensure every lossless track and playlist is ready locally before flights, road trips, or offline sessions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCachePlaylistOffline(catalog.map((t) => t.id))}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
            >
              Cache Entire Library Offline
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {catalog.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{t.title}</div>
                  <div className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                    {t.format} · {t.sizeMb} MB
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleOfflineTrack(t.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium border flex items-center gap-1 shrink-0 ${
                    t.cachedOffline
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {t.cachedOffline ? (
                    <>
                      <Check className="w-3 h-3" />
                      Offline Ready
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3" />
                      Download
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
