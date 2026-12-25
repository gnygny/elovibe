import React, { useEffect, useRef } from 'react';
import type { AudioMeterFrame } from '../core/audioEngine';
import type { PowerProfile } from '../core/types';
import { getPerformanceBudget, stepVuBallistics, type VuBallisticsState } from '../core/worlds3d';

interface TopAnalyzersAndVuProps {
  getFrame: () => AudioMeterFrame;
  vuStyle: 'analog-70s' | 'led-bar';
  vuColor: string;
  onToggleVuStyle: () => void;
  onChangeVuColor: (color: string) => void;
  quietMode: boolean;
  powerProfile?: PowerProfile;
  themeId?: string;
  compact?: boolean;
}

const VU_COLOR_PRESETS = [
  { name: 'Vintage Amber', hex: '#f59e0b' },
  { name: 'Marantz Blue', hex: '#38bdf8' },
  { name: 'McIntosh Emerald', hex: '#10b981' },
  { name: 'Ruby Tube', hex: '#f43f5e' },
  { name: 'Warm Ivory', hex: '#fef08a' },
];

const VU_SCALE_TICKS: Array<{ pos: number; label: string; red?: boolean; major?: boolean }> = [
  { pos: 0.0, label: '-20', major: true },
  { pos: 0.16, label: '-10', major: true },
  { pos: 0.28, label: '-7', major: true },
  { pos: 0.4, label: '-5', major: true },
  { pos: 0.54, label: '-3', major: true },
  { pos: 0.63, label: '-2' },
  { pos: 0.72, label: '-1' },
  { pos: 0.8, label: '0', major: true },
  { pos: 0.87, label: '+1', red: true },
  { pos: 0.94, label: '+2', red: true },
  { pos: 1.0, label: '+3', red: true, major: true },
];

/**
 * Pre-renders the photorealistic 1970s Hi-Fi Analog VU Meter (or Studio LED Bargraph)
 * static bezel, screws, dual-lamp tungsten illumination, and printed logarithmic scale
 * onto an offscreen canvas so the per-frame loop only draws the ballistic needle + shadow.
 */
