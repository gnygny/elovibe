import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Compass,
  Disc3,
  GripVertical,
  Heart,
  ImageDown,
  Loader2,
  Mic2,
  Shuffle,
  Sparkles,
  Waves,
} from 'lucide-react';
import type { InstrumentSpotlight, Track } from '../core/types';
import { explainTrackBridge, formatWhyFallback } from './nowPlayingHelpers';

interface NowPlayingPanelProps {
  track: Track;
  nextTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  currentTime: number;
  isPlaying: boolean;
  bassEnergy: number;
  midEnergy: number;
  highEnergy: number;
  whyNote?: string;
  weatherReport: string;
  liveNotes: string[];
  spotlight: InstrumentSpotlight;
  livingArt: boolean;
  beatReactiveType: boolean;
  forkChoices: { mellow: Track; energetic: Track };
  onSelectTrack: (track: Track) => void;
  onPrevTrack?: () => void;
  onNextTrack?: () => void;
  onDropTrackToQueue?: (trackId: string) => void;
  onReorderQueue?: (fromIndex: number, toIndex: number) => void;
  onSmartQueueAction: (action: 'keep_energy_up' | 'gentler_next' | 'anti_repeat' | 'save_rest') => void;
  onSetSpotlight: (s: InstrumentSpotlight) => void;
  onSavePostcard: (trackId: string, place: string, note: string) => void;
  onChooseFork: (track: Track) => void;
  onSearchCover?: (track: Track) => void;
  coverSearching?: boolean;
  internetEnabled?: boolean;
}

