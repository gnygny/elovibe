import 'dotenv/config';
import { execFile } from 'child_process';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import { GoogleGenAI } from '@google/genai';
import {
  buildFfmpegTranscodeArgs,
  getRecordingDimensions,
  type RecordingAspect,
  type RecordingCodec,
  type RecordingResolution,
  type VideoCapabilities,
} from './src/core/movieRecorder.ts';
import {
  THREE_SOURCE_REPO,
  isThreeUpgradeAvailable,
  parseThreeRevision,
  revisionToSemver,
} from './src/core/threeRuntime.ts';
import { isAllowedArtworkUrl, upgradeItunesArtworkUrl } from './src/core/mediaImport.ts';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_ASPECTS = new Set<RecordingAspect>(['1:1', '16:9', '9:16']);
const ALLOWED_RESOLUTIONS = new Set<RecordingResolution>(['720p', '1080p', '4k']);
const ALLOWED_CODECS = new Set<RecordingCodec>(['mp4', 'av1']);
const THREE_GITHUB_LATEST_API = 'https://api.github.com/repos/mrdoob/three.js/releases/latest';
const ITUNES_SEARCH_API = 'https://itunes.apple.com/search';
const MUSICBRAINZ_RELEASE_API = 'https://musicbrainz.org/ws/2/release/';

let cachedVideoCaps: VideoCapabilities | null = null;

async function detectVideoCapabilities(): Promise<VideoCapabilities> {
  if (cachedVideoCaps) return cachedVideoCaps;
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-hide_banner', '-encoders'], {
      timeout: 5000,
      maxBuffer: 2 * 1024 * 1024,
    });
    const hasX264 = /\blibx264\b/.test(stdout);
    const hasSvtAv1 = /\blibsvtav1\b/.test(stdout);
    const hasAomAv1 = /\blibaom-av1\b/.test(stdout);
    cachedVideoCaps = {
      ffmpegInstalled: true,
      supportsMp4: hasX264,
      supportsAv1: hasSvtAv1 || hasAomAv1,
      h264Encoder: hasX264 ? 'libx264' : null,
      av1Encoder: hasSvtAv1 ? 'libsvtav1' : hasAomAv1 ? 'libaom-av1' : null,
    };
  } catch {
    cachedVideoCaps = {
      ffmpegInstalled: false,
      supportsMp4: false,
      supportsAv1: false,
      h264Encoder: null,
      av1Encoder: null,
    };
  }
  return cachedVideoCaps;
}

async function readInstalledThreeVersion(): Promise<{ version: string; revision: number }> {
  try {
    const pkgPath = path.resolve(__dirname, 'node_modules', 'three', 'package.json');
    const raw = await fs.readFile(pkgPath, 'utf8');
    const parsed = JSON.parse(raw) as { version?: string };
    const version = typeof parsed.version === 'string' ? parsed.version : '0.188.0';
    const revision = parseThreeRevision(version) ?? 188;
    return { version, revision };
  } catch {
    return { version: '0.188.0', revision: 188 };
  }
}

