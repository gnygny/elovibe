import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, GripVertical, Play } from 'lucide-react';
import type { Track } from '../core/types';

interface CoverFlowProps {
  tracks: Track[];
  activeTrackId: string;
  onSelectTrack: (track: Track) => void;
  livingArt: boolean;
  bassEnergy: number;
}

export const CoverFlow: React.FC<CoverFlowProps> = ({
  tracks,
  activeTrackId,
  onSelectTrack,
  livingArt,
  bassEnergy,
}) => {
  const activeIdx = Math.max(0, tracks.findIndex((t) => t.id === activeTrackId));
  const visibleOffsets = [-3, -2, -1, 0, 1, 2, 3];
  const swipeStartXRef = useRef<number | null>(null);

  const step = (dir: -1 | 1) => {
    if (tracks.length === 0) return;
    const nextIdx = (activeIdx + dir + tracks.length) % tracks.length;
    onSelectTrack(tracks[nextIdx]);
  };

  return (
    <div
      className="kit-frame relative px-4 pt-3 pb-4 overflow-hidden"
      aria-label="3D Album CoverFlow Carousel"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            CoverFlow Stage
            <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] hidden sm:inline">
              Swipe or drag cover to Deck / Queue
            </span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)] truncate">
            {tracks[activeIdx]?.artist} · {tracks[activeIdx]?.album} ({tracks[activeIdx]?.year})
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous album in CoverFlow"
            className="kit-key w-9 h-9 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next album in CoverFlow"
            className="kit-key w-9 h-9 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3D Perspective Stage with Touch Swipe Support */}
      <div
        className="relative h-[182px] flex items-center justify-center overflow-hidden select-none"
        style={{ perspective: '900px', touchAction: 'pan-y' }}
        onTouchStart={(e) => {
          swipeStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (swipeStartXRef.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? swipeStartXRef.current;
          const dx = endX - swipeStartXRef.current;
          swipeStartXRef.current = null;
          if (Math.abs(dx) >= 36) {
            step(dx > 0 ? -1 : 1);
          }
        }}
      >
        {visibleOffsets.map((offset) => {
          if (tracks.length === 0) return null;
          const idx = (activeIdx + offset + tracks.length) % tracks.length;
          const track = tracks[idx];
          const isCenter = offset === 0;
          const abs = Math.abs(offset);
          const translateX = offset * 108;
          const rotateY = offset * -36;
          const scale = isCenter ? 1 + (livingArt ? bassEnergy * 0.045 : 0) : Math.max(0.62, 0.88 - abs * 0.1);
          const zIndex = 10 - abs;
          const opacity = Math.max(0.28, 1 - abs * 0.24);

          return (
            <button
              key={`${track.id}-${offset}`}
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/x-elovibe-track', track.id);
                e.dataTransfer.effectAllowed = 'copyMove';
              }}
              onClick={() => onSelectTrack(track)}
              aria-label={`Select ${track.title} by ${track.artist}`}
              style={{
                transform: `translateX(${translateX}px) rotateY(${rotateY}deg) scale(${scale})`,
                zIndex,
                opacity,
                transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease',
              }}
              className="absolute w-[144px] h-[144px] rounded-lg overflow-hidden border border-white/15 shadow-2xl group focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-grab active:cursor-grabbing"
            >
              <img
                src={track.coverArtUrl}
                alt={`${track.title} album cover`}
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-cover"
              />
              {isCenter && (
                <>
                  <div className="absolute top-1.5 right-1.5 px-1 py-0.5 rounded bg-black/65 text-white/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 text-[9px] font-mono-tabular">
                    <GripVertical className="w-2.5 h-2.5" />
                    Drag
                  </div>
                  <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="w-10 h-10 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </span>
                  </div>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Track metadata readout */}
      <div className="mt-1 text-center">
        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
          {tracks[activeIdx]?.title}
        </div>
        <div className="text-xs text-[var(--text-secondary)] font-mono-tabular">
          {tracks[activeIdx]?.genre} · {tracks[activeIdx]?.bpm} BPM · {tracks[activeIdx]?.format}{' '}
          {tracks[activeIdx]?.bitDepth}-bit/{Math.round((tracks[activeIdx]?.sampleRate ?? 48000) / 1000)}kHz
        </div>
      </div>
    </div>
  );
};
