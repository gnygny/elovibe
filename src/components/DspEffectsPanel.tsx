import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CompositeCurve,
  FilterCurve,
  FilterPoint,
  FrequencyResponseGraph,
  PointerTracker,
  type GraphFilter,
} from 'dsssp';
import { RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { DEFAULT_DSP_STATE, EQ_FREQUENCIES } from '../core/audioEngine';
import type { DspEffectsState, WaveformType } from '../core/types';
import { ContinuousDial } from './HardwareControls';

interface DspEffectsPanelProps {
  dsp: DspEffectsState;
  spatialCanvasEnabled: boolean;
  onChange: (next: DspEffectsState) => void;
  onToggleSpatialCanvas: () => void;
}

const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  '70s Hi-Fi Warmth': [4, 3, 2, 0, -1, 0, 1, 2, 2, 1],
  'Sub Bass Punch': [7, 5, 3, 1, 0, -1, 0, 1, 2, 2],
  'Vocal Clarity': [-2, -1, 0, 2, 4, 4, 3, 1, 0, -1],
  'Late Night Soft': [-3, -1, 1, 2, 1, 0, -1, -2, -3, -4],
  'Studio Air': [1, 1, 0, 0, 0, 1, 2, 3, 4, 5],
};

const BAND_COLORS = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#14b8a6',
  '#06b6d4',
  '#38bdf8',
  '#818cf8',
  '#f43f5e', // Lowpass cutoff filter
];

