import React, { useId, useRef, useState } from 'react';
import '../core/scriptWizardsKit';
import type { SongSection } from '../core/types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

/* ============================================================================
   1. JOG WHEEL (scriptwizards.org/kit Instrument Kit style) — Scrub inside track
   ============================================================================ */
interface JogWheelProps {
  currentTime: number;
  duration: number;
  onSeek: (seconds: number) => void;
  size?: number;
}

export const JogWheel: React.FC<JogWheelProps> = ({
  currentTime,
  duration,
  onSeek,
  size = 82,
}) => {
  const wheelRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const lastAngleRef = useRef<number | null>(null);
  const [visualAngle, setVisualAngle] = useState(0);

  const angleFromEvent = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.atan2(clientY - (rect.top + rect.height / 2), clientX - (rect.left + rect.width / 2));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    lastAngleRef.current = angleFromEvent(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || lastAngleRef.current === null) return;
    const nextAngle = angleFromEvent(e.clientX, e.clientY);
    let delta = nextAngle - lastAngleRef.current;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    lastAngleRef.current = nextAngle;
    setVisualAngle((prev) => prev + (delta * 180) / Math.PI);
    const deltaSeconds = (delta / (Math.PI * 2)) * 28;
    onSeek(clamp(currentTime + deltaSeconds, 0, duration));
  };

  const handlePointerUp = () => {
    setDragging(false);
    lastAngleRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 5 : -5;
    setVisualAngle((prev) => prev + (step > 0 ? 22 : -22));
    onSeek(clamp(currentTime + step, 0, duration));
  };

  const rotation = dragging ? visualAngle : (currentTime / Math.max(1, duration)) * 720;

  return (
    <div className="flex flex-col items-center gap-1 select-none shrink-0">
      <div
        ref={wheelRef}
        role="slider"
        tabIndex={0}
        aria-label="Jog wheel track scrubber"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(clamp(currentTime + 5, 0, duration));
          if (e.key === 'ArrowLeft') onSeek(clamp(currentTime - 5, 0, duration));
        }}
        style={{ width: size, height: size, touchAction: 'none' }}
        className="kit-frame relative rounded-full cursor-grab active:cursor-grabbing flex items-center justify-center"
      >
        <svg viewBox="0 0 100 100" className="w-full h-full pointer-events-none">
          <defs>
            <radialGradient id="jogPlatterGrad" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
              <stop offset="55%" stopColor="rgba(255,255,255,0.02)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.45)" />
            </radialGradient>
          </defs>
          {Array.from({ length: 32 }).map((_, i) => {
            const rad = (i * 11.25 * Math.PI) / 180;
            const x1 = 50 + Math.cos(rad) * 43;
            const y1 = 50 + Math.sin(rad) * 43;
            const x2 = 50 + Math.cos(rad) * 48;
            const y2 = 50 + Math.sin(rad) * 48;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="var(--text-muted)"
                strokeWidth={i % 8 === 0 ? 2 : 1}
                opacity={i % 8 === 0 ? 0.95 : 0.45}
              />
            );
          })}
          <g transform={`rotate(${rotation} 50 50)`}>
            <circle cx="50" cy="50" r="37" fill="var(--bg-deck)" stroke="var(--border-strong)" strokeWidth="2" />
            <circle cx="50" cy="50" r="36" fill="url(#jogPlatterGrad)" />
            <circle cx="50" cy="50" r="24" fill="none" stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 4" opacity="0.55" />
            <circle cx="50" cy="23" r="7.5" fill="var(--oled-bg)" stroke="var(--accent)" strokeWidth="2" />
            <circle cx="50" cy="50" r="4" fill="var(--accent)" />
          </g>
        </svg>
      </div>
    </div>
  );
};

/* ============================================================================
   2. TOUCH STRIP — Capacitive touch-reactive strip spanning track length
   ============================================================================ */
interface TouchStripProps {
  currentTime: number;
  duration: number;
  onSeek: (seconds: number) => void;
  sections?: SongSection[];
  energy?: number;
}

