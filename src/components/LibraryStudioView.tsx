import React, { useMemo, useRef, useState } from 'react';
import { Disc3, FolderInput, FolderUp, Grid, GripVertical, List, ListPlus, Monitor, Play, Search, X } from 'lucide-react';
import { naturalLanguageSearch } from '../core/aiEngine';
import type { ResolutionMode, TasteProfile, Track } from '../core/types';
import { CoverFlow } from './CoverFlow';
import { formatDuration } from './HardwareControls';

interface LibraryStudioViewProps {
  catalog: Track[];
  currentTrack: Track;
  isPlaying: boolean;
  bassEnergy: number;
  livingArt: boolean;
  tasteProfile: TasteProfile;
  resolutionMode: ResolutionMode;
  onSelectTrack: (track: Track) => void;
  onAddToQueue?: (track: Track) => void;
  onImportLocalFiles: (files: FileList) => void;
  onChangeResolution: (mode: ResolutionMode) => void;
}

const RES_BUTTONS: Array<{ id: ResolutionMode; label: string }> = [
  { id: 'hd-full', label: 'HD Full' },
  { id: 'desktop', label: 'Desktop' },
  { id: 'compact', label: 'Compact' },
  { id: 'miniplayer', label: 'Mini' },
  { id: 'mobile', label: 'Mobile' },
  { id: 'widget', label: 'Widget' },
];

