import React, { useEffect, useMemo, useRef } from 'react';
import type { AudioMeterFrame } from '../core/audioEngine';
import { getNextVuColor } from '../core/mediaImport';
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

export const VU_COLOR_PRESETS = [
  { name: 'Vintage Amber', hex: '#f59e0b' },
  { name: 'Marantz Blue', hex: '#38bdf8' },
  { name: 'McIntosh Emerald', hex: '#10b981' },
  { name: 'Ruby Tube', hex: '#f43f5e' },
  { name: 'Warm Ivory', hex: '#fef08a' },
] as const;

const VU_SCALE_TICKS: Array<{ pos: number; label: string; pct?: string; red?: boolean; major?: boolean }> = [
  { pos: 0.0, label: '-20', pct: '0', major: true },
  { pos: 0.14, label: '-10', pct: '20', major: true },
  { pos: 0.25, label: '-7', major: true },
  { pos: 0.36, label: '-5', pct: '40', major: true },
  { pos: 0.49, label: '-3', pct: '60', major: true },
  { pos: 0.59, label: '-2' },
  { pos: 0.69, label: '-1', pct: '80' },
  { pos: 0.78, label: '0', pct: '100%', major: true },
  { pos: 0.855, label: '+1', red: true },
  { pos: 0.93, label: '+2', red: true },
  { pos: 1.0, label: '+3', red: true, major: true },
];