const GRAPH_SCALE = {
  sampleRate: 48000,
  minFreq: 20,
  maxFreq: 22000,
  minGain: -15,
  maxGain: 15,
  dbSteps: 3,
  dbLabels: true,
  majorTicks: [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
  octaveLabels: [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
};

const GRAPH_THEME = {
  background: {
    grid: {
      dotted: false,
      lineColor: 'rgba(148, 163, 184, 0.16)',
      lineWidth: { minor: 0.7, major: 1, center: 1.4, border: 1 },
    },
    gradient: {
      start: '#060910',
      stop: '#0b1220',
      direction: 'VERTICAL' as const,
    },
    label: {
      fontSize: 10,
      fontFamily: 'JetBrains Mono, ui-monospace, monospace',
      color: 'rgba(203, 213, 225, 0.72)',
    },
    tracker: {
      lineWidth: 1,
      lineColor: 'rgba(56, 189, 248, 0.45)',
      labelColor: '#f8fafc',
      backgroundColor: '#0f172a',
    },
  },
  curve: {
    width: 2.5,
    color: '#38bdf8',
    opacity: 0.95,
  },
  filters: {
    fill: true,
    gradientOpacity: 0.22,
    defaultColor: '#38bdf8',
    point: {
      radius: 9,
      lineWidth: 1.8,
      label: {
        fontSize: 9,
        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        color: '#ffffff',
      },
    },
    zeroPoint: {
      color: '#64748b',
      background: '#1e293b',
    },
    colors: BAND_COLORS.map((c) => ({
      point: c,
      drag: '#ffffff',
      active: '#ffffff',
      background: c,
      dragBackground: c,
      activeBackground: c,
      gradient: c,
      curve: c,
    })),
  },
};

export const DspEffectsPanel: React.FC<DspEffectsPanelProps> = ({
  dsp,
  spatialCanvasEnabled,
  onChange,
  onToggleSpatialCanvas,
}) => {
  const spatialPadRef = useRef<HTMLDivElement>(null);
  const eqStageRef = useRef<HTMLDivElement>(null);
  const [graphWidth, setGraphWidth] = useState(760);
  const [activeBandIdx, setActiveBandIdx] = useState<number | null>(null);
  const [bandQs, setBandQs] = useState<number[]>(() => Array(10).fill(1.3));

  useEffect(() => {
    const el = eqStageRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.max(280, Math.floor(el.clientWidth));
      setGraphWidth(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const setField = <K extends keyof DspEffectsState>(key: K, value: DspEffectsState[K]) => {
    onChange({ ...dsp, [key]: value });
  };

  const setEqBand = (index: number, val: number) => {
    const clamped = Math.max(-12, Math.min(12, Math.round(val * 2) / 2));
    const next = [...dsp.eqBands];
    next[index] = clamped;
    onChange({ ...dsp, eqBands: next });
  };

  // Build dsssp GraphFilter array: 10 parametric EQ bands + master Lowpass cutoff
  const dssspFilters: GraphFilter[] = useMemo(() => {
    const eqFilters: GraphFilter[] = EQ_FREQUENCIES.map((freq, idx) => ({
      type: idx === 0 ? 'LOWSHELF2' : idx === EQ_FREQUENCIES.length - 1 ? 'HIGHSHELF2' : 'PEAK',
      freq,
      gain: dsp.eqBands[idx] ?? 0,
      q: bandQs[idx] ?? 1.3,
    }));

    const lowpassFilter: GraphFilter = {
      type: dsp.filterFrequency >= 19500 ? 'BYPASS' : 'LOWPASS2',
      freq: Math.max(180, Math.min(20000, dsp.filterFrequency)),
      gain: 0,
      q: 0.78,
    };

    return [...eqFilters, lowpassFilter];
  }, [dsp.eqBands, dsp.filterFrequency, bandQs]);

  const handleSpatialPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = spatialPadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const nz = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    onChange({
      ...dsp,
      dolbyAtmos: true,
      spatialAutoOrbit: false,
      spatialX: Math.round(nx * 100) / 100,
      spatialZ: Math.round(nz * 100) / 100,
    });
  };

  const graphHeight = graphWidth < 520 ? 210 : 252;

  return (
    <div className="flex flex-col gap-4">
      <div className="kit-frame p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[var(--accent)]" />
            DSSSP Parametric Frequency Response & WebAudio DSP Rack
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Drag any EQ node vertically to sculpt gain, drag the red LP node horizontally to sweep filter cutoff, or scroll wheel on a node to refine Q.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setBandQs(Array(10).fill(1.3));
            onChange({ ...DEFAULT_DSP_STATE, eqBands: [...DEFAULT_DSP_STATE.eqBands] });
          }}
          className="kit-key px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset All DSP
        </button>
      </div>

      {/* DSSSP Interactive SVG Parametric EQ & Composite Response Curve */}
      <div className="kit-frame p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Interactive Parametric EQ (dsssp)
            </h3>
            <span className="kit-oled px-2 py-0.5 text-[10px] font-mono-tabular text-[var(--accent)]">
              {activeBandIdx === 10
                ? `LPF ${Math.round(dsp.filterFrequency)} Hz`
                : activeBandIdx !== null
                ? `${EQ_FREQUENCIES[activeBandIdx]}Hz · ${dsp.eqBands[activeBandIdx] > 0 ? '+' : ''}${dsp.eqBands[activeBandIdx]} dB · Q ${(bandQs[activeBandIdx] ?? 1.3).toFixed(1)}`
                : 'Drag nodes or choose preset'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(EQ_PRESETS).map(([name, bands]) => (
              <button
                key={name}
                type="button"
                onClick={() => onChange({ ...dsp, eqBands: [...bands] })}
                className="kit-key px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {/* Responsive dsssp SVG Graph Container */}
        <div
          ref={eqStageRef}
          data-testid="dsssp-eq-graph"
          className="kit-oled w-full overflow-hidden rounded-lg p-1"
          style={{ touchAction: 'none' }}
        >
          <FrequencyResponseGraph
            width={graphWidth - 8}
            height={graphHeight}
            scale={GRAPH_SCALE}
            theme={GRAPH_THEME}
            ariaLabel="10-band interactive parametric equalizer with lowpass cutoff"
            style={{ display: 'block', touchAction: 'none', userSelect: 'none' }}
          >
            <PointerTracker gainPrecision={1} />
            {dssspFilters.map((f, idx) =>
              activeBandIdx === idx || Math.abs(f.gain) >= 0.5 || f.type === 'LOWPASS2' ? (
                <FilterCurve
                  key={`curve-${idx}`}
                  filter={f}
                  index={idx}
                  active={activeBandIdx === idx}
                  showPin={idx === 10}
                  animate={false}
                  resolutionFactor={6}
                />
              ) : null
            )}
            <CompositeCurve
              filters={dssspFilters}
              color="#38bdf8"
              lineWidth={2.5}
              animate={false}
              resolutionFactor={4}
            />
            {dssspFilters.map((f, idx) => {
              const isLowpass = idx === 10;
              return (
                <FilterPoint
                  key={`pt-${idx}`}
                  filter={f}
                  index={idx}
                  dragX={isLowpass}
                  dragY={!isLowpass}
                  wheelQ={!isLowpass}
                  active={activeBandIdx === idx}
                  radius={graphWidth < 520 ? 11 : 9}
                  label={isLowpass ? 'LP' : String(idx + 1)}
                  onEnter={() => setActiveBandIdx(idx)}
                  onLeave={() => setActiveBandIdx((cur) => (cur === idx ? null : cur))}
                  onChange={(ev) => {
                    if (isLowpass) {
                      setField('filterFrequency', Math.max(180, Math.min(20000, Math.round(ev.freq))));
                    } else {
                      setEqBand(idx, ev.gain);
                      if (Number.isFinite(ev.q)) {
                        setBandQs((prev) => {
                          const next = [...prev];
                          next[idx] = Math.max(0.4, Math.min(6, ev.q));
                          return next;
                        });
                      }
                    }
                  }}
                />
              );
            })}
          </FrequencyResponseGraph>
        </div>

        {/* Tactile Precision 10-Band Strip (mobile & keyboard accessible mirror) */}
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {EQ_FREQUENCIES.map((freq, idx) => {
            const gain = dsp.eqBands[idx] ?? 0;
            const label = freq >= 1000 ? `${freq / 1000}k` : `${freq}`;
            return (
              <div
                key={freq}
                className="flex flex-col items-center gap-1 rounded-lg bg-[var(--bg-deck)] border border-[var(--border-subtle)] py-2 px-1"
              >
                <span className="text-[10px] font-mono-tabular" style={{ color: BAND_COLORS[idx] }}>
                  {gain > 0 ? `+${gain}` : gain}
                </span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={gain}
                  aria-label={`EQ band ${label} Hz`}
                  onChange={(e) => setEqBand(idx, Number(e.target.value))}
                  className="hw-slider w-16 -rotate-90 my-5"
                />
                <span className="text-[10px] font-mono-tabular text-[var(--text-muted)]">{label}Hz</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Effects Rack + Rotary Macro Encoders + Spatial Sound Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 kit-frame p-4 flex flex-col gap-4">
          {/* Waveform Selector + Reverse + Normalization */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)] mr-1">Waveform:</span>
              {(['sine', 'triangle', 'sawtooth', 'square'] as WaveformType[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setField('waveform', w)}
                  className={`kit-key px-2.5 py-1 text-xs capitalize ${
                    dsp.waveform === w
                      ? 'kit-key-active font-semibold'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setField('reverse', !dsp.reverse)}
                className={`kit-key px-3 py-1 text-xs font-medium ${
                  dsp.reverse ? 'kit-key-active' : 'text-[var(--text-secondary)]'
                }`}
              >
                Reverse: {dsp.reverse ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setField('volumeNormalization', !dsp.volumeNormalization)}
                className={`kit-key px-3 py-1 text-xs font-medium ${
                  dsp.volumeNormalization ? 'kit-key-active' : 'text-[var(--text-secondary)]'
                }`}
              >
                Volume Norm: {dsp.volumeNormalization ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* ScriptWizards Instrument Kit Rotary Encoders for Hero DSP Macros */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3 border-b border-[var(--border-subtle)]">
            <div className="kit-oled py-2.5 px-2 flex items-center justify-center">
              <ContinuousDial
                label="Echo Mix"
                value={dsp.echoMix / 100}
                onChange={(v) => setField('echoMix', Math.round(v * 100))}
              />
            </div>
            <div className="kit-oled py-2.5 px-2 flex items-center justify-center">
              <ContinuousDial
                label="Reverb"
                value={dsp.reverbMix / 100}
                onChange={(v) => setField('reverbMix', Math.round(v * 100))}
              />
            </div>
            <div className="kit-oled py-2.5 px-2 flex items-center justify-center">
              <ContinuousDial
                label="Chorus"
                value={dsp.chorusMix / 100}
                onChange={(v) => setField('chorusMix', Math.round(v * 100))}
              />
            </div>
            <div className="kit-oled py-2.5 px-2 flex items-center justify-center">
              <ContinuousDial
                label="Pitch"
                value={(dsp.pitch - 0.5) / 1.0}
                onChange={(v) => setField('pitch', Math.round((0.5 + v) * 50) / 50)}
              />
            </div>
          </div>

          {/* Precision Fader Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              { key: 'filterFrequency' as const, label: 'Frequency Filter', min: 180, max: 20000, step: 40, unit: 'Hz', val: dsp.filterFrequency },
              { key: 'decay' as const, label: 'Envelope Decay', min: 0.08, max: 1.0, step: 0.02, unit: 's', val: dsp.decay },
              { key: 'pan' as const, label: 'Stereo Pan', min: -1, max: 1, step: 0.05, unit: '', val: dsp.pan },
              { key: 'randomMod' as const, label: 'Random Modulation', min: 0, max: 100, step: 1, unit: '%', val: dsp.randomMod },
              { key: 'dissonance' as const, label: 'Dissonance / Detune', min: 0, max: 100, step: 1, unit: '%', val: dsp.dissonance },
              { key: 'echoTime' as const, label: 'Echo Delay Time', min: 0.08, max: 0.85, step: 0.01, unit: 's', val: dsp.echoTime },
              { key: 'compressorThreshold' as const, label: 'Compressor Threshold', min: -48, max: 0, step: 1, unit: 'dB', val: dsp.compressorThreshold },
              { key: 'compressorRatio' as const, label: 'Compressor Ratio', min: 1, max: 20, step: 0.5, unit: ':1', val: dsp.compressorRatio },
            ].map((ctrl) => (
              <label key={ctrl.key} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">{ctrl.label}</span>
                  <span className="font-mono-tabular text-[var(--text-primary)]">
                    {typeof ctrl.val === 'number' && !Number.isInteger(ctrl.step) ? ctrl.val.toFixed(2) : ctrl.val}
                    {ctrl.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={ctrl.min}
                  max={ctrl.max}
                  step={ctrl.step}
                  value={ctrl.val}
                  onChange={(e) => setField(ctrl.key, Number(e.target.value))}
                  className="hw-slider"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Dolby Atmos HRTF & Spatial Sound Canvas */}
        <div className="lg:col-span-4 kit-frame p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              Dolby Atmos Spatial
            </h3>
            <button
              type="button"
              onClick={() => setField('dolbyAtmos', !dsp.dolbyAtmos)}
              className={`kit-key px-2.5 py-1 text-xs font-medium ${
                dsp.dolbyAtmos ? 'kit-key-active' : 'text-[var(--text-secondary)]'
              }`}
            >
              {dsp.dolbyAtmos ? 'Atmos Active' : 'Enable Atmos'}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Touch Spatial Stage</span>
            <button type="button" onClick={onToggleSpatialCanvas} className="text-[var(--accent)] hover:underline">
              {spatialCanvasEnabled ? 'Hide Pad' : 'Show Pad'}
            </button>
          </div>

          {spatialCanvasEnabled && (
            <div
              ref={spatialPadRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                handleSpatialPointer(e);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1 || e.pointerType === 'touch') handleSpatialPointer(e);
              }}
              style={{ touchAction: 'none' }}
              aria-label="Interactive 3D spatial sound stage"
              className="kit-oled relative aspect-square w-full max-w-[236px] mx-auto rounded-full cursor-crosshair overflow-hidden"
            >
              <div className="absolute inset-6 rounded-full border border-white/10 pointer-events-none" />
              <div className="absolute inset-14 rounded-full border border-white/10 pointer-events-none" />
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/10 pointer-events-none" />
              <div className="absolute top-1/2 left-0 right-0 h-px bg-white/10 pointer-events-none" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[var(--bg-elevated)] border border-white/30 pointer-events-none" />
              <div
                style={{
                  left: `${((dsp.spatialX + 1) / 2) * 100}%`,
                  top: `${((dsp.spatialZ + 1) / 2) * 100}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[var(--accent)] shadow-[0_0_16px_var(--accent)] border-2 border-white pointer-events-none"
              />
            </div>
          )}

          <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
            <div className="flex justify-between">
              <span>Elevation (Y)</span>
              <span className="font-mono-tabular">{dsp.spatialY.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={dsp.spatialY}
              onChange={(e) => setField('spatialY', Number(e.target.value))}
              className="hw-slider"
            />
          </label>

          <button
            type="button"
            onClick={() => onChange({ ...dsp, dolbyAtmos: true, spatialAutoOrbit: !dsp.spatialAutoOrbit })}
            className={`kit-key px-3 py-2 text-xs font-medium ${
              dsp.spatialAutoOrbit ? 'kit-key-active' : 'text-[var(--text-secondary)]'
            }`}
          >
            {dsp.spatialAutoOrbit ? 'Stop 360° Atmos Auto-Orbit' : 'Start 360° Atmos Auto-Orbit'}
          </button>
        </div>
      </div>
    </div>
  );
};
