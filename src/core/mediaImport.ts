/**
 * Pure helpers for:
 *  - Recursive folder drag-and-drop audio + cover artwork extraction
 *  - Filename / folder metadata parsing (e.g. "Artist - Track Title.flac")
 *  - Safe online album artwork URL validation (HTTPS + trusted CDNs)
 *  - Music Galaxy zoom & pan viewBox math
 */

export const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.flac',
  '.ogg',
  '.oga',
  '.m4a',
  '.aac',
  '.opus',
  '.webm',
  '.aiff',
  '.aif',
  '.alac',
]);

export const COVER_IMAGE_PATTERN = /^(cover|folder|front|album|artwork|thumb|folder-art)\.(jpe?g|png|webp)$/i;

export function isSupportedAudioFile(filename: string, mimeType = ''): boolean {
  if (mimeType.toLowerCase().startsWith('audio/')) return true;
  const lower = filename.toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot < 0) return false;
  return AUDIO_EXTENSIONS.has(lower.slice(dot));
}

export function isFolderCoverImage(filename: string): boolean {
  return COVER_IMAGE_PATTERN.test(filename.trim());
}

export interface ParsedAudioMeta {
  title: string;
  artist: string;
  album: string;
  format: string;
}

/**
 * Extracts readable Track Title, Artist, Album, and audio format from a local
 * filename and optional relative folder path (e.g. "Daft Punk/Discovery/01 - One More Time.flac").
 */
export function parseAudioMetadataFromPath(filename: string, relativePath = ''): ParsedAudioMeta {
  const dot = filename.lastIndexOf('.');
  const ext = dot > 0 ? filename.slice(dot + 1).toUpperCase() : 'LOCAL';
  const rawBase = (dot > 0 ? filename.slice(0, dot) : filename)
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip leading track numbers like "01 - ", "02. ", "1 "
  const withoutTrackNo = rawBase.replace(/^\d{1,3}\s*[-._)]\s*/, '').trim();

  let artist = '';
  let title = withoutTrackNo || rawBase || 'Untitled Track';

  const dashSplit = withoutTrackNo.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2) {
    artist = dashSplit[0].trim();
    title = dashSplit.slice(1).join(' - ').trim();
  }

  // Inspect folder path segments if available
  const cleanRel = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = cleanRel.split('/').filter(Boolean);
  const folders = parts.length > 1 ? parts.slice(0, -1) : [];

  let album = 'Imported Folder';
  if (folders.length >= 2) {
    album = folders[folders.length - 1];
    if (!artist) artist = folders[folders.length - 2];
  } else if (folders.length === 1) {
    album = folders[0];
  }

  return {
    title: title || 'Untitled Track',
    artist: artist || 'Local Artist',
    album,
    format: ext.slice(0, 6) || 'LOCAL',
  };
}

export interface ExtractedLocalFile {
  file: File;
  relativePath: string;
  folderKey: string;
}

export interface FolderDropResult {
  audioFiles: ExtractedLocalFile[];
  folderCovers: Record<string, File>;
  folderNames: string[];
}

interface WebkitFileEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (success: (f: File) => void, error?: (err: unknown) => void) => void;
  createReader?: () => {
    readEntries: (success: (entries: WebkitFileEntry[]) => void, error?: (err: unknown) => void) => void;
  };
}

function readAllDirectoryEntries(entry: WebkitFileEntry): Promise<WebkitFileEntry[]> {
  return new Promise((resolve) => {
    if (!entry.createReader) {
      resolve([]);
      return;
    }
    const reader = entry.createReader();
    const collected: WebkitFileEntry[] = [];
    const readBatch = () => {
      reader.readEntries(
        (batch) => {
          if (!batch || batch.length === 0) {
            resolve(collected);
          } else {
            collected.push(...batch);
            readBatch();
          }
        },
        () => resolve(collected)
      );
    };
    readBatch();
  });
}

function readEntryFile(entry: WebkitFileEntry): Promise<File | null> {
  return new Promise((resolve) => {
    if (!entry.file) {
      resolve(null);
      return;
    }
    entry.file(
      (f) => resolve(f),
      () => resolve(null)
    );
  });
}

function getFolderKey(relPath: string): string {
  const norm = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const idx = norm.lastIndexOf('/');
  return idx > 0 ? norm.slice(0, idx) : '';
}

/**
 * Recursively extracts all audio files & optional folder cover images from a
 * drag-and-drop DataTransfer (supports dropping entire folders with nested subfolders!).
 */
