import React, { useEffect, useRef } from 'react';
import type { AudioMeterFrame } from '../core/audioEngine';
import type { PowerProfile, Track, VisualizerConfig } from '../core/types';
import { getVisualEffectById, resolveTimelineEffects } from '../core/visualEffects';
import { getPerformanceBudget } from '../core/worlds3d';

interface ReactiveBackdropProps {
  config: VisualizerConfig;
  getFrame: () => AudioMeterFrame;
  progressPct: number;
  currentTrack: Track;
  nextTrack: Track | null;
  powerProfile?: PowerProfile;
  paused?: boolean;
}

function drawEffectLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  effectIndex: number,
  palette: [string, string, string],
  frame: AudioMeterFrame,
  time: number,
  alpha: number,
  config: VisualizerConfig,
  track: Track,
  nextTrack: Track | null
) {
  const vivid = (config.softVivid / 100) * (config.quietMode ? 0.35 : 0.9);
  const geo = config.organicGeometric / 100;
  const speed = (0.25 + (config.stillKinetic / 100) * 1.4) * (config.quietMode ? 0.25 : 1);
  const t = time * speed;
  const bass = frame.energyBass;
  const mid = frame.energyMid;
  const high = frame.energyHigh;
  const [c1, c2, c3] = palette;

  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(0.85, alpha * vivid));

  const mode = (effectIndex - 1) % 10;
  const family = Math.floor((effectIndex - 1) / 10); // 0..4

  if (family === 0 || config.mode === 'plasma' || config.mode === 'aurora') {
    const bands = 4 + (mode % 4);
    for (let i = 0; i < bands; i++) {
      const yBase = (h / (bands + 1)) * (i + 1);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 32) {
        const wave =
          Math.sin(x * (0.004 + geo * 0.008) + t * (0.9 + i * 0.22) + i) * (28 + bass * 85) +
          Math.cos(x * 0.009 - t * 0.7 + mode) * (16 + mid * 48);
        ctx.lineTo(x, yBase + wave);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, yBase - 80, w, yBase + 90);
      g.addColorStop(0, i % 2 === 0 ? c2 : c3);
      g.addColorStop(1, c1);
      ctx.fillStyle = g;
      ctx.globalAlpha = Math.max(0.06, (0.24 - i * 0.03) * alpha * vivid);
      ctx.fill();
    }
  } else if (family === 1) {
    const count = 44 + mode * 3;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.399 + t * (0.12 + (i % 5) * 0.04);
      const radius = (i * 19 + t * 24 * (1 + bass)) % (Math.max(w, h) * 0.58);
      const x = w / 2 + Math.cos(angle) * radius;
      const y = h / 2 + Math.sin(angle) * radius * (0.65 + geo * 0.35);
      const r = 1.2 + (i % 4) + high * 3.5;
      ctx.fillStyle = i % 3 === 0 ? c3 : c2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let ring = 1; ring <= 4; ring++) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, ring * 58 + bass * 42 + Math.sin(t + ring) * 14, 0, Math.PI * 2);
      ctx.strokeStyle = ring % 2 === 0 ? c3 : c2;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  } else if (family === 2) {
    const cx = w / 2;
    const cy = h / 2;
    if (mode === 0) {
      ctx.strokeStyle = c2;
      ctx.lineWidth = 1;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 26, cy);
        ctx.lineTo(cx + i * 140, h);
        ctx.stroke();
      }
      for (let y = 0; y < 8; y++) {
        const py = cy + Math.pow((y + ((t * 1.4) % 1)) / 8, 2) * (h - cy);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
        ctx.stroke();
      }
    } else {
      const petals = 6 + (mode % 7) * 2;
      const maxR = Math.min(w, h) * (0.28 + bass * 0.16);
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.25);
      for (let p = 0; p < petals; p++) {
        ctx.rotate((Math.PI * 2) / petals);
        ctx.beginPath();
        ctx.strokeStyle = p % 2 === 0 ? c3 : c2;
        ctx.lineWidth = 1.4;
        if (geo > 0.5) {
          ctx.rect(18, -14, maxR, 28 + mid * 24);
        } else {
          ctx.ellipse(maxR * 0.5, 0, maxR * 0.5, 18 + mid * 26, 0, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
    }
  } else if (family === 3) {
    const layers = 4;
    for (let l = 0; l < layers; l++) {
      const baseY = h * (0.48 + l * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, h);
      const step = mode === 0 ? 32 : 48;
      for (let x = 0; x <= w + step; x += step) {
        const specIdx = Math.floor((x / Math.max(1, w)) * (frame.spectrum.length - 1));
        const specVal = (frame.spectrum[specIdx] ?? 0) / 255;
        if (mode === 0) {
          const towerH = 26 + specVal * 120 * (1 - l * 0.18);
          ctx.lineTo(x, baseY - towerH);
          ctx.lineTo(x + step - 4, baseY - towerH);
        } else {
          const ridge =
            Math.sin(x * 0.008 + t * (0.3 + l * 0.12) + l * 2) * (24 + mid * 45) +
            specVal * 42;
          ctx.lineTo(x, baseY - ridge);
        }
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = l % 2 === 0 ? c2 : c3;
      ctx.globalAlpha = Math.max(0.06, (0.22 - l * 0.03) * alpha * vivid);
      ctx.fill();
    }
  } else {
    const cx = w / 2;
    const cy = h / 2;
    if (effectIndex === 47 && nextTrack) {
      const gradA = ctx.createRadialGradient(cx - 120, cy, 10, cx - 120, cy, 220 + bass * 90);
      gradA.addColorStop(0, track.coverColors[2]);
      gradA.addColorStop(1, 'transparent');
      ctx.fillStyle = gradA;
      ctx.fillRect(0, 0, w, h);

      const gradB = ctx.createRadialGradient(cx + 120, cy, 10, cx + 120, cy, 220 + mid * 90);
      gradB.addColorStop(0, nextTrack.coverColors[2]);
      gradB.addColorStop(1, 'transparent');
      ctx.fillStyle = gradB;
      ctx.fillRect(0, 0, w, h);
    } else {
      const bars = 48;
      const baseR = Math.min(w, h) * 0.22;
      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2 + t * 0.2;
        const mag = ((frame.spectrum[i * 2] ?? 20) / 255) * 110;
        const x1 = cx + Math.cos(angle) * baseR;
        const y1 = cy + Math.sin(angle) * baseR;
        const x2 = cx + Math.cos(angle) * (baseR + mag + 8);
        const y2 = cy + Math.sin(angle) * (baseR + mag + 8);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = i % 2 === 0 ? c3 : c2;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

export const ReactiveBackdrop: React.FC<ReactiveBackdropProps> = ({
  config,
  getFrame,
  progressPct,
  currentTrack,
  nextTrack,
  powerProfile = 'balanced',
  paused = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(progressPct);
  const trackRef = useRef(currentTrack);
  const nextTrackRef = useRef(nextTrack);
  progressRef.current = progressPct;
  trackRef.current = currentTrack;
  nextTrackRef.current = nextTrack;

  useEffect(() => {
    if (
      paused ||
      config.mode === 'off' ||
      config.mode === 'gradient' ||
      config.mode === 'image' ||
      config.mode === 'world-3d'
    ) {
      return;
    }

    const budget = getPerformanceBudget(powerProfile, false, config.quietMode);
    const minInterval = budget.backdropIntervalMs;

    let rafId = 0;
    let lastDraw = 0;

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      if (document.hidden) return;
      if (now - lastDraw < minInterval) return;
      lastDraw = now;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const frame = getFrame();
      const timeSec = now * 0.001;

      if (config.useTimeline && config.timelineClips.length > 0) {
        const activeLayers = resolveTimelineEffects(
          progressRef.current,
          config.timelineClips,
          config.activeEffectId
        );
        for (const layer of activeLayers) {
          const def = getVisualEffectById(layer.effectId);
          drawEffectLayer(
            ctx,
            w,
            h,
            def.index,
            def.palette,
            frame,
            timeSec,
            layer.weight,
            config,
            trackRef.current,
            nextTrackRef.current
          );
        }
      } else {
        const def = getVisualEffectById(
          config.mode === 'aurora' ? 'fx-02' : config.mode === 'plasma' ? 'fx-01' : config.activeEffectId
        );
        drawEffectLayer(
          ctx,
          w,
          h,
          def.index,
          def.palette,
          frame,
          timeSec,
          0.85,
          config,
          trackRef.current,
          nextTrackRef.current
        );
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [config, getFrame, powerProfile, paused]);

  if (paused || config.mode === 'off' || config.mode === 'world-3d') {
    return null;
  }

  if (config.mode === 'gradient') {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 transition-opacity duration-500"
        style={{
          opacity: config.quietMode ? 0.28 : 0.65,
          background: `linear-gradient(${config.gradientAngle}deg, ${config.gradientColors[0]}, ${config.gradientColors[1]}, ${config.gradientColors[2]})`,
        }}
      />
    );
  }

  if (config.mode === 'image' && config.customImageUrl) {
    return (
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <img
          src={config.customImageUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          style={{ opacity: config.quietMode ? 0.18 : 0.34, filter: 'blur(10px) scale(1.06)' }}
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={768}
      height={432}
      aria-hidden="true"
      data-testid="reactive-backdrop-canvas"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      style={{ opacity: config.quietMode ? 0.32 : 0.72 }}
    />
  );
};