export const NowPlayingPanel: React.FC<NowPlayingPanelProps> = ({
  track,
  nextTrack,
  queue,
  currentIndex,
  currentTime,
  isPlaying,
  bassEnergy,
  midEnergy,
  highEnergy,
  whyNote,
  weatherReport,
  liveNotes,
  spotlight,
  livingArt,
  beatReactiveType,
  forkChoices,
  onSelectTrack,
  onPrevTrack,
  onNextTrack,
  onDropTrackToQueue,
  onReorderQueue,
  onSmartQueueAction,
  onSetSpotlight,
  onSavePostcard,
  onChooseFork,
  onSearchCover,
  coverSearching = false,
  internetEnabled = false,
}) => {
  const [tab, setTab] = useState<'insights' | 'lyrics' | 'queue'>('insights');
  const [showFingerprint, setShowFingerprint] = useState(false);
  const [postcardOpen, setPostcardOpen] = useState(false);
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  const [queueDropActive, setQueueDropActive] = useState(false);
  const [draggedQueueIdx, setDraggedQueueIdx] = useState<number | null>(null);
  const swipeStartRef = useRef<number | null>(null);

  const bridge = nextTrack ? explainTrackBridge(track, nextTrack) : null;
  const activeLyricIdx = track.lyrics.reduce(
    (best, line, i) => (currentTime >= line.time ? i : best),
    0
  );

  const handlePostcardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    onSavePostcard(track.id, place.trim() || 'Listening Room', note.trim());
    setPlace('');
    setNote('');
    setPostcardOpen(false);
  };

  return (
    <aside
      aria-label="Now Playing and Insights"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-elovibe-track')) {
          e.preventDefault();
          setQueueDropActive(true);
        }
      }}
      onDragLeave={() => setQueueDropActive(false)}
      onDrop={(e) => {
        const trackId = e.dataTransfer.getData('application/x-elovibe-track');
        setQueueDropActive(false);
        if (trackId && onDropTrackToQueue) {
          e.preventDefault();
          onDropTrackToQueue(trackId);
          setTab('queue');
        }
      }}
      className={`kit-frame flex flex-col gap-3 p-3.5 h-full overflow-y-auto transition-all ${
        queueDropActive ? 'kit-drop-active' : ''
      }`}
    >
      {/* Segmented header tabs */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)]">
          {(['insights', 'lyrics', 'queue'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === t
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t === 'insights' ? 'Insights' : t === 'lyrics' ? 'Lyrics' : `Queue (${queue.length})`}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowFingerprint((v) => !v)}
          aria-label="Toggle audio fingerprint artwork"
          className="kit-key px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
        >
          {showFingerprint ? 'Album Art' : 'Fingerprint'}
        </button>
      </div>

      {/* Living Album Art OR Audio Fingerprint Signature (Swipe left/right to skip track) */}
      <div
        className="relative rounded-xl overflow-hidden border border-[var(--border-strong)] aspect-square max-h-[248px] mx-auto w-full select-none"
        style={{ touchAction: 'pan-y' }}
        onTouchStart={(e) => {
          swipeStartRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (swipeStartRef.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? swipeStartRef.current;
          const dx = endX - swipeStartRef.current;
          swipeStartRef.current = null;
          if (Math.abs(dx) >= 42) {
            if (dx > 0) onPrevTrack?.();
            else onNextTrack?.();
          }
        }}
      >
        {!showFingerprint ? (
          <img
            src={track.coverArtUrl}
            alt={`${track.title} by ${track.artist}`}
            referrerPolicy="no-referrer"
            draggable={false}
            style={{
              transform: livingArt && isPlaying ? `scale(${1 + bassEnergy * 0.05})` : 'scale(1)',
              transition: 'transform 160ms ease-out',
            }}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-[#070a10] flex flex-col items-center justify-center p-4">
            <svg viewBox="0 0 200 200" className="w-44 h-44">
              {Array.from({ length: 16 }).map((_, i) => {
                const angle = (i * 22.5 * Math.PI) / 180;
                const rOuter = 45 + ((track.bpm + i * 17) % 42) + (isPlaying ? bassEnergy * 10 : 0);
                const x2 = 100 + Math.cos(angle) * rOuter;
                const y2 = 100 + Math.sin(angle) * rOuter;
                return (
                  <g key={i}>
                    <line
                      x1="100"
                      y1="100"
                      x2={x2}
                      y2={y2}
                      stroke={track.coverColors[2]}
                      strokeWidth="2.5"
                      strokeOpacity="0.82"
                    />
                    <circle cx={x2} cy={y2} r="3.5" fill={track.coverColors[1]} />
                  </g>
                );
              })}
              <circle cx="100" cy="100" r="24" fill={track.coverColors[0]} stroke={track.coverColors[2]} strokeWidth="2" />
            </svg>
            <span className="text-[11px] font-mono-tabular text-slate-400">
              Audio Fingerprint · {track.musicalKey} · {track.bpm} BPM
            </span>
          </div>
        )}
        {onSearchCover && !showFingerprint && (
          <button
            type="button"
            data-testid="search-cover-online-btn"
            disabled={coverSearching}
            onClick={() => onSearchCover(track)}
            title={
              internetEnabled
                ? 'Search internet for official album cover art'
                : 'Search internet for album cover art (requires Optional Internet enabled)'
            }
            className="kit-key absolute bottom-2 right-2 px-2 py-1 text-[10px] font-medium text-white bg-black/70 hover:bg-black/85 border-white/25 flex items-center gap-1 backdrop-blur-sm disabled:opacity-60"
          >
            {coverSearching ? (
              <Loader2 className="w-3 h-3 animate-spin text-[var(--accent)]" />
            ) : (
              <ImageDown className="w-3 h-3 text-[var(--accent)]" />
            )}
            {coverSearching ? 'Searching...' : 'Find Cover'}
          </button>
        )}
      </div>

      {/* Beat-Reactive Title */}
      <div className="text-center">
        <h3
          style={{
            transform: beatReactiveType && isPlaying ? `scale(${1 + bassEnergy * 0.035})` : 'scale(1)',
            transition: 'transform 140ms ease-out',
          }}
          className="text-base font-bold text-[var(--text-primary)] leading-snug"
        >
          {track.title}
        </h3>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          {track.artist} · {track.album}
        </p>
        <p className="text-[11px] font-mono-tabular text-[var(--text-muted)] mt-1">
          {track.genre} · {track.year} · {track.musicalKey} · {track.bpm} BPM
        </p>
      </div>

      {tab === 'insights' && (
        <div className="flex flex-col gap-3 text-xs">
          {/* Why this song */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-2.5">
            <div className="flex items-center justify-between mb-1">
              <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                Why this song?
              </span>
              <button
                type="button"
                onClick={() => setPostcardOpen((v) => !v)}
                className="text-[11px] text-[var(--accent)] hover:underline flex items-center gap-1"
              >
                <BookmarkPlus className="w-3 h-3" />
                Postcard
              </button>
            </div>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              {whyNote || formatWhyFallback(track)}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1.5">{track.themeSummary}</p>
          </div>

          {postcardOpen && (
            <form onSubmit={handlePostcardSubmit} className="rounded-lg border border-[var(--accent)] bg-[var(--bg-deck)] p-2.5 flex flex-col gap-2">
              <div className="text-[11px] font-medium text-[var(--text-primary)]">Save Listening Postcard</div>
              <input
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder="Where were you? (e.g. Rainy train)"
                className="w-full px-2.5 py-1.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What does this song remind you of?"
                rows={2}
                required
                className="w-full px-2.5 py-1.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPostcardOpen(false)} className="px-2.5 py-1 rounded text-[11px] text-[var(--text-secondary)]">
                  Cancel
                </button>
                <button type="submit" className="px-3 py-1 rounded text-[11px] font-medium bg-[var(--accent)] text-[var(--accent-contrast)]">
                  Save Note
                </button>
              </div>
            </form>
          )}

          {/* Instrument Layers & Instrument Spotlight */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-2.5">
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <Waves className="w-3.5 h-3.5 text-[var(--accent)]" />
                Instrument Layers & Spotlight
              </span>
              {spotlight !== 'none' && (
                <button
                  type="button"
                  onClick={() => onSetSpotlight('none')}
                  className="text-[10px] text-[var(--accent)] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              {(
                [
                  { id: 'vocals', label: 'Vocals / Lead', level: midEnergy },
                  { id: 'bass', label: 'Bass', level: bassEnergy },
                  { id: 'keys', label: 'Piano / Keys', level: (midEnergy + highEnergy) * 0.5 },
                  { id: 'percussion', label: 'Percussion', level: highEnergy },
                ] as const
              ).map((layer) => {
                const active = spotlight === layer.id;
                const barW = Math.min(100, Math.round((isPlaying ? layer.level : 0.18) * 120));
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => onSetSpotlight(active ? 'none' : layer.id)}
                    className={`text-left p-2 rounded-md border transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="text-[11px] font-medium text-[var(--text-primary)] truncate">{layer.label}</div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--bg-deck)] mt-1.5 overflow-hidden">
                      <div className="h-full bg-[var(--accent)] transition-all duration-100" style={{ width: `${barW}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Instruments: {track.instruments.join(' · ')}
            </div>
          </div>

          {/* Song-to-Song Bridge */}
          {bridge && nextTrack && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-2.5">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-[var(--text-primary)]">Song-to-Song Bridge</span>
                <span className="font-mono-tabular text-[11px] text-[var(--accent)]">{bridge.compatibility}% flow</span>
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed">{bridge.summary}</p>
            </div>
          )}

          {/* Choose-your-own mix fork */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-2.5">
            <div className="font-semibold text-[var(--text-primary)] mb-1.5 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[var(--accent)]" />
              Choose-Your-Own Next Direction
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChooseFork(forkChoices.mellow)}
                className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-left"
              >
                <div className="text-[10px] text-[var(--accent)]">Stay Mellow</div>
                <div className="text-[11px] font-medium text-[var(--text-primary)] truncate mt-0.5">
                  {forkChoices.mellow.title}
                </div>
              </button>
              <button
                type="button"
                onClick={() => onChooseFork(forkChoices.energetic)}
                className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-left"
              >
                <div className="text-[10px] text-[var(--accent)]">Pick Up Pace</div>
                <div className="text-[11px] font-medium text-[var(--text-primary)] truncate mt-0.5">
                  {forkChoices.energetic.title}
                </div>
              </button>
            </div>
          </div>

          {/* Playlist Weather Report & Live Mix Notes */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-2.5">
            <div className="font-semibold text-[var(--text-primary)] mb-1">Playlist Weather Report</div>
            <p className="text-[var(--text-secondary)]">{weatherReport}</p>
            {liveNotes.length > 0 && (
              <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] space-y-1">
                {liveNotes.map((n, i) => (
                  <div key={i}>· {n}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'lyrics' && (
        <div className="flex flex-col gap-2.5 flex-1">
          {track.lyrics.length === 0 ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-4 text-center">
              <Mic2 className="w-6 h-6 mx-auto text-[var(--text-muted)] mb-2" />
              <div className="text-xs font-medium text-[var(--text-primary)]">Instrumental Track</div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                No vocal lyrics. Follow the harmonic sections below:
              </p>
              <div className="mt-3 space-y-1.5 text-left">
                {track.sections.map((sec) => {
                  const active = currentTime >= sec.start && currentTime <= sec.end;
                  return (
                    <div
                      key={sec.name}
                      className={`px-2.5 py-1.5 rounded text-xs flex justify-between font-mono-tabular ${
                        active ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      <span>{sec.name}</span>
                      <span>{sec.energy}% energy</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-deck)] p-3 space-y-2.5">
              {track.lyrics.map((line, i) => {
                const isActive = i === activeLyricIdx;
                return (
                  <div
                    key={`${line.time}-${i}`}
                    style={{
                      transform:
                        isActive && beatReactiveType && isPlaying
                          ? `scale(${1 + bassEnergy * 0.03})`
                          : 'scale(1)',
                    }}
                    className={`transition-all duration-150 origin-left ${
                      isActive ? 'text-[var(--text-primary)] font-semibold text-sm' : 'text-[var(--text-muted)] text-xs'
                    }`}
                  >
                    {line.section && isActive && (
                      <div className="text-[10px] text-[var(--accent)] font-mono-tabular mb-0.5">{line.section}</div>
                    )}
                    {line.text}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'queue' && (
        <div className="flex flex-col gap-2.5">
          {/* Smart Queue One-Tap Actions */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onSmartQueueAction('keep_energy_up')}
              className="kit-key px-2 py-1.5 text-[11px] font-medium text-[var(--text-primary)]"
            >
              Keep energy up
            </button>
            <button
              type="button"
              onClick={() => onSmartQueueAction('gentler_next')}
              className="kit-key px-2 py-1.5 text-[11px] font-medium text-[var(--text-primary)]"
            >
              Play gentler next
            </button>
            <button
              type="button"
              onClick={() => onSmartQueueAction('anti_repeat')}
              className="kit-key px-2 py-1.5 text-[11px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-1"
            >
              <Shuffle className="w-3 h-3" />
              Anti-repeat
            </button>
            <button
              type="button"
              onClick={() => onSmartQueueAction('save_rest')}
              className="kit-key px-2 py-1.5 text-[11px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-1"
            >
              <Heart className="w-3 h-3" />
              Save rest later
            </button>
          </div>

          <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] px-1">
            Drop tracks here from Library or drag rows to reorder
          </div>

          {/* Draggable & Touch-Reorderable Queue Track List */}
          <div className="space-y-1">
            {queue.map((qTrack, idx) => {
              const current = idx === currentIndex;
              return (
                <div
                  key={`${qTrack.id}-${idx}`}
                  draggable
                  onDragStart={(e) => {
                    setDraggedQueueIdx(idx);
                    e.dataTransfer.setData('application/x-elovibe-queue-idx', String(idx));
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    if (draggedQueueIdx !== null) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const fromIdxStr = e.dataTransfer.getData('application/x-elovibe-queue-idx');
                    if (fromIdxStr !== '' && onReorderQueue) {
                      onReorderQueue(Number(fromIdxStr), idx);
                    }
                    setDraggedQueueIdx(null);
                  }}
                  onDragEnd={() => setDraggedQueueIdx(null)}
                  className={`w-full flex items-center gap-1.5 p-1.5 rounded-lg transition-colors cursor-grab active:cursor-grabbing ${
                    current
                      ? 'bg-[var(--accent-soft)] border border-[var(--accent)]'
                      : 'hover:bg-[var(--bg-elevated)] border border-transparent'
                  }`}
                >
                  <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  <button
                    type="button"
                    onClick={() => onSelectTrack(qTrack)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <img
                      src={qTrack.coverArtUrl}
                      alt={qTrack.title}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-8 h-8 rounded object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[var(--text-primary)] truncate">{qTrack.title}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        {qTrack.artist} · {qTrack.bpm} BPM
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {current ? (
                      <Disc3 className="w-4 h-4 text-[var(--accent)] animate-spin mr-1" />
                    ) : null}
                    {onReorderQueue && idx > 0 && (
                      <button
                        type="button"
                        onClick={() => onReorderQueue(idx, idx - 1)}
                        aria-label={`Move ${qTrack.title} up in queue`}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                    )}
                    {onReorderQueue && idx < queue.length - 1 && (
                      <button
                        type="button"
                        onClick={() => onReorderQueue(idx, idx + 1)}
                        aria-label={`Move ${qTrack.title} down in queue`}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