export const TouchStrip: React.FC<TouchStripProps> = ({
  currentTime,
  duration,
  onSeek,
  sections = [],
  energy = 0.25,
}) => {
  const stripRef = useRef<HTMLDivElement>(null);
  const [touching, setTouching] = useState(false);
  const [hoverPct, setHoverPct] = useState<number | null>(null);

  const pct = duration > 0 ? clamp((currentTime / duration) * 100, 0, 100) : 0;

  const seekFromPointer = (clientX: number) => {
    const el = stripRef.current;
    if (!el || duration <= 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    onSeek(ratio * duration);
  };

  return (
    <div className="w-full flex flex-col gap-1.5 select-none">
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[var(--text-secondary)]">
        <span>{formatDuration(currentTime)}</span>
        <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[60%]">
          {hoverPct !== null
            ? `Jump to ${formatDuration((hoverPct / 100) * duration)}`
            : sections.find((s) => currentTime >= s.start && currentTime <= s.end)?.name ?? 'Capacitive Touch Strip'}
        </span>
        <span>-{formatDuration(Math.max(0, duration - currentTime))}</span>
      </div>

      <div
        ref={stripRef}
        role="slider"
        tabIndex={0}
        aria-label="Touch strip track position"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setTouching(true);
          seekFromPointer(e.clientX);
        }}
        onPointerMove={(e) => {
          const el = stripRef.current;
          if (el) {
            const rect = el.getBoundingClientRect();
            setHoverPct(clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100));
          }
          if (touching) seekFromPointer(e.clientX);
        }}
        onPointerUp={() => setTouching(false)}
        onPointerCancel={() => setTouching(false)}
        onPointerLeave={() => {
          setTouching(false);
          setHoverPct(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(clamp(currentTime + 5, 0, duration));
          if (e.key === 'ArrowLeft') onSeek(clamp(currentTime - 5, 0, duration));
        }}
        className="kit-oled relative h-10 rounded-lg px-2 flex items-center cursor-ew-resize overflow-hidden"
      >
        <div className="w-full h-5 flex items-center gap-[2px]">
          {Array.from({ length: 48 }).map((_, i) => {
            const barPct = ((i + 0.5) / 48) * 100;
            const active = barPct <= pct;
            const waveHeight = 28 + Math.sin(i * 0.52) * 26 + Math.cos(i * 1.15) * 20;
            const reactiveBoost = active ? energy * 24 : 0;
            const h = clamp(waveHeight + reactiveBoost, 18, 96);
            return (
              <div
                key={i}
                className="flex-1 rounded-full transition-opacity duration-75"
                style={{
                  height: `${h}%`,
                  backgroundColor: active ? 'var(--accent)' : 'var(--border-strong)',
                  opacity: active ? 0.95 : 0.35,
                }}
              />
            );
          })}
        </div>

        {sections.map((sec) => {
          const left = duration > 0 ? (sec.start / duration) * 100 : 0;
          if (left <= 1 || left >= 99) return null;
          return (
            <div
              key={sec.name}
              title={sec.name}
              style={{ left: `${left}%` }}
              className="absolute top-0 bottom-0 w-px bg-white/25 pointer-events-none"
            />
          );
        })}

        {/* Active touch ribbon cursor */}
        <div
          style={{ left: `${pct}%` }}
          className={`absolute top-1 bottom-1 w-1.5 -translate-x-1/2 rounded-full bg-white pointer-events-none ${
            touching ? 'shadow-[0_0_14px_var(--accent)] scale-y-105' : 'shadow-[0_0_8px_var(--accent)]'
          }`}
        />
      </div>
    </div>
  );
};

/* ============================================================================
   3. SHUTTLE COMPONENT — Stereo Left / Right Balance control
   ============================================================================ */
interface ShuttleBalanceProps {
  value: number; // -1..1
  onChange: (pan: number) => void;
}

