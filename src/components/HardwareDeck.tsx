import React, { useState } from 'react';
import {
  FastForward,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Rewind,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import type { DspEffectsState, ResolutionMode, Track } from '../core/types';
import {
  ContinuousDial,
  JogWheel,
  ParameterBank,
  ShuttleBalance,
  TouchStrip,
  VolumeMeter,
} from './HardwareControls';

interface HardwareDeckProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  volume: number;
  shuffle: boolean;
  repeat: boolean;
  dsp: DspEffectsState;
  vuLeft: number;
  vuRight: number;
  peakLeft: number;
  peakRight: number;
  bassEnergy: number;
  resolutionMode: ResolutionMode;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onUpdateDsp: (patch: Partial<DspEffectsState>) => void;
  onOpenDsp: () => void;
  onExpandFull: () => void;
  onDropTrackId?: (trackId: string) => void;
  onDropFilesDataTransfer?: (dataTransfer: DataTransfer) => void;
}

export const HardwareDeck: React.FC<HardwareDeckProps> = ({
  track,
  isPlaying,
  currentTime,
  volume,
  shuffle,
  repeat,
  dsp,
  vuLeft,
  vuRight,
  peakLeft,
  peakRight,
  bassEnergy,
  resolutionMode,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onVolumeChange,
  onToggleShuffle,
  onToggleRepeat,
  onUpdateDsp,
  onOpenDsp,
  onExpandFull,
  onDropTrackId,
  onDropFilesDataTransfer,
}) => {
  const [dragOverDeck, setDragOverDeck] = useState(false);
  const isMicro = resolutionMode === 'widget' || resolutionMode === 'miniplayer';

  const handleDragOver = (e: React.DragEvent) => {
    if (
      e.dataTransfer.types.includes('application/x-elovibe-track') ||
      e.dataTransfer.types.includes('text/plain') ||
      e.dataTransfer.types.includes('Files')
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setDragOverDeck(true);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverDeck(false);
    const id = e.dataTransfer.getData('application/x-elovibe-track') || e.dataTransfer.getData('text/plain');
    if (id && onDropTrackId) {
      e.stopPropagation();
      onDropTrackId(id);
      return;
    }
    if ((e.dataTransfer.items?.length || e.dataTransfer.files?.length) && onDropFilesDataTransfer) {
      e.stopPropagation();
      onDropFilesDataTransfer(e.dataTransfer);
    }
  };

  if (resolutionMode === 'widget') {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={() => setDragOverDeck(false)}
        onDrop={handleDrop}
        className={`kit-frame p-3 flex flex-col gap-2.5 rounded-xl ${dragOverDeck ? 'kit-drop-active' : ''}`}
      >
        <div className="flex items-center gap-2.5">
          <img src={track.coverArtUrl} alt={track.title} referrerPolicy="no-referrer" className="w-11 h-11 rounded-lg object-cover shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[var(--text-primary)] truncate">{track.title}</div>
            <div className="text-[11px] text-[var(--text-secondary)] truncate">{track.artist}</div>
          </div>
          <button type="button" onClick={onPrevTrack} aria-label="Rewind to previous track" className="kit-key p-2 rounded text-[var(--text-primary)]">
            <Rewind className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            aria-pressed={isPlaying}
            className={`kit-key kit-key-lamp w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isPlaying ? 'kit-key-active' : 'text-[var(--text-primary)]'
            }`}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button type="button" onClick={onNextTrack} aria-label="Forward to next track" className="kit-key p-2 rounded text-[var(--text-primary)]">
            <FastForward className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onExpandFull} aria-label="Expand to HD Full" className="kit-key p-2 rounded text-[var(--text-secondary)] hover:text-[var(--accent)]">
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
        <TouchStrip currentTime={currentTime} duration={track.duration} onSeek={onSeek} sections={track.sections} energy={bassEnergy} />
      </div>
    );
  }

  return (
    <footer
      aria-label="Tactile Audio Hardware Control Deck"
      data-testid="hardware-deck"
      onDragOver={handleDragOver}
      onDragLeave={() => setDragOverDeck(false)}
      onDrop={handleDrop}
      className={`kit-deck px-3 py-2 z-20 shrink-0 transition-colors ${dragOverDeck ? 'kit-drop-active' : ''}`}
    >
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5">
        {/* Left: Track Info + Jog Wheel + Dedicated Rewind / Play / Forward Transport */}
        <div className="flex items-center gap-2.5 min-w-0">
          {!isMicro && (
            <JogWheel currentTime={currentTime} duration={track.duration} onSeek={onSeek} size={70} />
          )}

          <div className="flex flex-col gap-1.5 min-w-0">
            <kit-well className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Toggle shuffle"
                aria-pressed={shuffle}
                className={`kit-key kit-key-lamp w-9 h-9 rounded-lg flex items-center justify-center ${
                  shuffle ? 'kit-key-active' : 'text-[var(--text-secondary)]'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onPrevTrack}
                aria-label="Rewind to previous track"
                className="kit-key w-10 h-10 rounded-lg text-[var(--text-primary)] flex items-center justify-center"
              >
                <Rewind className="w-4 h-4" />
              </button>

              <button
                type="button"
                data-testid="transport-play-button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause playback' : 'Start playback'}
                aria-pressed={isPlaying}
                className={`kit-key kit-key-lamp w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  isPlaying ? 'kit-key-active' : 'text-[var(--text-primary)]'
                }`}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={onNextTrack}
                aria-label="Forward to next track"
                className="kit-key w-10 h-10 rounded-lg text-[var(--text-primary)] flex items-center justify-center"
              >
                <FastForward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleRepeat}
                aria-label="Toggle repeat"
                aria-pressed={repeat}
                className={`kit-key kit-key-lamp w-9 h-9 rounded-lg flex items-center justify-center ${
                  repeat ? 'kit-key-active' : 'text-[var(--text-secondary)]'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>
            </kit-well>

            <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] truncate max-w-[230px]">
              <kit-led color={isPlaying ? 'green' : 'amber'} on={true} />
              <span className="font-semibold text-[var(--text-primary)] truncate">
                {dragOverDeck ? 'Drop track or music folder' : track.title}
              </span>
              {!dragOverDeck && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{track.artist}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Center: Capacitive Touch Strip spanning track length */}
        <div className="flex-1 min-w-[200px] max-w-[520px]">
          <TouchStrip
            currentTime={currentTime}
            duration={track.duration}
            onSeek={onSeek}
            sections={track.sections}
            energy={bassEnergy}
          />
        </div>

        {/* Parameter Bank (Bass / Mid / High OLED screens + tactile buttons) */}
        {!isMicro && resolutionMode !== 'mobile' && (
          <div className="hidden lg:block">
            <ParameterBank
              bassGain={dsp.bassGain}
              midGain={dsp.midGain}
              highGain={dsp.highGain}
              onChange={(band, val) => onUpdateDsp({ [band]: val })}
            />
          </div>
        )}

        {/* Right: Shuttle L/R Balance + Continuous Dial Volume + Volume Meter (zero mobile clipping!) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto shrink-0">
          {!isMicro && (
            <ShuttleBalance
              value={dsp.pan}
              onChange={(pan) => onUpdateDsp({ pan })}
            />
          )}

          <ContinuousDial value={volume} onChange={onVolumeChange} size={52} />

          {!isMicro && resolutionMode !== 'mobile' && (
            <div className="hidden sm:block">
              <VolumeMeter
                levelL={vuLeft}
                levelR={vuRight}
                peakL={peakLeft}
                peakR={peakRight}
                volume={volume}
              />
            </div>
          )}

          <button
            type="button"
            onClick={isMicro ? onExpandFull : onOpenDsp}
            aria-label={isMicro ? 'Expand full studio' : 'Open DSP effects and EQ'}
            className="kit-key px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {isMicro ? <Maximize2 className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent)]" />}
            {isMicro ? 'Full' : 'EQ / FX'}
          </button>
        </div>
      </div>
    </footer>
  );
};