function buildStaticVuPlate(
  width: number,
  height: number,
  vuStyle: 'analog-70s' | 'led-bar',
  vuColor: string
): HTMLCanvasElement {
  const plate = document.createElement('canvas');
  plate.width = width;
  plate.height = height;
  const ctx = plate.getContext('2d')!;
  const gap = 8;
  const halfW = (width - gap) / 2;

  const drawBezel = (ox: number, ch: string) => {
    if (vuStyle === 'analog-70s') {
      // 1. Machined dark anodized outer frame
      const bezelGrad = ctx.createLinearGradient(ox, 0, ox, height);
      bezelGrad.addColorStop(0, '#2a2e38');
      bezelGrad.addColorStop(0.5, '#151820');
      bezelGrad.addColorStop(1, '#090b10');
      ctx.fillStyle = bezelGrad;
      ctx.fillRect(ox, 0, halfW, height);

      // Recessed metallic bevel border
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, 0.5, halfW - 1, height - 1);

      const pad = 4;
      const ix = ox + pad;
      const iy = pad;
      const iw = halfW - pad * 2;
      const ih = height - pad * 2;

      // 2. Warm incandescent dual-lamp backlit meter paper card
      const paperBase = ctx.createLinearGradient(ix, iy, ix, iy + ih);
      paperBase.addColorStop(0, '#2b2012');
      paperBase.addColorStop(0.45, '#47331a');
      paperBase.addColorStop(1, '#1d140a');
      ctx.fillStyle = paperBase;
      ctx.fillRect(ix, iy, iw, ih);

      // Left & right tungsten filament lamp hotspots (tinted with custom vuColor gel!)
      const lampL = ctx.createRadialGradient(ix + iw * 0.25, iy + ih * 0.18, 2, ix + iw * 0.25, iy + ih * 0.3, iw * 0.65);
      lampL.addColorStop(0, `${vuColor}d8`);
      lampL.addColorStop(0.45, `${vuColor}58`);
      lampL.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lampL;
      ctx.fillRect(ix, iy, iw, ih);

      const lampR = ctx.createRadialGradient(ix + iw * 0.78, iy + ih * 0.18, 2, ix + iw * 0.78, iy + ih * 0.3, iw * 0.6);
      lampR.addColorStop(0, `${vuColor}b8`);
      lampR.addColorStop(0.45, `${vuColor}40`);
      lampR.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lampR;
      ctx.fillRect(ix, iy, iw, ih);

      // Inner deep shadow vignette around recessed glass frame
      const vig = ctx.createRadialGradient(ix + iw / 2, iy + ih * 0.62, iw * 0.15, ix + iw / 2, iy + ih * 0.5, iw * 0.68);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.58)');
      ctx.fillStyle = vig;
      ctx.fillRect(ix, iy, iw, ih);

      // 3. Authentic Curved Logarithmic VU Arc (-20dB .. 0dB .. +3dB)
      const cx = ix + iw / 2;
      const cy = iy + ih + ih * 0.64;
      const arcR = ih * 1.32;
      const startAng = Math.PI * 1.24;
      const zeroAng = startAng + 0.8 * (Math.PI * 0.52);
      const endAng = Math.PI * 1.76;

      // Cream/dark-ink normal zone arc
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, startAng, zeroAng);
      ctx.strokeStyle = 'rgba(255, 247, 224, 0.88)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Crimson red overload band (0dB .. +3dB)
      ctx.beginPath();
      ctx.arc(cx, cy, arcR + 0.5, zeroAng, endAng);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4.2;
      ctx.stroke();

      // Secondary % modulation arc below
      ctx.beginPath();
      ctx.arc(cx, cy, arcR - 6, startAng, zeroAng);
      ctx.strokeStyle = 'rgba(255, 243, 199, 0.36)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Printed dB ticks & crisp typography
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 8.5px monospace';
      for (const tick of VU_SCALE_TICKS) {
        const a = startAng + tick.pos * (endAng - startAng);
        const rIn = arcR - (tick.major ? 6 : 3.5);
        const rOut = arcR + (tick.major ? 3.5 : 2);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        ctx.strokeStyle = tick.red ? '#fca5a5' : 'rgba(255, 248, 225, 0.9)';
        ctx.lineWidth = tick.major ? 1.4 : 0.9;
        ctx.stroke();

        if (tick.major) {
          const lx = cx + Math.cos(a) * (arcR + 10.5);
          const ly = cy + Math.sin(a) * (arcR + 10.5);
          ctx.fillStyle = tick.red ? '#fca5a5' : '#fef3c7';
          ctx.fillText(tick.label, lx, ly);
        }
      }

      // Silkscreen VU Emblem + Channel designation
      ctx.fillStyle = 'rgba(255, 247, 224, 0.85)';
      ctx.font = 'bold 11px serif';
      ctx.fillText('VU', cx, iy + ih - 12);

      ctx.textAlign = 'left';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillStyle = 'rgba(255, 247, 224, 0.72)';
      ctx.fillText(`CH ${ch}`, ix + 6, iy + ih - 7);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(248, 113, 113, 0.78)';
      ctx.fillText('PEAK', ix + iw - 14, iy + ih - 7);

      // 4 machined corner mounting screws
      const screwPts = [
        [ox + 5, 5],
        [ox + halfW - 5, 5],
        [ox + 5, height - 5],
        [ox + halfW - 5, height - 5],
      ];
      for (const [sx, sy] of screwPts) {
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = '#475569';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx - 1.5, sy - 1.1);
        ctx.lineTo(sx + 1.5, sy + 1.1);
        ctx.strokeStyle = '#1e293b';
        ctx.stroke();
      }
    } else {
      // Studio Smoked-Glass LED Bargraph Housing
      ctx.fillStyle = '#080b11';
      ctx.fillRect(ox, 0, halfW, height);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.strokeRect(ox + 0.5, 0.5, halfW - 1, height - 1);

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`LED ${ch}`, ox + 8, 12);

      // Printed dB graticule
      ctx.textAlign = 'center';
      ctx.font = '8px monospace';
      ctx.fillStyle = '#64748b';
      const marks = [
        { p: 0.1, t: '-24' },
        { p: 0.35, t: '-12' },
        { p: 0.6, t: '-6' },
        { p: 0.8, t: '0dB' },
        { p: 0.95, t: '+3' },
      ];
      for (const m of marks) {
        ctx.fillStyle = m.t === '+3' ? '#f87171' : '#64748b';
        ctx.fillText(m.t, ox + 8 + m.p * (halfW - 16), height - 5);
      }
    }
  };

  drawBezel(0, 'L');
  drawBezel(halfW + gap, 'R');
  return plate;
}