export const ShuttleBalance: React.FC<ShuttleBalanceProps> = ({ value, onChange }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const norm = clamp((clientX - rect.left) / rect.width, 0, 1);
    let pan = norm * 2 - 1;
    if (Math.abs(pan) < 0.06) pan = 0; // Tactile center detent
    onChange(Math.round(pan * 100) / 100);
  };

  const pct = ((value + 1) / 2) * 100;
  const label = value === 0 ? 'C' : value < 0 ? `L ${Math.round(Math.abs(value) * 100)}` : `R ${Math.round(value * 100)}`;

  return (
    <div className="flex flex-col gap-1.5 min-w-[116px] select-none">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[var(--text-muted)] whitespace-nowrap">Shuttle L/R</span>
        <button
          type="button"
          onClick={() => onChange(0)}
          title="Center balance"
          className="font-mono-tabular text-[11px] text-[var(--accent)] hover:underline whitespace-nowrap"
        >
          {label}
        </button>
      </div>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Shuttle left right stereo balance"
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging) updateFromClientX(e.clientX);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onDoubleClick={() => onChange(0)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onChange(clamp(Math.round((value + 0.1) * 100) / 100, -1, 1));
          if (e.key === 'ArrowLeft') onChange(clamp(Math.round((value - 0.1) * 100) / 100, -1, 1));
        }}
        className="kit-oled relative h-8 rounded-md flex items-center px-2 cursor-ew-resize"
      >
        <span className="text-[9px] font-mono-tabular text-[var(--text-muted)] mr-auto">L</span>
        <div className="absolute left-1/2 top-1 bottom-1 w-px bg-[var(--border-strong)]" />
        <span className="text-[9px] font-mono-tabular text-[var(--text-muted)] ml-auto">R</span>

        <div
          style={{ left: `${clamp(pct, 12, 88)}%` }}
          className="kit-key absolute top-1 bottom-1 w-5 -translate-x-1/2 rounded border-[var(--accent)] flex items-center justify-center pointer-events-none"
        >
          <div className="w-0.5 h-3.5 bg-[var(--accent)] rounded-full" />
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. CONTINUOUS DIAL — Machined rotary encoder (volume & DSP macros)
   ============================================================================ */
interface ContinuousDialProps {
  value: number; // 0..1
  onChange: (val: number) => void;
  label?: string;
  size?: number;
  unitLabel?: string;
  defaultValue?: number;
  bipolar?: boolean;
  ariaMin?: number;
  ariaMax?: number;
  ariaNow?: number;
}

export const ContinuousDial: React.FC<ContinuousDialProps> = ({
  value,
  onChange,
  label = 'Volume',
  size = 60,
  unitLabel,
  defaultValue = 0.75,
  bipolar = false,
  ariaMin = 0,
  ariaMax = 100,
  ariaNow,
}) => {
  const gradId = useId();
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);
  const startValRef = useRef(value);

  const clampedVal = clamp(value, 0, 1);
  const angle = -135 + clampedVal * 270;
  const arcTotal = 198;
  const halfArc = arcTotal / 2;

  return (
    <div className="flex flex-col items-center gap-1 select-none shrink-0">
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Continuous dial ${label}`}
        aria-valuemin={ariaMin}
        aria-valuemax={ariaMax}
        aria-valuenow={ariaNow ?? Math.round(clampedVal * 100)}
        title={`${label} — drag up/down, scroll wheel, or double-click to reset`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          startYRef.current = e.clientY;
          startValRef.current = clampedVal;
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          const dy = startYRef.current - e.clientY;
          onChange(clamp(Math.round((startValRef.current + dy / 140) * 100) / 100, 0, 1));
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onWheel={(e) => {
          e.preventDefault();
          onChange(clamp(Math.round((clampedVal + (e.deltaY < 0 ? 0.04 : -0.04)) * 100) / 100, 0, 1));
        }}
        onDoubleClick={() => onChange(defaultValue)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') onChange(clamp(clampedVal + 0.05, 0, 1));
          if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') onChange(clamp(clampedVal - 0.05, 0, 1));
        }}
        style={{ width: size, height: size, touchAction: 'none' }}
        className="relative cursor-ns-resize flex items-center justify-center"
      >
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <radialGradient id={gradId} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.48)" />
            </radialGradient>
          </defs>
          <path
            d="M 20 80 A 42 42 0 1 1 80 80"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {bipolar ? (
            <>
              {/* Center detent tick at 12 o'clock */}
              <line x1="50" y1="4" x2="50" y2="11" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" />
              {Math.abs(clampedVal - 0.5) > 0.01 && (
                <path
                  d="M 20 80 A 42 42 0 1 1 80 80"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={`${Math.abs(clampedVal - 0.5) * arcTotal} 240`}
                  strokeDashoffset={clampedVal >= 0.5 ? -halfArc : -(clampedVal * arcTotal)}
                />
              )}
            </>
          ) : (
            <path
              d="M 20 80 A 42 42 0 1 1 80 80"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${clampedVal * arcTotal} 240`}
            />
          )}
          <g transform={`rotate(${angle} 50 50)`}>
            <circle cx="50" cy="50" r="30" fill="var(--bg-elevated)" stroke="var(--border-strong)" strokeWidth="2" />
            <circle cx="50" cy="50" r="29" fill={`url(#${gradId})`} />
            <line x1="50" y1="24" x2="50" y2="36" stroke="var(--accent)" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        </svg>
      </div>
      <div className="text-[11px] font-mono-tabular text-[var(--text-secondary)] whitespace-nowrap">
        {label} <span className="text-[var(--text-primary)]">{unitLabel ?? `${Math.round(clampedVal * 100)}%`}</span>
      </div>
    </div>
  );
};