export const LibraryStudioView: React.FC<LibraryStudioViewProps> = ({
  catalog,
  currentTrack,
  isPlaying,
  bassEnergy,
  livingArt,
  tasteProfile,
  resolutionMode,
  onSelectTrack,
  onAddToQueue,
  onImportLocalFiles,
  onChangeResolution,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'tracks'>('grid');
  const [genreFilter, setGenreFilter] = useState<string>('All');
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const genres = useMemo(() => {
    return ['All', ...Array.from(new Set(catalog.map((t) => t.genre)))];
  }, [catalog]);

  const searchResults = useMemo(() => {
    const base = naturalLanguageSearch(catalog, searchQuery, tasteProfile);
    if (genreFilter === 'All') return base;
    return base.filter((entry) => entry.track.genre === genreFilter);
  }, [catalog, searchQuery, genreFilter, tasteProfile]);

  return (
    <div className="flex flex-col gap-3.5 min-w-0">
      {/* Workspace Toolbar: Natural-Language Search + Local Audio Import + Resolution Switcher */}
      <div className="kit-frame flex flex-wrap items-center justify-between gap-2.5 p-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Natural language music search"
            placeholder='Describe a song... "mellow guitar warm summer evening" or drop audio files / folder'
            className="w-full pl-9 pr-8 py-2 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="kit-key px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
            <FolderUp className="w-3.5 h-3.5 text-[var(--accent)]" />
            Load Audio
            <input
              type="file"
              accept="audio/*"
              multiple
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onImportLocalFiles(e.target.files);
                }
              }}
              className="hidden"
            />
          </label>

          <button
            type="button"
            data-testid="load-folder-button"
            onClick={() => folderInputRef.current?.click()}
            className="kit-key px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FolderInput className="w-3.5 h-3.5 text-[var(--accent)]" />
            Load Folder
          </button>
          <input
            ref={(el) => {
              folderInputRef.current = el;
              if (el) {
                el.setAttribute('webkitdirectory', '');
                el.setAttribute('directory', '');
              }
            }}
            type="file"
            multiple
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportLocalFiles(e.target.files);
              }
            }}
            className="hidden"
          />

          {/* Resolution Quick Switcher */}
          <div
            className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)]"
            aria-label="Resolution layout selector"
          >
            <Monitor className="w-3.5 h-3.5 text-[var(--text-muted)] mx-1.5 shrink-0" />
            {RES_BUTTONS.map((rb) => (
              <button
                key={rb.id}
                type="button"
                onClick={() => onChangeResolution(rb.id)}
                className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  resolutionMode === rb.id
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {rb.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3D CoverFlow Carousel */}
      {!searchQuery && (
        <CoverFlow
          tracks={catalog}
          activeTrackId={currentTrack.id}
          onSelectTrack={onSelectTrack}
          livingArt={livingArt}
          bassEnergy={bassEnergy}
        />
      )}

      {/* Library Section Header & Draggable Tracks */}
      <div className="kit-frame p-3.5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <span className="text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap mr-1">
              {searchQuery ? `Semantic Matches (${searchResults.length})` : `Local Library (${searchResults.length})`}
            </span>
            {genres.slice(0, 7).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenreFilter(g)}
                className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap transition-colors ${
                  genreFilter === g
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-medium'
                    : 'bg-[var(--bg-deck)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Album grid view"
              className={`p-1.5 rounded ${
                viewMode === 'grid' ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tracks')}
              aria-label="Track list view"
              className={`p-1.5 rounded ${
                viewMode === 'tracks' ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Grid View */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {searchResults.map(({ track, reason }) => {
              const active = track.id === currentTrack.id;
              return (
                <div
                  key={track.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-elovibe-track', track.id);
                    e.dataTransfer.effectAllowed = 'copyMove';
                  }}
                  className={`group rounded-xl border p-2.5 text-left transition-colors flex flex-col gap-2 cursor-grab active:cursor-grabbing ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-deck)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTrack(track)}
                    aria-label={`Play ${track.title} by ${track.artist}`}
                    className="relative aspect-square rounded-lg overflow-hidden w-full"
                  >
                    <img
                      src={track.coverArtUrl}
                      alt={`${track.title} album art`}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <span className="absolute top-1.5 left-1.5 px-1 py-0.5 rounded bg-black/65 text-white/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 text-[9px] font-mono-tabular">
                      <GripVertical className="w-2.5 h-2.5" />
                      Drag
                    </span>
                    <div className="absolute right-2 bottom-2 w-8 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                      {active && isPlaying ? (
                        <Disc3 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      )}
                    </div>
                  </button>
                  <div className="min-w-0 flex items-start justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectTrack(track)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{track.title}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">{track.artist}</div>
                      <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] mt-0.5 truncate">
                        {track.genre} · {track.bpm} BPM · {formatDuration(track.duration)}
                      </div>
                      {searchQuery && (
                        <div className="text-[10px] text-[var(--accent)] mt-1 line-clamp-2">{reason}</div>
                      )}
                    </button>
                    {onAddToQueue && (
                      <button
                        type="button"
                        onClick={() => onAddToQueue(track)}
                        aria-label={`Add ${track.title} to queue`}
                        title="Add to queue"
                        className="kit-key w-8 h-8 shrink-0 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)]"
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Dense Track Table View */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <th className="py-2 pr-2 font-medium">#</th>
                  <th className="py-2 pr-3 font-medium">Track (Drag to Deck / Queue)</th>
                  <th className="py-2 pr-3 font-medium hidden sm:table-cell">Genre</th>
                  <th className="py-2 pr-3 font-medium hidden md:table-cell">Format</th>
                  <th className="py-2 pr-3 font-medium text-right">BPM</th>
                  <th className="py-2 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                {searchResults.map(({ track }, idx) => {
                  const active = track.id === currentTrack.id;
                  return (
                    <tr
                      key={track.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-elovibe-track', track.id);
                        e.dataTransfer.effectAllowed = 'copyMove';
                      }}
                      onClick={() => onSelectTrack(track)}
                      className={`cursor-pointer transition-colors ${
                        active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <td className="py-2 pr-2 font-mono-tabular text-[var(--text-muted)]">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2.5">
                          <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          <img
                            src={track.coverArtUrl}
                            alt={track.title}
                            referrerPolicy="no-referrer"
                            draggable={false}
                            className="w-8 h-8 rounded object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text-primary)] truncate">{track.title}</div>
                            <div className="text-[11px] text-[var(--text-secondary)] truncate">{track.artist}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-[var(--text-secondary)] hidden sm:table-cell">{track.genre}</td>
                      <td className="py-2 pr-3 font-mono-tabular text-[11px] text-[var(--text-muted)] hidden md:table-cell">
                        {track.format} {track.bitDepth}b
                      </td>
                      <td className="py-2 pr-3 font-mono-tabular text-right text-[var(--text-secondary)]">{track.bpm}</td>
                      <td className="py-2 font-mono-tabular text-right text-[var(--text-secondary)]">
                        {formatDuration(track.duration)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