/**
 * Pre-renders the large, high-craft 1970s Hi-Fi Analog VU Meter (Marantz / McIntosh / Luxman
 * brushed anodized housing, recessed corner screws, warm textured backlit parchment card,
 * dual tungsten filament illumination, primary dB + secondary % modulation scales) onto an
 * offscreen canvas so the per-frame loop only composites the ballistic needle, cast shadow,
 * brass pivot hub, peak LED, and curved glass reflection.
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
  const gap = 10;
  const halfW = (width - gap) / 2;

  const drawBezel = (ox: number, ch: string) => {
    if (vuStyle === 'analog-70s') {
      // 1. Machined dark gunmetal outer chassis with vertical metallic sheen
      const bezelGrad = ctx.createLinearGradient(ox, 0, ox, height);
      bezelGrad.addColorStop(0, '#333946');
      bezelGrad.addColorStop(0.16, '#1e222c');
      bezelGrad.addColorStop(0.84, '#101319');
      bezelGrad.addColorStop(1, '#07090d');
      ctx.fillStyle = bezelGrad;
      ctx.fillRect(ox, 0, halfW, height);

      // Outer specular rim
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, 0.5, halfW - 1, height - 1);

      // Recessed inner chrome lip
      const pad = 7;
      const ix = ox + pad;
      const iy = pad;
      const iw = halfW - pad * 2;
      const ih = height - pad * 2;

      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(ix - 1, iy - 1, iw + 2, ih + 2);

      // 2. Warm backlit parchment meter face (tinted with selected vintage gel vuColor)
      const paperBase = ctx.createLinearGradient(ix, iy, ix, iy + ih);
      paperBase.addColorStop(0, '#292014');
      paperBase.addColorStop(0.32, '#3d2f1c');
      paperBase.addColorStop(0.72, '#2d2214');
      paperBase.addColorStop(1, '#16100a');
      ctx.fillStyle = paperBase;
      ctx.fillRect(ix, iy, iw, ih);

      // Dual incandescent edge-lit lamps tucked behind the top frame
      const lampL = ctx.createRadialGradient(
        ix + iw * 0.24,
        iy + ih * 0.08,
        3,
        ix + iw * 0.26,
        iy + ih * 0.34,
        iw * 0.62
      );
      lampL.addColorStop(0, `${vuColor}f2`);
      lampL.addColorStop(0.35, `${vuColor}88`);
      lampL.addColorStop(0.7, `${vuColor}26`);
      lampL.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lampL;
      ctx.fillRect(ix, iy, iw, ih);

      const lampR = ctx.createRadialGradient(
        ix + iw * 0.76,
        iy + ih * 0.08,
        3,
        ix + iw * 0.74,
        iy + ih * 0.34,
        iw * 0.62
      );
      lampR.addColorStop(0, `${vuColor}e0`);
      lampR.addColorStop(0.35, `${vuColor}74`);
      lampR.addColorStop(0.7, `${vuColor}20`);
      lampR.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lampR;
      ctx.fillRect(ix, iy, iw, ih);

      // Warm central phosphor glow bloom
      const centerGlow = ctx.createRadialGradient(
        ix + iw * 0.5,
        iy + ih * 0.45,
        4,
        ix + iw * 0.5,
        iy + ih * 0.5,
        iw * 0.52
      );
      centerGlow.addColorStop(0, `${vuColor}36`);
      centerGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = centerGlow;
      ctx.fillRect(ix, iy, iw, ih);

      // Subtle textured matte meter-card micro-grain
      ctx.fillStyle = 'rgba(255, 250, 235, 0.035)';
      for (let gx = ix + 2; gx < ix + iw - 2; gx += 4) {
        for (let gy = iy + 2; gy < iy + ih - 2; gy += 4) {
          if (((gx * 13 + gy * 7) & 3) === 0) {
            ctx.fillRect(gx, gy, 1.2, 1.2);
          }
        }
      }

      // Deep recessed glass window perimeter shadow
      const vig = ctx.createRadialGradient(
        ix + iw / 2,
        iy + ih * 0.58,
        iw * 0.22,
        ix + iw / 2,
        iy + ih * 0.5,
        iw * 0.68
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(0.75, 'rgba(0,0,0,0.22)');
      vig.addColorStop(1, 'rgba(0,0,0,0.68)');
      ctx.fillStyle = vig;
      ctx.fillRect(ix, iy, iw, ih);

      // Top inner bezel overhang shadow
      const topShadow = ctx.createLinearGradient(ix, iy, ix, iy + 14);
      topShadow.addColorStop(0, 'rgba(0,0,0,0.62)');
      topShadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = topShadow;
      ctx.fillRect(ix, iy, iw, 14);

      // 3. Authentic Curved Logarithmic VU Arc (-20dB .. 0dB .. +3dB)
      const cx = ix + iw / 2;
      const cy = iy + ih + ih * 0.56;
      const arcR = ih * 1.18;
      const startAng = Math.PI * 1.22;
      const endAng = Math.PI * 1.78;
      const zeroAng = startAng + 0.78 * (endAng - startAng);

      // Main printed cream/ivory dB scale arc
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, startAng, zeroAng);
      ctx.strokeStyle = 'rgba(255, 249, 232, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Thick crimson overload band (0dB .. +3dB)
      ctx.beginPath();
      ctx.arc(cx, cy, arcR + 0.8, zeroAng, endAng);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5.2;
      ctx.stroke();

      // Fine secondary % modulation arc below
      ctx.beginPath();
      ctx.arc(cx, cy, arcR - 10, startAng, zeroAng);
      ctx.strokeStyle = 'rgba(255, 244, 214, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Fine intermediate micro-ticks between major marks
      for (let m = 0; m <= 36; m++) {
        const p = m / 36;
        const a = startAng + p * (endAng - startAng);
        const isRed = p > 0.78;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (arcR - 3.5), cy + Math.sin(a) * (arcR - 3.5));
        ctx.lineTo(cx + Math.cos(a) * (arcR + 1.5), cy + Math.sin(a) * (arcR + 1.5));
        ctx.strokeStyle = isRed ? 'rgba(248, 113, 113, 0.55)' : 'rgba(255, 246, 220, 0.35)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Major & numbered dB ticks + lower % modulation labels
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const tick of VU_SCALE_TICKS) {
        const a = startAng + tick.pos * (endAng - startAng);
        const rIn = arcR - (tick.major ? 9.5 : 5.5);
        const rOut = arcR + (tick.major ? 5.5 : 3);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        ctx.strokeStyle = tick.red ? '#fca5a5' : 'rgba(255, 250, 232, 0.96)';
        ctx.lineWidth = tick.major ? 1.8 : 1.1;
        ctx.stroke();

        // dB numeral above arc
        if (tick.major || tick.red) {
          const lx = cx + Math.cos(a) * (arcR + 14.5);
          const ly = cy + Math.sin(a) * (arcR + 14.5);
          ctx.font = tick.major ? 'bold 10.5px monospace' : 'bold 9px monospace';
          ctx.fillStyle = tick.red ? '#fecaca' : '#fffbeb';
          ctx.fillText(tick.label, lx, ly);
        }

        // Secondary % modulation numeral below arc
        if (tick.pct && ih >= 72) {
          const px = cx + Math.cos(a) * (arcR - 16);
          const py = cy + Math.sin(a) * (arcR - 16);
          ctx.font = '600 7.5px monospace';
          ctx.fillStyle = 'rgba(255, 243, 199, 0.65)';
          ctx.fillText(tick.pct, px, py);
        }
      }

      // Silkscreen Vintage Serif VU Emblem + Studio Reference Designation
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 248, 228, 0.94)';
      ctx.font = ih >= 80 ? 'bold 17px Georgia, serif' : 'bold 12px Georgia, serif';
      ctx.fillText('VU', cx, iy + ih - (ih >= 80 ? 26 : 14));

      if (ih >= 80) {
        ctx.font = '600 7px monospace';
        ctx.fillStyle = 'rgba(255, 243, 199, 0.62)';
        ctx.fillText('ELOVIBE · REFERENCE', cx, iy + ih - 10);
      }

      ctx.textAlign = 'left';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillStyle = 'rgba(255, 247, 224, 0.8)';
      ctx.fillText(`CH ${ch}`, ix + 9, iy + ih - 9);

      ctx.textAlign = 'right';
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = 'rgba(252, 165, 165, 0.86)';
      ctx.fillText('PEAK', ix + iw - 19, iy + ih - 9);

      // 4 machined recessed Phillips corner mounting screws
      const screwPts = [
        [ox + 4, 4],
        [ox + halfW - 4, 4],
        [ox + 4, height - 4],
        [ox + halfW - 4, height - 4],
      ];
      for (const [sx, sy] of screwPts) {
        const sGrad = ctx.createRadialGradient(sx - 1, sy - 1, 0.4, sx, sy, 3);
        sGrad.addColorStop(0, '#94a3b8');
        sGrad.addColorStop(0.6, '#475569');
        sGrad.addColorStop(1, '#0f172a');
        ctx.beginPath();
        ctx.arc(sx, sy, 2.7, 0, Math.PI * 2);
        ctx.fillStyle = sGrad;
        ctx.fill();
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx - 1.6, sy - 1.1);
        ctx.lineTo(sx + 1.6, sy + 1.1);
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    } else {
      // Studio Smoked-Glass LED Bargraph Housing
      ctx.fillStyle = '#070a10';
      ctx.fillRect(ox, 0, halfW, height);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.strokeRect(ox + 0.5, 0.5, halfW - 1, height - 1);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`LED ${ch}`, ox + 10, 15);

      ctx.textAlign = 'center';
      ctx.font = '9px monospace';
      const marks = [
        { p: 0.08, t: '-24' },
        { p: 0.32, t: '-12' },
        { p: 0.56, t: '-6' },
        { p: 0.78, t: '0dB' },
        { p: 0.94, t: '+3' },
      ];
      for (const m of marks) {
        ctx.fillStyle = m.t === '+3' ? '#f87171' : '#64748b';
        ctx.fillText(m.t, ox + 10 + m.p * (halfW - 20), height - 7);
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

  const activeColorName = useMemo(() => {
    const match = VU_COLOR_PRESETS.find((p) => p.hex.toLowerCase() === vuColor.toLowerCase());
    return match?.name ?? 'Custom';
  }, [vuColor]);

  const handleCycleVuColor = () => {
    const next = getNextVuColor(vuColor, VU_COLOR_PRESETS);
    onChangeVuColor(next.hex);
  };

  // Cache theme accent CSS variable on theme changes (avoid per-frame getComputedStyle!)
  useEffect(() => {
    const val = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    if (val) accentRef.current = val;
  }, [themeId]);

  // Rebuild cached offscreen static VU plate only when style/color/layout changes
  useEffect(() => {
    const w = compact ? 380 : 620;
    const h = compact ? 78 : 118;
    vuPlateRef.current = buildStaticVuPlate(w, h, vuStyle, vuColor);
  }, [vuStyle, vuColor, compact]);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      if (document.hidden) return;

      const budget = getPerformanceBudget(powerProfile, false, quietMode);
      if (now - lastDraw < budget.analyzerIntervalMs) return;
      const dtSec = lastDraw > 0 ? Math.min(0.06, (now - lastDraw) / 1000) : 0.033;
      lastDraw = now;

      const frame = getFrame();
      const accent = accentRef.current;

      // Update physical 2nd-order galvanometer needle ballistics (L & R)
      vuLRef.current = stepVuBallistics(vuLRef.current, frame.vuLeft * 1.24, dtSec);
      vuRRef.current = stepVuBallistics(vuRRef.current, frame.vuRight * 1.24, dtSec);

      // 1. Spectrum FFT curve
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
            const y = h - val * (h - 14) - 4;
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
            const y = h - val * (h - 14) - 4;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      // 2. Waterfall Spectrogram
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

      // 3. Oscilloscope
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

      // 4. Polar Vectorscope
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
          const rad = Math.min(cx, cy) - 8;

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

      // 5. LARGE PHOTOREALISTIC 70s Hi-Fi Analog VU Meters / Studio LED Bargraph
      const vuCanvas = vuCanvasRef.current;
      const plate = vuPlateRef.current;
      if (vuCanvas && plate) {
        const ctx = vuCanvas.getContext('2d');
        if (ctx) {
          const w = vuCanvas.width;
          const h = vuCanvas.height;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(plate, 0, 0, w, h);

          const gap = 10;
          const halfW = (w - gap) / 2;

          const drawDynamicChannel = (ox: number, ballistics: VuBallisticsState, peakRaw: number) => {
            if (vuStyle === 'analog-70s') {
              const pad = 7;
              const ix = ox + pad;
              const iy = pad;
              const iw = halfW - pad * 2;
              const ih = h - pad * 2;
              const cx = ix + iw / 2;
              const cy = iy + ih + ih * 0.56;
              const arcR = ih * 1.18;
              const startAng = Math.PI * 1.22;
              const endAng = Math.PI * 1.78;

              const norm = Math.max(0, Math.min(1.04, ballistics.position));
              const angle = startAng + norm * (endAng - startAng);
              const tipX = cx + Math.cos(angle) * (arcR + 7);
              const tipY = cy + Math.sin(angle) * (arcR + 7);

              ctx.save();
              ctx.beginPath();
              ctx.rect(ix, iy, iw, ih);
              ctx.clip();

              // Soft offset needle shadow projected onto the backlit meter card
              ctx.beginPath();
              ctx.moveTo(cx + 3.5, cy + 3.5);
              ctx.lineTo(tipX + 3.5, tipY + 4.5);
              ctx.strokeStyle = 'rgba(0, 0, 0, 0.48)';
              ctx.lineWidth = 3.2;
              ctx.stroke();

              // Tapered physical galvanometer needle (matte carbon shaft + crimson indicator tip)
              const perpX = -Math.sin(angle);
              const perpY = Math.cos(angle);
              const splitX = cx + Math.cos(angle) * (arcR * 0.72);
              const splitY = cy + Math.sin(angle) * (arcR * 0.72);

              ctx.beginPath();
              ctx.moveTo(cx + perpX * 2.1, cy + perpY * 2.1);
              ctx.lineTo(splitX + perpX * 0.9, splitY + perpY * 0.9);
              ctx.lineTo(splitX - perpX * 0.9, splitY - perpY * 0.9);
              ctx.lineTo(cx - perpX * 2.1, cy - perpY * 2.1);
              ctx.closePath();
              ctx.fillStyle = '#18181b';
              ctx.fill();

              // Crimson tapered needle tip
              ctx.beginPath();
              ctx.moveTo(splitX + perpX * 0.95, splitY + perpY * 0.95);
              ctx.lineTo(tipX, tipY);
              ctx.lineTo(splitX - perpX * 0.95, splitY - perpY * 0.95);
              ctx.closePath();
              ctx.fillStyle = '#ef4444';
              ctx.fill();

              // Peak-hold subtle luminous marker dot on the scale arc
              if (ballistics.peakHold > 0.08) {
                const pAng = startAng + Math.min(1.02, ballistics.peakHold) * (endAng - startAng);
                ctx.beginPath();
                ctx.arc(cx + Math.cos(pAng) * arcR, cy + Math.sin(pAng) * arcR, 2.8, 0, Math.PI * 2);
                ctx.fillStyle = ballistics.peakHold > 0.78 ? '#ef4444' : '#fef08a';
                ctx.fill();
              }

              // Brushed steel/brass jewel pivot hub cap at bottom center
              const hubR = ih >= 80 ? 15 : 11;
              const capGrad = ctx.createRadialGradient(
                cx - 3,
                iy + ih - 3,
                1.5,
                cx,
                iy + ih + 2,
                hubR + 2
              );
              capGrad.addColorStop(0, '#94a3b8');
              capGrad.addColorStop(0.45, '#334155');
              capGrad.addColorStop(0.85, '#0f172a');
              capGrad.addColorStop(1, '#020617');
              ctx.beginPath();
              ctx.arc(cx, iy + ih + 2, hubR, Math.PI, 0);
              ctx.fillStyle = capGrad;
              ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.28)';
              ctx.lineWidth = 1;
              ctx.stroke();

              // Zero-adjust slot on the metallic pivot cap
              ctx.beginPath();
              ctx.moveTo(cx - 4, iy + ih - 3);
              ctx.lineTo(cx + 4, iy + ih - 3);
              ctx.strokeStyle = 'rgba(0,0,0,0.65)';
              ctx.lineWidth = 1.4;
              ctx.stroke();

              // Recessed red incandescent PEAK OVERLOAD lamp
              const isPeak = ballistics.position > 0.82 || peakRaw > 0.85;
              const bulbX = ix + iw - 10.5;
              const bulbY = iy + ih - 12;
              ctx.beginPath();
              ctx.arc(bulbX, bulbY, 4.4, 0, Math.PI * 2);
              ctx.fillStyle = '#090b10';
              ctx.fill();
              ctx.beginPath();
              ctx.arc(bulbX, bulbY, 3.3, 0, Math.PI * 2);
              ctx.fillStyle = isPeak ? '#ef4444' : '#3d1519';
              ctx.fill();
              if (isPeak) {
                const glow = ctx.createRadialGradient(bulbX, bulbY, 1, bulbX, bulbY, 13);
                glow.addColorStop(0, 'rgba(248,113,113,0.95)');
                glow.addColorStop(0.45, 'rgba(239,68,68,0.45)');
                glow.addColorStop(1, 'rgba(239,68,68,0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(bulbX, bulbY, 13, 0, Math.PI * 2);
                ctx.fill();
              }

              // Multi-layer curved acrylic glass specular reflection sweep
              const glassGrad = ctx.createLinearGradient(ix, iy, ix + iw * 0.42, iy + ih * 0.85);
              glassGrad.addColorStop(0, 'rgba(255,255,255,0.20)');
              glassGrad.addColorStop(0.24, 'rgba(255,255,255,0.06)');
              glassGrad.addColorStop(0.46, 'rgba(255,255,255,0)');
              ctx.fillStyle = glassGrad;
              ctx.fillRect(ix, iy, iw, ih * 0.72);

              // Crisp top-edge glass bevel glint
              ctx.fillStyle = 'rgba(255,255,255,0.12)';
              ctx.fillRect(ix + 1, iy + 1, iw - 2, 1.5);

              ctx.restore();
            } else {
              // Studio LED Bargraph recessed diffused diodes + peak hold
              const segs = 24;
              const segW = (halfW - 20) / segs;
              const active = Math.round(Math.min(1, ballistics.position) * segs);
              const pkIdx = Math.min(segs - 1, Math.floor(Math.min(1, ballistics.peakHold) * segs));

              for (let i = 0; i < segs; i++) {
                const lit = i < active || (ballistics.peakHold > 0.04 && i === pkIdx);
                const col = i >= 19 ? '#ef4444' : i >= 14 ? '#f59e0b' : vuColor;
                const sx = ox + 10 + i * segW;
                const sy = 24;
                const sh = h - 44;
                ctx.fillStyle = lit ? col : 'rgba(255,255,255,0.07)';
                ctx.fillRect(sx, sy, segW - 2.4, sh);
                if (lit) {
                  ctx.fillStyle = 'rgba(255,255,255,0.34)';
                  ctx.fillRect(sx + 0.8, sy + 1, segW - 4, 3);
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
        <button
          type="button"
          onClick={handleCycleVuColor}
          aria-label={`Change VU meter color (current: ${activeColorName})`}
          title={`Click to cycle VU color (${activeColorName})`}
          className="w-full max-w-[380px] rounded overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        >
          <canvas ref={vuCanvasRef} width={380} height={78} className="w-full h-[78px] block" />
        </button>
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
      className="border-b border-[var(--border-subtle)] bg-[#06080d] px-3 py-2 shrink-0"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch">
        {/* 4-Scope Precision Analyzer Strip (left half on desktop) */}
        <div className="hidden sm:grid lg:col-span-6 grid-cols-4 gap-2">
          <div className="relative rounded overflow-hidden border border-white/10 bg-[#07090e] flex flex-col">
            <span className="absolute top-1.5 left-2 text-[9px] font-mono-tabular text-slate-400 pointer-events-none">
              Spectrum · FFT
            </span>
            <canvas ref={specCanvasRef} width={220} height={142} className="w-full h-full min-h-[124px] block" />
          </div>
          <div className="relative rounded overflow-hidden border border-white/10 bg-[#07090e] flex flex-col">
            <span className="absolute top-1.5 left-2 text-[9px] font-mono-tabular text-slate-400 pointer-events-none">
              Spectrogram
            </span>
            <canvas ref={spectroCanvasRef} width={220} height={142} className="w-full h-full min-h-[124px] block" />
          </div>
          <div className="relative rounded overflow-hidden border border-white/10 bg-[#07090e] flex flex-col">
            <span className="absolute top-1.5 left-2 text-[9px] font-mono-tabular text-slate-400 pointer-events-none">
              Oscilloscope
            </span>
            <canvas ref={oscCanvasRef} width={220} height={142} className="w-full h-full min-h-[124px] block" />
          </div>
          <div className="relative rounded overflow-hidden border border-white/10 bg-[#07090e] flex flex-col">
            <span className="absolute top-1.5 left-2 text-[9px] font-mono-tabular text-slate-400 pointer-events-none">
              Vectorscope
            </span>
            <canvas ref={vecCanvasRef} width={220} height={142} className="w-full h-full min-h-[124px] block" />
          </div>
        </div>

        {/* Large Photorealistic 70s Hi-Fi Stereo VU Meters — click meter face to cycle color */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-1.5 rounded-lg border border-white/15 bg-[#0b0e14] p-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-mono-tabular text-slate-200 font-semibold whitespace-nowrap">
                {vuStyle === 'analog-70s' ? '70s Hi-Fi Analog VU' : 'Stereo LED Bargraph'}
              </span>
              <span
                data-testid="vu-active-color-name"
                className="text-[10px] font-mono-tabular text-slate-400 truncate"
              >
                {activeColorName} · Click meter for color
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleVuStyle}
              className="kit-key px-2.5 py-0.5 text-[10px] rounded text-slate-200 whitespace-nowrap shrink-0"
            >
              {vuStyle === 'analog-70s' ? 'Switch to LEDs' : 'Switch to 70s VU'}
            </button>
          </div>
          <button
            type="button"
            data-testid="vu-color-cycle-trigger"
            onClick={handleCycleVuColor}
            aria-label={`Analog VU meters (${activeColorName}) — click to change backlight color`}
            title={`Click meter to change backlight color (${activeColorName})`}
            className="w-full rounded overflow-hidden cursor-pointer block text-left transition-opacity hover:opacity-95 active:scale-[0.998]"
          >
            <canvas
              ref={vuCanvasRef}
              width={620}
              height={118}
              data-testid="realistic-vu-canvas"
              className="w-full h-[118px] rounded block"
            />
          </button>
        </div>
      </div>
    </section>
  );
};