/* ============================================================================
   5. VOLUME METER COMPONENT — Segmented LED level & peak readout
   ============================================================================ */
interface VolumeMeterProps {
  levelL: number; // 0..1
  levelR: number; // 0..1
  peakL: number;
  peakR: number;
  volume: number;
}

export const VolumeMeter: React.FC<VolumeMeterProps> = ({ levelL, levelR, peakL, peakR, volume }) => {
  const scaledL = clamp(levelL * (0.35 + volume * 0.85), 0, 1);
  const scaledR = clamp(levelR * (0.35 + volume * 0.85), 0, 1);

  return (
    <kit-vfd
      className="flex flex-col gap-1.5 min-w-[122px] px-2.5 py-2"
      aria-label="Stereo volume meter"
    >
      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[var(--text-muted)]">
        <span className="flex items-center gap-1.5">
          <kit-led color={scaledL > 0.82 || scaledR > 0.82 ? 'red' : 'green'} on={scaledL > 0.04 || scaledR > 0.04} />
          Meter
        </span>
        <span className="text-[var(--oled-fg)]">
          {volume <= 0.01 ? '-∞ dB' : `${(20 * Math.log10(Math.max(0.01, volume))).toFixed(1)} dB`}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-[9px] font-mono-tabular text-[var(--text-muted)] w-2.5">L</span>
        <kit-meter-bar level={scaledL.toFixed(3)} peak={peakL.toFixed(3)} segments="14" />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-[9px] font-mono-tabular text-[var(--text-muted)] w-2.5">R</span>
        <kit-meter-bar level={scaledR.toFixed(3)} peak={peakR.toFixed(3)} segments="14" />
      </div>
    </kit-vfd>
  );
};

/* ============================================================================
   6. PARAMETER BANK — Bass / Mid / High rotary tone dials (matching Volume dial)
   ============================================================================ */
interface ParameterBankProps {
  bassGain: number;
  midGain: number;
  highGain: number;
  onChange: (band: 'bassGain' | 'midGain' | 'highGain', value: number) => void;
}

export const ParameterBank: React.FC<ParameterBankProps> = ({
  bassGain,
  midGain,
  highGain,
  onChange,
}) => {
  const bands: Array<{ key: 'bassGain' | 'midGain' | 'highGain'; label: string; value: number }> = [
    { key: 'bassGain', label: 'Bass', value: bassGain },
    { key: 'midGain', label: 'Mid', value: midGain },
    { key: 'highGain', label: 'High', value: highGain },
  ];

  return (
    <kit-chassis
      data-testid="eq-rotary-bank"
      className="flex items-center gap-3 px-3 py-1.5 shrink-0"
      aria-label="Tone rotary controls for Bass, Mid, and High"
    >
      {bands.map((b) => {
        const normalized = clamp((b.value + 12) / 24, 0, 1);
        const formattedDb = `${b.value > 0 ? '+' : ''}${b.value.toFixed(1)}dB`;
        return (
          <ContinuousDial
            key={b.key}
            value={normalized}
            defaultValue={0.5}
            bipolar
            size={48}
            label={b.label}
            unitLabel={formattedDb}
            ariaMin={-12}
            ariaMax={12}
            ariaNow={Math.round(b.value * 10) / 10}
            onChange={(norm) => {
              const db = Math.round((norm * 24 - 12) * 2) / 2;
              onChange(b.key, clamp(Math.abs(db) < 0.25 ? 0 : db, -12, 12));
            }}
          />
        );
      })}
    </kit-chassis>
  );
};
