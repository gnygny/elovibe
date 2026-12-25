import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, Loader2, Square, Video } from 'lucide-react';
import '../core/scriptWizardsKit';
import type { AudioMeterFrame } from '../core/audioEngine';
import {
  RECORDING_ASPECTS,
  RECORDING_CODECS,
  RECORDING_RESOLUTIONS,
  buildRecordingFilename,
  computeCoverCropRect,
  getRecordingDimensions,
  type RecordingAspect,
  type RecordingCodec,
  type RecordingResolution,
  type VideoCapabilities,
} from '../core/movieRecorder';
import type { Track, VisualizerConfig } from '../core/types';
import { getThemeById } from '../core/themes';
import { getVisualEffectById } from '../core/visualEffects';
import { getWorld3DById } from '../core/worlds3d';

interface MovieRecorderBarProps {
  visuals: VisualizerConfig;
  activeThemeId: string;
  currentTrack: Track;
  getFrame: () => AudioMeterFrame;
  getAudioCaptureStream?: () => MediaStream | null;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const MovieRecorderBar: React.FC<MovieRecorderBarProps> = ({
  visuals,
  activeThemeId,
  currentTrack,
  getFrame,
  getAudioCaptureStream,
}) => {
  const [aspect, setAspect] = useState<RecordingAspect>('16:9');
  const [resolution, setResolution] = useState<RecordingResolution>('1080p');
  const [codec, setCodec] = useState<RecordingCodec>('mp4');
  const [caps, setCaps] = useState<VideoCapabilities>({
    ffmpegInstalled: false,
    supportsMp4: false,
    supportsAv1: false,
    h264Encoder: null,
    av1Encoder: null,
  });

  const [recording, setRecording] = useState(false);
  const [transcoding, setTranscoding] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [lastDownload, setLastDownload] = useState<{ url: string; filename: string; sizeKb: number } | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const startMsRef = useRef<number>(0);

  const dims = getRecordingDimensions(aspect, resolution);

  useEffect(() => {
    let active = true;
    fetch('/api/video/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: VideoCapabilities | null) => {
        if (active && data) {
          setCaps(data);
        }
      })
      .catch(() => {
        // Offline or dev proxy unavailable — stay in local browser recording mode
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (lastDownload) {
        URL.revokeObjectURL(lastDownload.url);
      }
    };
  }, [lastDownload]);

  const findActiveVisualCanvas = (): HTMLCanvasElement | null => {
    const inline3d = document.querySelector<HTMLCanvasElement>('[data-testid="world3d-viewport-canvas"] canvas');
    if (inline3d && inline3d.width > 0 && inline3d.height > 0) return inline3d;

    const backdrop3d = document.querySelector<HTMLCanvasElement>('[data-testid="world3d-backdrop"] canvas');
    if (backdrop3d && backdrop3d.width > 0 && backdrop3d.height > 0) return backdrop3d;

    const reactive2d = document.querySelector<HTMLCanvasElement>('[data-testid="reactive-backdrop-canvas"]');
    if (reactive2d && reactive2d.width > 0 && reactive2d.height > 0) return reactive2d;

    return null;
  };

  const triggerBrowserDownload = (blob: Blob, filename: string) => {
    if (lastDownload) {
      URL.revokeObjectURL(lastDownload.url);
    }
    const url = URL.createObjectURL(blob);
    setLastDownload({ url, filename, sizeKb: Math.max(1, Math.round(blob.size / 1024)) });
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const startRecording = () => {
    if (recording || transcoding) return;
    if (typeof MediaRecorder === 'undefined') {
      setStatusMessage('MediaRecorder is unavailable in this browser.');
      return;
    }

    // Keep live browser compositing snappy (max 1920px during live capture); ffmpeg scales cleanly to exact 4K/1080p/720p!
    const liveScale = resolution === '4k' && caps.ffmpegInstalled ? 0.5 : 1;
    const captureW = Math.max(360, Math.round((dims.width * liveScale) / 2) * 2);
    const captureH = Math.max(360, Math.round((dims.height * liveScale) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = captureW;
    canvas.height = captureH;
    compositeCanvasRef.current = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setStatusMessage('Could not initialize 2D capture canvas.');
      return;
    }

    const theme = getThemeById(activeThemeId);
    const activeWorld = getWorld3DById(visuals.active3dWorldId);
    const activeFx = getVisualEffectById(visuals.activeEffectId);

    const drawFrame = () => {
      rafRef.current = requestAnimationFrame(drawFrame);
      const src = findActiveVisualCanvas();
      const frame = getFrame();

      // Base theme background
      ctx.fillStyle = theme.vars['--bg-canvas'];
      ctx.fillRect(0, 0, captureW, captureH);

      if (src) {
        const crop = computeCoverCropRect(src.width, src.height, captureW, captureH);
        try {
          ctx.drawImage(src, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, captureW, captureH);
        } catch {
          // Cross-origin or transient WebGL state
        }
      } else {
        // Fallback live themed reactive gradient & spectrum when in Themes / Gradient mode
        const grad = ctx.createLinearGradient(0, 0, captureW, captureH);
        grad.addColorStop(0, theme.vars['--bg-canvas']);
        grad.addColorStop(0.5, theme.vars['--bg-elevated']);
        grad.addColorStop(1, theme.vars['--accent']);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, captureW, captureH);

        const bars = 48;
        const barW = captureW / bars;
        for (let i = 0; i < bars; i++) {
          const v = (frame.spectrum[i * 2] ?? 24) / 255;
          const bh = Math.max(8, v * captureH * 0.42);
          ctx.fillStyle = theme.vars['--accent'];
          ctx.globalAlpha = 0.72;
          ctx.fillRect(i * barW + 2, captureH - bh - 48, Math.max(2, barW - 4), bh);
        }
        ctx.globalAlpha = 1;
      }

      // Subtle bottom-left Elovibe watermark & live track title
      const pad = Math.round(captureW * 0.025);
      const barH = Math.max(36, Math.round(captureH * 0.065));
      ctx.fillStyle = 'rgba(5, 8, 15, 0.56)';
      ctx.fillRect(pad, captureH - barH - pad, Math.min(captureW - pad * 2, 460), barH);
      ctx.fillStyle = theme.vars['--accent'];
      ctx.fillRect(pad, captureH - barH - pad, 4, barH);
      ctx.fillStyle = '#f8fafc';
      ctx.font = `600 ${Math.max(12, Math.round(barH * 0.34))}px system-ui, sans-serif`;
      ctx.fillText(
        `Elovibe · ${currentTrack.title} — ${currentTrack.artist}`,
        pad + 12,
        captureH - barH - pad + Math.round(barH * 0.44)
      );
      ctx.fillStyle = '#94a3b8';
      ctx.font = `500 ${Math.max(10, Math.round(barH * 0.24))}px ui-monospace, monospace`;
      ctx.fillText(
        `${visuals.mode === 'world-3d' ? activeWorld.name : activeFx.name} · ${aspect} ${resolution.toUpperCase()}`,
        pad + 12,
        captureH - barH - pad + Math.round(barH * 0.8)
      );
    };

    drawFrame();

    const videoStream = canvas.captureStream(30);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    const audioStream = getAudioCaptureStream?.();
    if (audioStream) {
      tracks.push(...audioStream.getAudioTracks());
    }
    const combinedStream = new MediaStream(tracks);

    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    chunksRef.current = [];
    const recorder = new MediaRecorder(combinedStream, chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: 6_000_000 } : undefined);
    recorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      cancelAnimationFrame(rafRef.current);
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      videoStream.getTracks().forEach((t) => t.stop());
      setRecording(false);

      const rawBlob = new Blob(chunksRef.current, { type: chosenMime || 'video/webm' });
      if (rawBlob.size === 0) {
        setStatusMessage('No video frames were captured. Try recording for at least 1 second.');
        return;
      }

      const wantAv1 = codec === 'av1' && caps.supportsAv1;
      const effectiveCodec: RecordingCodec = wantAv1 ? 'av1' : 'mp4';

      if (caps.ffmpegInstalled && (caps.supportsMp4 || wantAv1)) {
        setTranscoding(true);
        setStatusMessage(
          `Encoding ${dims.label} (${aspect}) in ${effectiveCodec === 'av1' ? 'AV1 (.mp4)' : 'MP4 (H.264)'} via local ffmpeg...`
        );
        try {
          const params = new URLSearchParams({
            aspect,
            resolution,
            codec: effectiveCodec,
          });
          const resp = await fetch(`/api/video/transcode?${params.toString()}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: rawBlob,
          });
          if (!resp.ok) {
            const errJson = await resp.json().catch(() => ({ error: 'Transcode failed' }));
            throw new Error(errJson.error || 'Transcode failed');
          }
          const outBlob = await resp.blob();
          const filename = buildRecordingFilename(aspect, resolution, effectiveCodec, 'mp4');
          triggerBrowserDownload(outBlob, filename);
          setStatusMessage(
            `Saved ${filename} (${Math.max(1, Math.round(outBlob.size / 1024))} KB · ${dims.label} ${effectiveCodec.toUpperCase()}).`
          );
        } catch (err) {
          const fallbackExt = chosenMime.includes('mp4') ? 'mp4' : 'webm';
          const fallbackName = buildRecordingFilename(aspect, resolution, 'mp4', fallbackExt);
          triggerBrowserDownload(rawBlob, fallbackName);
          setStatusMessage(
            `ffmpeg encode error (${err instanceof Error ? err.message : 'fallback'}); saved local capture as ${fallbackName}.`
          );
        } finally {
          setTranscoding(false);
        }
      } else {
        const ext = chosenMime.includes('mp4') ? 'mp4' : 'webm';
        const filename = buildRecordingFilename(aspect, resolution, 'mp4', ext);
        triggerBrowserDownload(rawBlob, filename);
        setStatusMessage(`Saved local browser recording ${filename} (${Math.max(1, Math.round(rawBlob.size / 1024))} KB).`);
      }
    };

    recorder.start(250);
    startMsRef.current = performance.now();
    setElapsedSec(0);
    setRecording(true);
    setStatusMessage(`Recording live ${aspect} · ${resolution.toUpperCase()} (${dims.label})...`);
    timerRef.current = window.setInterval(() => {
      setElapsedSec((performance.now() - startMsRef.current) / 1000);
    }, 200);
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  return (
    <kit-chassis data-testid="movie-recorder-bar" className="p-3 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <kit-led color={recording ? 'red' : transcoding ? 'amber' : 'green'} on={true} />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              Movie Recorder Studio (Worlds · Effects · Themes)
            </div>
            <div className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
              {dims.label} · {aspect} · {caps.ffmpegInstalled ? `ffmpeg Ready (${caps.supportsAv1 ? 'MP4 + AV1' : 'MP4 H.264'})` : 'Browser Capture'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Format / Aspect Ratio (1:1 / 16:9 / 9:16) */}
          <kit-well role="radiogroup" aria-label="Video aspect ratio">
            {RECORDING_ASPECTS.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={aspect === a}
                disabled={recording || transcoding}
                onClick={() => setAspect(a)}
                className={`kit-key px-2.5 py-1 text-[11px] font-mono-tabular whitespace-nowrap ${
                  aspect === a ? 'kit-key-active' : 'text-[var(--text-secondary)]'
                }`}
              >
                {a}
              </button>
            ))}
          </kit-well>

          {/* Resolution (720p / 1080p / 4K) */}
          <kit-well role="radiogroup" aria-label="Video resolution">
            {RECORDING_RESOLUTIONS.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={resolution === r}
                disabled={recording || transcoding}
                onClick={() => setResolution(r)}
                className={`kit-key px-2.5 py-1 text-[11px] font-mono-tabular uppercase whitespace-nowrap ${
                  resolution === r ? 'kit-key-active' : 'text-[var(--text-secondary)]'
                }`}
              >
                {r}
              </button>
            ))}
          </kit-well>

          {/* Output Codec (MP4 / AV1) */}
          <kit-well role="radiogroup" aria-label="Video codec format">
            {RECORDING_CODECS.map((c) => {
              const av1Unavailable = c.id === 'av1' && !caps.supportsAv1;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={codec === c.id}
                  disabled={recording || transcoding || av1Unavailable}
                  title={av1Unavailable ? 'AV1 requires ffmpeg with libaom-av1 or libsvtav1' : c.label}
                  onClick={() => setCodec(c.id)}
                  className={`kit-key px-2.5 py-1 text-[11px] font-mono-tabular whitespace-nowrap disabled:opacity-45 ${
                    codec === c.id ? 'kit-key-active' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </kit-well>

          {/* VFD Timer + Record / Stop Trigger */}
          <kit-vfd className="px-2.5 py-1 text-xs font-mono-tabular flex items-center gap-1.5">
            <kit-led color="red" on={recording} />
            <span>{formatTimer(elapsedSec)}</span>
          </kit-vfd>

          {!recording ? (
            <button
              type="button"
              disabled={transcoding}
              data-testid="movie-recorder-toggle"
              onClick={startRecording}
              className="kit-key px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-600/90 hover:bg-rose-500 border-rose-400/50 flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              {transcoding ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Encoding...
                </>
              ) : (
                <>
                  <Video className="w-3.5 h-3.5" />
                  Record Movie
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              data-testid="movie-recorder-toggle"
              onClick={stopRecording}
              className="kit-key px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-600 border-rose-300 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Square className="w-3 h-3 fill-current" />
              Stop & Save
            </button>
          )}

          {lastDownload && !recording && !transcoding && (
            <a
              href={lastDownload.url}
              download={lastDownload.filename}
              className="kit-key px-2.5 py-1.5 text-[11px] font-mono-tabular text-[var(--accent)] flex items-center gap-1 whitespace-nowrap"
            >
              <Download className="w-3 h-3" />
              {lastDownload.filename} ({lastDownload.sizeKb} KB)
            </a>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="text-[11px] font-mono-tabular text-[var(--text-secondary)] px-1">
          {statusMessage}
        </div>
      )}
    </kit-chassis>
  );
};