async function fetchLatestMrdoobThreeRelease(): Promise<{ tag: string; revision: number; semver: string } | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(THREE_GITHUB_LATEST_API, {
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'elovibe-music-player',
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { tag_name?: string };
    const tag = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    const revision = parseThreeRevision(tag);
    if (!revision) return null;
    return { tag, revision, semver: revisionToSemver(revision) };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'elovibe',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    });
  });

  // Movie Recorder: detect local ffmpeg MP4 (H.264) & AV1 capabilities
  app.get('/api/video/capabilities', async (_req, res) => {
    const caps = await detectVideoCapabilities();
    res.json(caps);
  });

  // Movie Recorder: transcode captured canvas + audio stream to exact 720p/1080p/4K MP4 or AV1 via ffmpeg
  app.post(
    '/api/video/transcode',
    express.raw({ type: ['video/*', 'application/octet-stream'], limit: '150mb' }),
    async (req, res) => {
      const caps = await detectVideoCapabilities();
      if (!caps.ffmpegInstalled) {
        res.status(503).json({ error: 'ffmpeg is not installed on this system.' });
        return;
      }

      const aspect = String(req.query.aspect || '16:9') as RecordingAspect;
      const resolution = String(req.query.resolution || '1080p') as RecordingResolution;
      const codec = String(req.query.codec || 'mp4') as RecordingCodec;

      if (!ALLOWED_ASPECTS.has(aspect) || !ALLOWED_RESOLUTIONS.has(resolution) || !ALLOWED_CODECS.has(codec)) {
        res.status(400).json({ error: 'Invalid recording aspect, resolution, or codec parameter.' });
        return;
      }

      if (codec === 'av1' && !caps.supportsAv1) {
        res.status(400).json({ error: 'AV1 encoder is not available in the installed ffmpeg build.' });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Empty video payload.' });
        return;
      }

      const tmpRoot = path.resolve(os.tmpdir());
      const jobId = crypto.randomBytes(12).toString('hex');
      const inputPath = path.resolve(tmpRoot, `elovibe-in-${jobId}.webm`);
      const outputPath = path.resolve(tmpRoot, `elovibe-out-${jobId}.mp4`);

      // Strict path containment verification inside os.tmpdir()
      if (!inputPath.startsWith(tmpRoot + path.sep) || !outputPath.startsWith(tmpRoot + path.sep)) {
        res.status(400).json({ error: 'Invalid temporary file path.' });
        return;
      }

      try {
        await fs.writeFile(inputPath, req.body);
        const dims = getRecordingDimensions(aspect, resolution);
        const av1Enc = caps.av1Encoder === 'libsvtav1' ? 'libsvtav1' : 'libaom-av1';
        const args = buildFfmpegTranscodeArgs(inputPath, outputPath, codec, dims.width, dims.height, av1Enc);

        await execFileAsync('ffmpeg', args, {
          timeout: 180_000,
          maxBuffer: 4 * 1024 * 1024,
        });

        const outputBuffer = await fs.readFile(outputPath);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="elovibe-${aspect.replace(':', 'x')}-${resolution}-${codec}.mp4"`
        );
        res.send(outputBuffer);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'ffmpeg transcode failed';
        res.status(500).json({ error: msg.slice(0, 240) });
      } finally {
        await fs.unlink(inputPath).catch(() => {});
        await fs.unlink(outputPath).catch(() => {});
      }
    }
  );

  // Three.js (https://github.com/mrdoob/three.js/) local version & optional remote startup update check
  app.get('/api/threejs/status', async (req, res) => {
    const installed = await readInstalledThreeVersion();
    const checkRemote = req.query.checkRemote === '1' || req.query.checkRemote === 'true';
    const checkedAt = new Date().toISOString();

    if (!checkRemote) {
      res.json({
        installedVersion: installed.version,
        installedRevision: installed.revision,
        latestVersion: null,
        latestTag: null,
        latestRevision: null,
        updateAvailable: false,
        sourceRepo: THREE_SOURCE_REPO,
        checkedRemote: false,
        message: `Local Three.js r${installed.revision} (${installed.version}) active offline.`,
        checkedAt,
      });
      return;
    }

    const latest = await fetchLatestMrdoobThreeRelease();
    if (!latest) {
      res.json({
        installedVersion: installed.version,
        installedRevision: installed.revision,
        latestVersion: null,
        latestTag: null,
        latestRevision: null,
        updateAvailable: false,
        sourceRepo: THREE_SOURCE_REPO,
        checkedRemote: true,
        message: `Running Three.js r${installed.revision} (${installed.version}); GitHub release check unreachable.`,
        checkedAt,
      });
      return;
    }

    const updateAvailable = isThreeUpgradeAvailable(installed.version, latest.tag);
    res.json({
      installedVersion: installed.version,
      installedRevision: installed.revision,
      latestVersion: latest.semver,
      latestTag: latest.tag,
      latestRevision: latest.revision,
      updateAvailable,
      sourceRepo: THREE_SOURCE_REPO,
      checkedRemote: true,
      message: updateAvailable
        ? `Upgrade available: Three.js ${latest.tag} (${latest.semver}) on mrdoob/three.js.`
        : `Three.js r${installed.revision} (${installed.version}) is up to date with mrdoob/three.js (${latest.tag}).`,
      checkedAt,
    });
  });

  // Three.js upgrade handler (only upgrades when mrdoob/three.js has a strictly newer release)
  app.post('/api/threejs/upgrade', async (_req, res) => {
    const installed = await readInstalledThreeVersion();
    const latest = await fetchLatestMrdoobThreeRelease();
    const checkedAt = new Date().toISOString();

    if (!latest) {
      res.status(503).json({
        installedVersion: installed.version,
        installedRevision: installed.revision,
        latestVersion: null,
        latestTag: null,
        latestRevision: null,
        updateAvailable: false,
        upgraded: false,
        sourceRepo: THREE_SOURCE_REPO,
        checkedRemote: true,
        message: 'Could not reach github.com/mrdoob/three.js to check for upgrades.',
        checkedAt,
      });
      return;
    }

    if (!isThreeUpgradeAvailable(installed.version, latest.tag)) {
      res.json({
        installedVersion: installed.version,
        installedRevision: installed.revision,
        latestVersion: latest.semver,
        latestTag: latest.tag,
        latestRevision: latest.revision,
        updateAvailable: false,
        upgraded: false,
        sourceRepo: THREE_SOURCE_REPO,
        checkedRemote: true,
        message: `Three.js r${installed.revision} (${installed.version}) is already the latest mrdoob/three.js release.`,
        checkedAt,
      });
      return;
    }

    if (!/^0\.\d{3}\.0$/.test(latest.semver)) {
      res.status(400).json({ error: 'Unexpected Three.js release version format.' });
      return;
    }

    try {
      await execFileAsync('npm', ['install', '--no-audit', '--no-fund', `three@${latest.semver}`], {
        cwd: __dirname,
        timeout: 90_000,
        maxBuffer: 4 * 1024 * 1024,
      });
      const updated = await readInstalledThreeVersion();
      res.json({
        installedVersion: updated.version,
        installedRevision: updated.revision,
        latestVersion: latest.semver,
        latestTag: latest.tag,
        latestRevision: latest.revision,
        updateAvailable: false,
        upgraded: true,
        sourceRepo: THREE_SOURCE_REPO,
        checkedRemote: true,
        message: `Upgraded Three.js to r${updated.revision} (${updated.version}) from mrdoob/three.js.`,
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message.slice(0, 240) : 'Three.js upgrade failed',
      });
    }
  });

  // Optional online feature: Search real album cover art via iTunes Search API + MusicBrainz/Cover Art Archive fallback
  app.get('/api/artwork/search', async (req, res) => {
    const cleanParam = (val: unknown) =>
      typeof val === 'string'
        ? val
            .replace(/[\r\n\t]+/g, ' ')
            .trim()
            .slice(0, 120)
        : '';

    const title = cleanParam(req.query.title);
    const artist = cleanParam(req.query.artist);
    const album = cleanParam(req.query.album);

    const isGenericArtist = /^local(\s+audio\s+file|\s+artist)?$/i.test(artist);
    const isGenericAlbum = /^imported\s+folder$/i.test(album);

    const parts = [
      !isGenericArtist ? artist : '',
      title,
      !isGenericAlbum && album && album.toLowerCase() !== title.toLowerCase() ? album : '',
    ].filter(Boolean);

    const queryText = parts.join(' ').trim();
    if (!queryText) {
      res.status(400).json({ found: false, error: 'Provide a track title, artist, or album to search.' });
      return;
    }

    const fetchWithTimeout = async (url: string, headers: Record<string, string>) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        return await fetch(url, { signal: controller.signal, headers });
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      // 1. Primary: Apple iTunes Search API (fast, high-res 600x600 HTTPS covers, no key required)
      const itunesUrl = new URL(ITUNES_SEARCH_API);
      itunesUrl.searchParams.set('term', queryText);
      itunesUrl.searchParams.set('media', 'music');
      itunesUrl.searchParams.set('entity', 'song,album');
      itunesUrl.searchParams.set('limit', '5');

      const itunesResp = await fetchWithTimeout(itunesUrl.toString(), {
        Accept: 'application/json',
        'User-Agent': 'ElovibeMusicPlayer/1.0',
      });

      if (itunesResp.ok) {
        const data = (await itunesResp.json()) as {
          results?: Array<{
            artworkUrl100?: string;
            artworkUrl60?: string;
            artistName?: string;
            collectionName?: string;
            trackName?: string;
          }>;
        };
        const match = (data.results ?? []).find((r) => Boolean(r.artworkUrl100 || r.artworkUrl60));
        if (match) {
          const candidate = upgradeItunesArtworkUrl(match.artworkUrl100 || match.artworkUrl60 || '');
          if (candidate) {
            res.json({
              found: true,
              coverUrl: candidate,
              source: 'iTunes',
              matchedArtist: match.artistName ?? artist,
              matchedAlbum: match.collectionName ?? album,
              matchedTitle: match.trackName ?? title,
            });
            return;
          }
        }
      }

      // 2. Fallback: MusicBrainz + Cover Art Archive
      const mbUrl = new URL(MUSICBRAINZ_RELEASE_API);
      mbUrl.searchParams.set('query', queryText);
      mbUrl.searchParams.set('fmt', 'json');
      mbUrl.searchParams.set('limit', '3');

      const mbResp = await fetchWithTimeout(mbUrl.toString(), {
        Accept: 'application/json',
        'User-Agent': 'ElovibeMusicPlayer/1.0 (https://elovibe.local)',
      });

      if (mbResp.ok) {
        const mbData = (await mbResp.json()) as { releases?: Array<{ id?: string; title?: string }> };
        for (const rel of mbData.releases ?? []) {
          if (!rel.id || !/^[0-9a-f-]{36}$/i.test(rel.id)) continue;
          const caaUrl = `https://coverartarchive.org/release/${rel.id}/front-500`;
          if (!isAllowedArtworkUrl(caaUrl)) continue;
          const headResp = await fetchWithTimeout(caaUrl, { 'User-Agent': 'ElovibeMusicPlayer/1.0' }).catch(() => null);
          if (headResp && headResp.ok && isAllowedArtworkUrl(headResp.url)) {
            res.json({
              found: true,
              coverUrl: headResp.url,
              source: 'Cover Art Archive',
              matchedAlbum: rel.title ?? album,
            });
            return;
          }
        }
      }

      res.json({ found: false, coverUrl: null, source: null });
    } catch {
      res.json({ found: false, coverUrl: null, source: null, message: 'Cover search timed out or offline.' });
    }
  });

  // Optional online feature: Soundtrack a Memory via Gemini (only invoked when user enables Online Mode in Settings)
  app.post('/api/gemini/soundtrack', async (req, res) => {
    try {
      const { memory, catalogSummary } = req.body as {
        memory?: string;
        catalogSummary?: Array<{ id: string; title: string; artist: string; genre: string; mood: string; energy: number; bpm: number }>;
      };
      if (!memory || typeof memory !== 'string' || !memory.trim()) {
        res.status(400).json({ error: 'Please describe a memory, moment, or scene.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server. Switch to Offline Local Mode or configure GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const tracksText = (catalogSummary ?? [])
        .map((t) => `${t.id}: "${t.title}" by ${t.artist} (${t.genre}, ${t.mood}, energy ${t.energy}, ${t.bpm} BPM)`)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a thoughtful music curator designing a 3-act soundtrack (Beginning, Middle, Ending) strictly from the provided track catalog. Return crisp JSON matching the schema. Clearly explain why each track fits its act.',
        input: `Memory / Scene: "${memory.trim()}"\n\nAvailable local catalog:\n${tracksText}\n\nSelect 4 to 6 track IDs from the catalog above forming a cohesive narrative arc.`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              playlistTitle: { type: 'string' },
              weatherReport: { type: 'string' },
              arcSummary: { type: 'string' },
              acts: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    actName: { type: 'string' },
                    trackId: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['actName', 'trackId', 'reason'],
                },
              },
            },
            required: ['playlistTitle', 'weatherReport', 'arcSummary', 'acts'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json({ source: 'gemini', ...parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected Gemini API error';
      res.status(500).json({ error: message });
    }
  });

  // Optional online feature: Gemini Scene Generation for music-reactive visualizer style
  app.post('/api/gemini/scene', async (req, res) => {
    try {
      const { prompt, currentTrack, availableEffects } = req.body as {
        prompt?: string;
        currentTrack?: { title: string; artist: string; genre: string; mood: string };
        availableEffects?: Array<{ id: string; name: string; category: string }>;
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Please describe a visual scene or mood.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server. Switch to Offline Local Mode or configure GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const effectsList = (availableEffects ?? []).slice(0, 50).map((e) => `${e.id} (${e.name} - ${e.category})`).join(', ');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You design music-inspired reactive visualizer styles. Keep scenes explicitly music-inspired (never pretending to be official album art). Pick a matching effectId from the provided list, three harmonious hex colors, and 0-100 values for softVivid, organicGeometric, and stillKinetic.',
        input: `Visual theme prompt: "${prompt.trim()}"\nTrack context: ${currentTrack ? `${currentTrack.title} by ${currentTrack.artist} (${currentTrack.genre}, ${currentTrack.mood})` : 'General listening'}\nAvailable effects: ${effectsList}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              sceneName: { type: 'string' },
              description: { type: 'string' },
              effectId: { type: 'string' },
              primaryColor: { type: 'string' },
              secondaryColor: { type: 'string' },
              backgroundColor: { type: 'string' },
              softVivid: { type: 'number' },
              organicGeometric: { type: 'number' },
              stillKinetic: { type: 'number' },
            },
            required: [
              'sceneName',
              'description',
              'effectId',
              'primaryColor',
              'secondaryColor',
              'backgroundColor',
              'softVivid',
              'organicGeometric',
              'stillKinetic',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json({ source: 'gemini', ...parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected Gemini API error';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Elovibe server listening on http://localhost:${PORT}`);
  });
}

startServer();