export async function extractAudioFromDataTransfer(
  dataTransfer: DataTransfer,
  maxFiles = 500,
  maxDepth = 6
): Promise<FolderDropResult> {
  const audioFiles: ExtractedLocalFile[] = [];
  const folderCovers: Record<string, File> = {};
  const folderSet = new Set<string>();

  const walkEntry = async (entry: WebkitFileEntry, depth: number): Promise<void> => {
    if (depth > maxDepth || audioFiles.length >= maxFiles) return;
    if (entry.isDirectory) {
      if (entry.name) folderSet.add(entry.name);
      const children = await readAllDirectoryEntries(entry);
      children.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      for (const child of children) {
        if (audioFiles.length >= maxFiles) break;
        await walkEntry(child, depth + 1);
      }
      return;
    }
    if (entry.isFile) {
      const file = await readEntryFile(entry);
      if (!file) return;
      const rel = entry.fullPath.replace(/^\/+/, '') || file.name;
      const folderKey = getFolderKey(rel);
      if (isSupportedAudioFile(file.name, file.type)) {
        audioFiles.push({ file, relativePath: rel, folderKey });
      } else if (isFolderCoverImage(file.name) && !folderCovers[folderKey]) {
        folderCovers[folderKey] = file;
      }
    }
  };

  const items = dataTransfer.items ? Array.from(dataTransfer.items) : [];
  const entries: WebkitFileEntry[] = [];
  for (const item of items) {
    if (item.kind !== 'file') continue;
    const maybeGetEntry = (item as DataTransferItem & { webkitGetAsEntry?: () => WebkitFileEntry | null })
      .webkitGetAsEntry;
    const entry = typeof maybeGetEntry === 'function' ? maybeGetEntry.call(item) : null;
    if (entry) entries.push(entry);
  }

  if (entries.length > 0) {
    for (const entry of entries) {
      await walkEntry(entry, 0);
    }
  } else if (dataTransfer.files && dataTransfer.files.length > 0) {
    const rawFiles = Array.from(dataTransfer.files).slice(0, maxFiles);
    for (const file of rawFiles) {
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const folderKey = getFolderKey(rel);
      if (folderKey) folderSet.add(folderKey.split('/')[0]);
      if (isSupportedAudioFile(file.name, file.type)) {
        audioFiles.push({ file, relativePath: rel, folderKey });
      } else if (isFolderCoverImage(file.name) && !folderCovers[folderKey]) {
        folderCovers[folderKey] = file;
      }
    }
  }

  return {
    audioFiles,
    folderCovers,
    folderNames: Array.from(folderSet),
  };
}

/**
 * Extracts audio files and folder artwork from a standard <input type="file"> or
 * <input type="file" webkitdirectory> FileList.
 */
export function extractAudioFromFileList(files: FileList, maxFiles = 500): FolderDropResult {
  const audioFiles: ExtractedLocalFile[] = [];
  const folderCovers: Record<string, File> = {};
  const folderSet = new Set<string>();

  const list = Array.from(files)
    .slice(0, maxFiles)
    .sort((a, b) => {
      const pa = (a as File & { webkitRelativePath?: string }).webkitRelativePath || a.name;
      const pb = (b as File & { webkitRelativePath?: string }).webkitRelativePath || b.name;
      return pa.localeCompare(pb, undefined, { numeric: true });
    });

  for (const file of list) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const folderKey = getFolderKey(rel);
    if (folderKey) folderSet.add(folderKey.split('/')[0]);
    if (isSupportedAudioFile(file.name, file.type)) {
      audioFiles.push({ file, relativePath: rel, folderKey });
    } else if (isFolderCoverImage(file.name) && !folderCovers[folderKey]) {
      folderCovers[folderKey] = file;
    }
  }

  return {
    audioFiles,
    folderCovers,
    folderNames: Array.from(folderSet),
  };
}

/* ============================================================================
   Trusted Cover Art URL validation (blocks unsafe schemes & non-allowlisted hosts)
   ============================================================================ */
const ALLOWED_ARTWORK_HOST_SUFFIXES = [
  '.mzstatic.com',
  'coverartarchive.org',
  '.coverartarchive.org',
  '.archive.org',
];

export function isAllowedArtworkUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_ARTWORK_HOST_SUFFIXES.some(
      (suffix) => (suffix.startsWith('.') ? host.endsWith(suffix) : host === suffix)
    );
  } catch {
    return false;
  }
}

export function upgradeItunesArtworkUrl(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const upgraded = rawUrl.replace(/\/\d+x\d+bb\./i, '/600x600bb.');
  return isAllowedArtworkUrl(upgraded) ? upgraded : null;
}

/* ============================================================================
   Music Galaxy Zoom & Pan ViewBox Math (pure, unit-testable)
   ============================================================================ */
export const GALAXY_BASE_WIDTH = 840;
export const GALAXY_BASE_HEIGHT = 460;
export const GALAXY_MIN_ZOOM = 0.6;
export const GALAXY_MAX_ZOOM = 3.5;

export interface GalaxyViewport {
  zoom: number;
  panX: number; // Offset in galaxy SVG units
  panY: number;
}

export function clampGalaxyZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.max(GALAXY_MIN_ZOOM, Math.min(GALAXY_MAX_ZOOM, Math.round(zoom * 100) / 100));
}

export function computeGalaxyViewBox(vp: GalaxyViewport): {
  x: number;
  y: number;
  width: number;
  height: number;
  viewBox: string;
} {
  const z = clampGalaxyZoom(vp.zoom);
  const width = GALAXY_BASE_WIDTH / z;
  const height = GALAXY_BASE_HEIGHT / z;
  const maxPanX = Math.max(0, (GALAXY_BASE_WIDTH - width) / 2 + 120);
  const maxPanY = Math.max(0, (GALAXY_BASE_HEIGHT - height) / 2 + 80);
  const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, vp.panX));
  const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, vp.panY));
  const x = (GALAXY_BASE_WIDTH - width) / 2 + clampedPanX;
  const y = (GALAXY_BASE_HEIGHT - height) / 2 + clampedPanY;
  return {
    x,
    y,
    width,
    height,
    viewBox: `${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)}`,
  };
}

/**
 * Cycles cleanly to the next preset VU meter color hex when the user clicks the VU meter.
 */
export function getNextVuColor(currentHex: string, presets: ReadonlyArray<{ hex: string; name: string }>): {
  hex: string;
  name: string;
} {
  if (presets.length === 0) return { hex: '#f59e0b', name: 'Vintage Amber' };
  const idx = presets.findIndex((p) => p.hex.toLowerCase() === currentHex.toLowerCase());
  return presets[(idx + 1) % presets.length];
}
