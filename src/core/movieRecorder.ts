export type RecordingAspect = '1:1' | '16:9' | '9:16';
export type RecordingResolution = '720p' | '1080p' | '4k';
export type RecordingCodec = 'mp4' | 'av1';

export interface RecordingDimensions {
  width: number;
  height: number;
  aspect: RecordingAspect;
  resolution: RecordingResolution;
  label: string;
}

export interface VideoCapabilities {
  ffmpegInstalled: boolean;
  supportsMp4: boolean;
  supportsAv1: boolean;
  h264Encoder: string | null;
  av1Encoder: string | null;
}

export const RECORDING_ASPECTS: RecordingAspect[] = ['1:1', '16:9', '9:16'];
export const RECORDING_RESOLUTIONS: RecordingResolution[] = ['720p', '1080p', '4k'];
export const RECORDING_CODECS: Array<{ id: RecordingCodec; label: string; ext: string }> = [
  { id: 'mp4', label: 'MP4 (H.264)', ext: 'mp4' },
  { id: 'av1', label: 'AV1 (.mp4)', ext: 'mp4' },
];

const RESOLUTION_SHORT_EDGE: Record<RecordingResolution, number> = {
  '720p': 720,
  '1080p': 1080,
  '4k': 2160,
};

/**
 * Computes exact even pixel dimensions for 1:1, 16:9, or 9:16 across 720p, 1080p, and 4K.
 */
export function getRecordingDimensions(
  aspect: RecordingAspect,
  resolution: RecordingResolution
): RecordingDimensions {
  const shortEdge = RESOLUTION_SHORT_EDGE[resolution];
  let width = shortEdge;
  let height = shortEdge;

  if (aspect === '16:9') {
    height = shortEdge;
    width = Math.round((shortEdge * 16) / 9);
  } else if (aspect === '9:16') {
    width = shortEdge;
    height = Math.round((shortEdge * 16) / 9);
  } else {
    width = shortEdge;
    height = shortEdge;
  }

  // Ensure even dimensions required by yuv420p / H.264 / AV1 encoders
  width = width % 2 === 0 ? width : width + 1;
  height = height % 2 === 0 ? height : height + 1;

  return {
    width,
    height,
    aspect,
    resolution,
    label: `${width}×${height}`,
  };
}

/**
 * Center-crop rectangle for mapping any source canvas onto the target aspect ratio without distortion.
 */
export function computeCoverCropRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): { sx: number; sy: number; sw: number; sh: number } {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const srcRatio = safeSrcW / safeSrcH;
  const dstRatio = Math.max(1, dstW) / Math.max(1, dstH);

  if (srcRatio > dstRatio) {
    const sw = safeSrcH * dstRatio;
    const sx = (safeSrcW - sw) / 2;
    return { sx, sy: 0, sw, sh: safeSrcH };
  }
  const sh = safeSrcW / dstRatio;
  const sy = (safeSrcH - sh) / 2;
  return { sx: 0, sy, sw: safeSrcW, sh };
}

/**
 * Pure, allowlisted ffmpeg argument builder (never interpolated into a shell string).
 */
export function buildFfmpegTranscodeArgs(
  inputPath: string,
  outputPath: string,
  codec: RecordingCodec,
  width: number,
  height: number,
  av1Encoder: 'libsvtav1' | 'libaom-av1' = 'libaom-av1'
): string[] {
  const safeW = Math.max(160, Math.min(3840, Math.round(width / 2) * 2));
  const safeH = Math.max(160, Math.min(3840, Math.round(height / 2) * 2));
  const vf = `scale=${safeW}:${safeH}:force_original_aspect_ratio=increase,crop=${safeW}:${safeH},setsar=1`;

  if (codec === 'av1') {
    const encoderArgs =
      av1Encoder === 'libsvtav1'
        ? ['-c:v', 'libsvtav1', '-crf', '32', '-preset', '8']
        : ['-c:v', 'libaom-av1', '-crf', '34', '-b:v', '0', '-cpu-used', '8', '-row-mt', '1'];

    return [
      '-y',
      '-i',
      inputPath,
      '-vf',
      vf,
      ...encoderArgs,
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      outputPath,
    ];
  }

  return [
    '-y',
    '-i',
    inputPath,
    '-vf',
    vf,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    outputPath,
  ];
}

export function buildRecordingFilename(
  aspect: RecordingAspect,
  resolution: RecordingResolution,
  codec: RecordingCodec,
  extension = 'mp4'
): string {
  const aspectSlug = aspect.replace(':', 'x');
  const codecSlug = codec === 'av1' ? 'av1' : 'h264';
  const ext = extension.replace(/[^a-z0-9]/gi, '') || 'mp4';
  return `elovibe-${aspectSlug}-${resolution}-${codecSlug}.${ext}`;
}