export const TopAnalyzersAndVu: React.FC<TopAnalyzersAndVuProps> = ({
  getFrame,
  vuStyle,
  vuColor,
  onToggleVuStyle,
  onChangeVuColor,
  quietMode,
  powerProfile = 'balanced',
  themeId,
  compact = false,
}) => {
  const specCanvasRef = useRef<HTMLCanvasElement>(null);
  const spectroCanvasRef = useRef<HTMLCanvasElement>(null);
  const oscCanvasRef = useRef<HTMLCanvasElement>(null);
  const vecCanvasRef = useRef<HTMLCanvasElement>(null);
  const vuCanvasRef = useRef<HTMLCanvasElement>(null);

  const vuPlateRef = useRef<HTMLCanvasElement | null>(null);
  const accentRef = useRef('#38bdf8');
  const vuLRef = useRef<VuBallisticsState>({ position: 0, velocity: 0, peakHold: 0, peakHoldFrames: 0 });
  const vuRRef = useRef<VuBallisticsState>({ position: 0, velocity: 0, peakHold: 0, peakHoldFrames: 0 });

  // Cache theme accent CSS variable on theme changes (avoid per-frame getComputedStyle!)
  useEffect(() => {
    const val = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    if (val) accentRef.current = val;
  }, [themeId]);

  // Rebuild cached offscreen static VU plate only when style/color/layout changes
  useEffect(() => {
    const w = compact ? 340 : 420;
    const h = compact ? 58 : 66;
    vuPlateRef.current = buildStaticVuPlate(w, h, vuStyle, vuColor);
  }, [vuStyle, vuColor, compact]);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      if (document.hidden) return; // Zero CPU/GPU draw when tab hidden!

      const budget = getPerformanceBudget(powerProfile, false, quietMode);
      if (now - lastDraw < budget.analyzerIntervalMs) return;
      const dtSec = lastDraw > 0 ? Math.min(0.06, (now - lastDraw) / 1000) : 0.033;
      lastDraw = now;

      const frame = getFrame();
      const accent = accentRef.current;

      // Update physical 2nd-order galvanometer needle ballistics (L & R)
      vuLRef.current = stepVuBallistics(vuLRef.current, frame.vuLeft * 1.22, dtSec);
      vuRRef.current = stepVuBallistics(vuRRef.current, frame.vuRight * 1.22, dtSec);

      // 1. ASTRA-style Spectrum curve
      const specCanvas = specCanvasRef.current;
      if (specCanvas && !compact) {
        const ctx = specCanvas.getContext('2d');
        if (ctx) {
          const w = specCanvas.width;
          const h = specCanvas.height;
          ctx.fillStyle = '#07090e';
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          for (let y = 1; y < 4; y++) {
            ctx.beginPath();
            ctx.moveTo(0, (h * y) / 4);
            ctx.lineTo(w, (h * y) / 4);
            ctx.stroke();
          }

          const bins = frame.spectrum.length;
          const grad = ctx.createLinearGradient(0, 0, 0, h);
          grad.addColorStop(0, `${accent}88`);
          grad.addColorStop(1, 'rgba(56, 189, 248, 0.05)');

          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let i = 0; i < bins; i++) {
            const x = (i / (bins - 1)) * w;
            const val = frame.spectrum[i] / 255;
            const y = h - val * (h - 10) - 3;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();

          ctx.beginPath();
          for (let i = 0; i < bins; i++) {
            const x = (i / (bins - 1)) * w;
            const val = frame.spectrum[i] / 255;
            const y = h - val * (h - 10) - 3;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      // 2. ASTRA-style Waterfall Spectrogram
      const spectroCanvas = spectroCanvasRef.current;
      if (spectroCanvas && !compact) {
        const ctx = spectroCanvas.getContext('2d');
        if (ctx) {
          const w = spectroCanvas.width;
          const h = spectroCanvas.height;
          ctx.drawImage(spectroCanvas, -2, 0);
          const bins = Math.min(48, frame.spectrum.length);
          const bandH = h / bins;
          for (let i = 0; i < bins; i++) {
            const v = frame.spectrum[i] / 255;
            const r = Math.min(255, Math.floor(v * 340));
            const g = Math.min(255, Math.floor(Math.max(0, v - 0.35) * 260));
            const b = Math.min(255, Math.floor(42 + v * 150));
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.fillRect(w - 2, h - (i + 1) * bandH, 2, Math.ceil(bandH));
          }
        }
      }

      // 3. ASTRA-style Oscilloscope
      const oscCanvas = oscCanvasRef.current;
      if (oscCanvas && !compact) {
        const ctx = oscCanvas.getContext('2d');
        if (ctx) {
          const w = oscCanvas.width;
          const h = oscCanvas.height;
          ctx.fillStyle = '#07090e';
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = 'rgba(255,255,255,0.07)';
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          ctx.beginPath();
          const len = frame.waveformL.length;
          for (let i = 0; i < len; i++) {
            const x = (i / (len - 1)) * w;
            const y = (frame.waveformL[i] / 255) * h;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      // 4. ASTRA-style Polar Vectorscope
      const vecCanvas = vecCanvasRef.current;
      if (vecCanvas && !compact) {
        const ctx = vecCanvas.getContext('2d');
        if (ctx) {
          const w = vecCanvas.width;
          const h = vecCanvas.height;
          ctx.fillStyle = 'rgba(7, 9, 14, 0.38)';
          ctx.fillRect(0, 0, w, h);

          const cx = w / 2;
          const cy = h / 2;
          const rad = Math.min(cx, cy) - 6;

          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, rad * 0.55, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          const len = Math.min(frame.waveformL.length, frame.waveformR.length);
          for (let i = 0; i < len; i += 2) {
            const l = (frame.waveformL[i] - 128) / 128;
            const r = (frame.waveformR[i] - 128) / 128;
            const x = cx + (l - r) * rad * 0.9;
            const y = cy - (l + r) * rad * 0.9;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }

      // 5. PHOTOREALISTIC 70s Hi-Fi Analog VU Meters / Studio LED Bargraph
      const vuCanvas = vuCanvasRef.current;
      const plate = vuPlateRef.current;
      if (vuCanvas && plate) {
        const ctx = vuCanvas.getContext('2d');
        if (ctx) {
          const w = vuCanvas.width;
          const h = vuCanvas.height;
          ctx.clearRect(0, 0, w, h);
          // Blit pre-rendered bezel, screws, dual tungsten lamps & printed dB scale in 1 fast call!
          ctx.drawImage(plate, 0, 0, w, h);

          const gap = 8;
          const halfW = (w - gap) / 2;

          const drawDynamicChannel = (ox: number, ballistics: VuBallisticsState, peakRaw: number) => {
            if (vuStyle === 'analog-70s') {
              const pad = 4;
              const ix = ox + pad;
              const iy = pad;
              const iw = halfW - pad * 2;
              const ih = h - pad * 2;
              const cx = ix + iw / 2;
              const cy = iy + ih + ih * 0.64;
              const arcR = ih * 1.32;
              const startAng = Math.PI * 1.24;
              const endAng = Math.PI * 1.76;

              const norm = Math.max(0, Math.min(1.04, ballistics.position));
              const angle = startAng + norm * (endAng - startAng);
              const tipX = cx + Math.cos(angle) * (arcR + 5);
              const tipY = cy + Math.sin(angle) * (arcR + 5);

              // Clip dynamic needle & glass inside recessed meter window
              ctx.save();
              ctx.beginPath();
              ctx.rect(ix, iy, iw, ih);
              ctx.clip();

              // Realistic offset cast shadow on dial paper
              ctx.beginPath();
              ctx.moveTo(cx + 2.5, cy + 2.5);
              ctx.lineTo(tipX + 2.5, tipY + 3);
              ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
              ctx.lineWidth = 2.6;
              ctx.stroke();

              // Tapered physical galvanometer needle (matte black shaft + crimson tip)
              const midX = cx + Math.cos(angle) * (arcR * 0.72);
              const midY = cy + Math.sin(angle) * (arcR * 0.72);
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(midX, midY);
              ctx.strokeStyle = '#18181b';
              ctx.lineWidth = 2.1;
              ctx.stroke();

              ctx.beginPath();
              ctx.moveTo(midX, midY);
              ctx.lineTo(tipX, tipY);
              ctx.strokeStyle = '#ef4444';
              ctx.lineWidth = 1.7;
              ctx.stroke();

              // Peak-hold subtle ghost tick on the scale arc
              if (ballistics.peakHold > 0.08) {
                const pAng = startAng + Math.min(1.02, ballistics.peakHold) * (endAng - startAng);
                ctx.beginPath();
                ctx.arc(cx + Math.cos(pAng) * arcR, cy + Math.sin(pAng) * arcR, 2.2, 0, Math.PI * 2);
                ctx.fillStyle = ballistics.peakHold > 0.8 ? '#ef4444' : '#fef08a';
                ctx.fill();
              }

              // Machined metallic jewel pivot dome at bottom center
              const capGrad = ctx.createRadialGradient(cx - 2, iy + ih - 2, 1, cx, iy + ih + 2, 11);
              capGrad.addColorStop(0, '#64748b');
              capGrad.addColorStop(0.55, '#1e293b');
              capGrad.addColorStop(1, '#090d16');
              ctx.beginPath();
              ctx.arc(cx, iy + ih + 1, 10, Math.PI, 0);
              ctx.fillStyle = capGrad;
              ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.22)';
              ctx.lineWidth = 0.8;
              ctx.stroke();

              // Red incandescent PEAK OVERLOAD indicator bulb
              const isPeak = ballistics.position > 0.84 || peakRaw > 0.86;
              const bulbX = ix + iw - 8;
              const bulbY = iy + ih - 9.5;
              ctx.beginPath();
              ctx.arc(bulbX, bulbY, 3, 0, Math.PI * 2);
              ctx.fillStyle = isPeak ? '#ef4444' : '#3b1518';
              ctx.fill();
              if (isPeak) {
                const glow = ctx.createRadialGradient(bulbX, bulbY, 1, bulbX, bulbY, 9);
                glow.addColorStop(0, 'rgba(239,68,68,0.85)');
                glow.addColorStop(1, 'rgba(239,68,68,0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(bulbX, bulbY, 9, 0, Math.PI * 2);
                ctx.fill();
              }

              // Subtle curved acrylic glass specular reflection
              const glassGrad = ctx.createLinearGradient(ix, iy, ix + iw * 0.35, iy + ih * 0.75);
              glassGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
              glassGrad.addColorStop(0.32, 'rgba(255,255,255,0.03)');
              glassGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
              ctx.fillStyle = glassGrad;
              ctx.fillRect(ix, iy, iw, ih * 0.65);

              ctx.restore();
            } else {
              // Studio LED Bargraph recessed diffused diodes + peak hold
              const segs = 20;
              const segW = (halfW - 16) / segs;
              const active = Math.round(Math.min(1, ballistics.position) * segs);
              const pkIdx = Math.min(segs - 1, Math.floor(Math.min(1, ballistics.peakHold) * segs));

              for (let i = 0; i < segs; i++) {
                const lit = i < active || (ballistics.peakHold > 0.04 && i === pkIdx);
                const col = i >= 16 ? '#ef4444' : i >= 12 ? '#f59e0b' : vuColor;
                const sx = ox + 8 + i * segW;
                const sy = 18;
                const sh = h - 32;
                ctx.fillStyle = lit ? col : 'rgba(255,255,255,0.07)';
                ctx.fillRect(sx, sy, segW - 2.2, sh);
                if (lit) {
                  // Diffuser lens highlight strip
                  ctx.fillStyle = 'rgba(255,255,255,0.34)';
                  ctx.fillRect(sx + 0.8, sy + 1, segW - 3.8, 2.5);
                }
              }
            }
          };

          drawDynamicChannel(0, vuLRef.current, frame.peakLeft);
          drawDynamicChannel(halfW + gap, vuRRef.current, frame.peakRight);
        }
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [getFrame, vuStyle, vuColor, quietMode, powerProfile, compact]);

  if (compact) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-deck)] shrink-0">
        <canvas ref={vuCanvasRef} width={340} height={58} className="w-full max-w-[340px] h-[58px] rounded" />
        <button
          type="button"
          onClick={onToggleVuStyle}
          className="kit-key px-2.5 py-1.5 text-[11px] rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
        >
          {vuStyle === 'analog-70s' ? 'LEDs' : '70s VU'}
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Audio Analyzers and 70s Stereo VU Meters"
      className="border-b border-[var(--border-subtle)] bg-[#06080d] px-3 py-1.5 shrink-0"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch">
        {/* ASTRA 4-scope Precision Analyzer Strip (tablet/desktop) */}
        <div className="hidden sm:grid lg:col-span-7 xl:col-span-8 grid-cols-4 gap-2">
          <div className="relative rounded overflow-hidden border border-white/10">
            <span className="absolute top-1 left-2 text-[9px] font-mono-tabular text-slate-400 pointer-events-none">
              Spectrum · FFT
            </span>
            <canvas ref={specCanvasRef} width={220} height={82} className="w-full h-[82px] block" />
          </div>
          <div className="relative rounded overflow-hidden border border-white/10">
            <span className="absolute top-1 left-2 text-[9px] font-mono-tabular text-slate-400 pointer-events-none">
              Spectrogram
            </span>
            <canvas ref={spectroCanvasRef} width={220} height={82} className="w-full h-[82px] block" />
          </div>
          <div className="relative rounded overflow-hidden border border-white/10">
            <span className="absolute top-1 left-2 text-[9px] font-mono-tabular text-slate-400 pointer-events-none">
              Oscilloscope
            </span>
            <canvas ref={oscCanvasRef} width={220} height={82} className="w-full h-[82px] block" />
          </div>
          <div className="relative rounded overflow-hidden border border-white/10">
            <span className="absolute top-1 left-2 text-[9px] font-mono-tabular text-slate-400 pointer-events-none">
              Vectorscope · Polar
            </span>
            <canvas ref={vecCanvasRef} width={220} height={82} className="w-full h-[82px] block" />
          </div>
        </div>

        {/* Photorealistic 70s Hi-Fi Stereo VU Meters + LED Switch + Custom Gel Colors */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col justify-between gap-1 rounded border border-white/15 bg-[#0b0e14] p-1.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[10px] font-mono-tabular text-slate-300 whitespace-nowrap">
              {vuStyle === 'analog-70s' ? '70s Hi-Fi Analog VU' : 'Stereo LED Bargraph'}
            </span>
            <div className="flex items-center gap-1.5">
              {VU_COLOR_PRESETS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => onChangeVuColor(c.hex)}
                  aria-label={`Set VU meter color to ${c.name}`}
                  title={c.name}
                  className="w-3.5 h-3.5 rounded-full border border-white/30"
                  style={{
                    backgroundColor: c.hex,
                    outline: vuColor === c.hex ? '2px solid #ffffff' : 'none',
                  }}
                />
              ))}
              <button
                type="button"
                onClick={onToggleVuStyle}
                className="kit-key ml-1 px-2 py-0.5 text-[10px] rounded text-slate-200 whitespace-nowrap shrink-0"
              >
                {vuStyle === 'analog-70s' ? 'Switch to LEDs' : 'Switch to 70s VU'}
              </button>
            </div>
          </div>
          <canvas
            ref={vuCanvasRef}
            width={420}
            height={66}
            data-testid="realistic-vu-canvas"
            className="w-full h-[66px] rounded block"
          />
        </div>
      </div>
    </section>
  );
};
