import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOG } from './catalog';
import { THEMES, buildAdaptiveThemeFromCover, getThemeById } from './themes';
import { VISUAL_EFFECTS, resolveTimelineEffects } from './visualEffects';
import {
  applyDirectorsCutArc,
  applySafeBoundaries,
  blendTwoWorlds,
  buildLocalAiDjMix,
  explainTrackBridge,
  generatePlaylistWeatherReport,
  naturalLanguageSearch,
  organizeSmartQueue,
  translateGroupTaste,
} from './aiEngine';
import { DEFAULT_TASTE_PROFILE } from './storage';

test('catalog, themes, and visual effects meet exact feature counts', () => {
  assert.ok(INITIAL_CATALOG.length >= 24, 'Catalog should have at least 24 offline tracks');
  assert.equal(THEMES.length, 50, 'Must provide exactly 50 custom themes');
  assert.equal(VISUAL_EFFECTS.length, 50, 'Must provide exactly 50 music-reactive background effects');

  const uniqueThemeIds = new Set(THEMES.map((t) => t.id));
  assert.equal(uniqueThemeIds.size, 50);

  const uniqueFxIds = new Set(VISUAL_EFFECTS.map((e) => e.id));
  assert.equal(uniqueFxIds.size, 50);
});

test('adaptive album theme overrides accent cleanly', () => {
  const base = getThemeById('astra-obsidian');
  const adaptive = buildAdaptiveThemeFromCover(base, ['#111111', '#222222', '#ff5500']);
  assert.equal(adaptive.vars['--accent'], '#ff5500');
  assert.equal(adaptive.vars['--oled-fg'], '#ff5500');
});

test('local AI DJ respects "no lyrics" and upbeat rainy-night drive intent', () => {
  const res = buildLocalAiDjMix(
    INITIAL_CATALOG,
    'something upbeat for a rainy-night drive, but no lyrics',
    { chillIntense: 75, familiarSurprising: 40, backgroundFocus: 65 },
    DEFAULT_TASTE_PROFILE,
    6
  );

  assert.equal(res.tracks.length, 6);
  for (const track of res.tracks) {
    assert.equal(track.hasLyrics, false, `Expected instrumental track, got ${track.title}`);
    assert.ok(res.whyNotes[track.id]?.length > 10, 'Every track must have a Why this song note');
  }
  assert.ok(res.weatherReport.length > 10);
});

test('natural language search finds warm summer mellow guitar track', () => {
  const results = naturalLanguageSearch(
    INITIAL_CATALOG,
    'the mellow guitar track from that road-trip playlist warm summer evening',
    DEFAULT_TASTE_PROFILE
  );
  assert.ok(results.length > 0);
  assert.equal(results[0].track.id, 'trk-02');
});

test('safe boundaries exclude explicit tracks, blocked artists, and loud tracks', () => {
  const filtered = applySafeBoundaries(INITIAL_CATALOG, {
    ...DEFAULT_TASTE_PROFILE,
    noExplicit: true,
    maxLoudnessDb: -8,
    excludedArtists: ['Kaito Vance'],
  });
  assert.ok(filtered.every((t) => !t.explicit));
  assert.ok(filtered.every((t) => t.loudnessDb <= -8));
  assert.ok(filtered.every((t) => t.artist !== 'Kaito Vance'));
});

test('blend two worlds creates a progressive transition between jazz club and space adventure', () => {
  const blend = blendTwoWorlds(
    INITIAL_CATALOG,
    'jazz club',
    'space adventure',
    DEFAULT_TASTE_PROFILE,
    6
  );
  assert.equal(blend.tracks.length, 6);
  const firstNote = blend.whyNotes[blend.tracks[0].id];
  const lastNote = blend.whyNotes[blend.tracks[5].id];
  assert.ok(firstNote.includes('100% "jazz club"'));
  assert.ok(lastNote.includes('100% "space adventure"'));
});

test('directors cut slow-build sorts ascending by energy', () => {
  const sample = INITIAL_CATALOG.slice(0, 6);
  const built = applyDirectorsCutArc(sample, 'slow-build');
  for (let i = 1; i < built.length; i++) {
    assert.ok(built[i].energy >= built[i - 1].energy);
  }
});

test('smart queue save_rest splits upcoming tracks cleanly and anti_repeat diversifies', () => {
  const queue = INITIAL_CATALOG.slice(0, 8);
  const saved = organizeSmartQueue(queue, 1, 'save_rest', INITIAL_CATALOG, DEFAULT_TASTE_PROFILE);
  assert.equal(saved.nextQueue.length, 2);
  assert.equal(saved.savedForLater?.length, 6);

  const dupQueue = [INITIAL_CATALOG[0], INITIAL_CATALOG[0], INITIAL_CATALOG[1], INITIAL_CATALOG[1]];
  const div = organizeSmartQueue(dupQueue, 0, 'anti_repeat', INITIAL_CATALOG, DEFAULT_TASTE_PROFILE);
  assert.notEqual(div.nextQueue[1].artist, div.nextQueue[0].artist);
});

test('group taste translator and song bridges produce valid outputs', () => {
  const groupMix = translateGroupTaste(
    INITIAL_CATALOG,
    [
      { id: 'u1', name: 'Alex', favoriteGenres: ['Jazz', 'Acoustic'], energyPref: 42, acousticPref: 80 },
      { id: 'u2', name: 'Sam', favoriteGenres: ['Electronic', 'Synthwave'], energyPref: 78, acousticPref: 20 },
    ],
    DEFAULT_TASTE_PROFILE
  );
  assert.equal(groupMix.tracks.length, 6);
  assert.ok(generatePlaylistWeatherReport(groupMix.tracks).length > 10);

  const bridge = explainTrackBridge(INITIAL_CATALOG[0], INITIAL_CATALOG[3]);
  assert.ok(bridge.compatibility >= 25 && bridge.compatibility <= 99);
  assert.ok(bridge.summary.includes(INITIAL_CATALOG[0].title));
});

test('timeline mixer resolves overlapping background effects smoothly', () => {
  const clips = [
    { id: 'c1', effectId: 'fx-01', startPct: 0, endPct: 50, opacity: 1 },
    { id: 'c2', effectId: 'fx-02', startPct: 40, endPct: 100, opacity: 1 },
  ];
  const overlap = resolveTimelineEffects(45, clips, 'fx-01');
  assert.equal(overlap.length, 2);
  assert.equal(overlap[0].effectId, 'fx-01');
  assert.equal(overlap[1].effectId, 'fx-02');
});

import {
  AAA_3D_WORLDS,
  getPerformanceBudget,
  getWorld3DById,
  reorderList,
  repositionClip,
  stepVuBallistics,
} from './worlds3d';

test('20 AAA 3D worlds catalog is complete, unique, and physically configured', () => {
  assert.equal(AAA_3D_WORLDS.length, 20, 'Must provide exactly 20 AAA 3D generative worlds');
  const ids = new Set(AAA_3D_WORLDS.map((w) => w.id));
  assert.equal(ids.size, 20);
  const archetypes = new Set(AAA_3D_WORLDS.map((w) => w.archetype));
  assert.equal(archetypes.size, 20, 'Each 3D world must have a unique architectural archetype');
  assert.equal(getWorld3DById('world-05').name, 'Neon Rain Megacity');
  assert.equal(getWorld3DById('missing-id').id, 'world-01');
});

test('analog VU needle ballistics converge smoothly and track peak hold', () => {
  let state = { position: 0, velocity: 0, peakHold: 0, peakHoldFrames: 0 };
  for (let i = 0; i < 45; i++) {
    state = stepVuBallistics(state, 0.85, 0.016);
  }
  assert.ok(state.position > 0.72 && state.position <= 1.08, `Needle should settle near target, got ${state.position}`);
  assert.ok(state.peakHold >= 0.85, 'Peak marker should capture transient peak');

  // Drop input to zero and step past hold window -> needle falls back toward 0
  for (let i = 0; i < 90; i++) {
    state = stepVuBallistics(state, 0, 0.016);
  }
  assert.ok(state.position < 0.05, `Needle should return near rest, got ${state.position}`);
  assert.ok(state.peakHold < 0.85, 'Peak hold should decay after hold window expires');
});

test('drag-and-drop reorderList and timeline repositionClip maintain bounds and immutability', () => {
  const src = ['a', 'b', 'c', 'd'];
  const moved = reorderList(src, 0, 2);
  assert.deepEqual(moved, ['b', 'c', 'a', 'd']);
  assert.deepEqual(src, ['a', 'b', 'c', 'd'], 'Original array must remain unchanged');

  const clipA = { id: 'c1', effectId: 'fx-01', startPct: 20, endPct: 50, opacity: 0.9 };
  const shifted = repositionClip(clipA, 15);
  assert.equal(shifted.startPct, 35);
  assert.equal(shifted.endPct, 65);

  const clipHigh = { id: 'c2', effectId: 'fx-01', startPct: 70, endPct: 95, opacity: 0.9 };
  const clampedHigh = repositionClip(clipHigh, 25);
  assert.equal(clampedHigh.startPct, 75);
  assert.equal(clampedHigh.endPct, 100);

  const clipLow = { id: 'c3', effectId: 'fx-01', startPct: 10, endPct: 35, opacity: 0.9 };
  const clampedLow = repositionClip(clipLow, -30);
  assert.equal(clampedLow.startPct, 0);
  assert.equal(clampedLow.endPct, 25);
});

test('CPU/GPU performance budget scales safely across Eco, Balanced, Ultra, and software GL', () => {
  const eco = getPerformanceBudget('eco', false, false);
  const balanced = getPerformanceBudget('balanced', false, false);
  const ultra = getPerformanceBudget('ultra', false, false);
  const sw = getPerformanceBudget('ultra', true, false);

  assert.ok(eco.maxDpr <= balanced.maxDpr && balanced.maxDpr <= ultra.maxDpr);
  assert.ok(eco.instanceScale < balanced.instanceScale && balanced.instanceScale <= ultra.instanceScale);
  assert.equal(eco.enableShadows, false);
  assert.equal(ultra.enableShadows, true);
  assert.equal(sw.enableShadows, false, 'Software WebGL must disable expensive shadow maps');
  assert.equal(sw.maxDpr, 1, 'Software WebGL must cap DPR to 1');
});

import {
  buildFfmpegTranscodeArgs,
  buildRecordingFilename,
  computeCoverCropRect,
  getRecordingDimensions,
} from './movieRecorder';
import {
  isThreeUpgradeAvailable,
  parseThreeRevision,
  revisionToSemver,
} from './threeRuntime';

test('Movie Recorder dimensions cover all 1:1, 16:9, and 9:16 formats at 720p, 1080p, and 4K', () => {
  assert.deepEqual(getRecordingDimensions('16:9', '720p'), { width: 1280, height: 720, aspect: '16:9', resolution: '720p', label: '1280×720' });
  assert.deepEqual(getRecordingDimensions('16:9', '1080p'), { width: 1920, height: 1080, aspect: '16:9', resolution: '1080p', label: '1920×1080' });
  assert.deepEqual(getRecordingDimensions('16:9', '4k'), { width: 3840, height: 2160, aspect: '16:9', resolution: '4k', label: '3840×2160' });

  assert.deepEqual(getRecordingDimensions('9:16', '720p'), { width: 720, height: 1280, aspect: '9:16', resolution: '720p', label: '720×1280' });
  assert.deepEqual(getRecordingDimensions('9:16', '1080p'), { width: 1080, height: 1920, aspect: '9:16', resolution: '1080p', label: '1080×1920' });
  assert.deepEqual(getRecordingDimensions('9:16', '4k'), { width: 2160, height: 3840, aspect: '9:16', resolution: '4k', label: '2160×3840' });

  assert.deepEqual(getRecordingDimensions('1:1', '720p'), { width: 720, height: 720, aspect: '1:1', resolution: '720p', label: '720×720' });
  assert.deepEqual(getRecordingDimensions('1:1', '1080p'), { width: 1080, height: 1080, aspect: '1:1', resolution: '1080p', label: '1080×1080' });
  assert.deepEqual(getRecordingDimensions('1:1', '4k'), { width: 2160, height: 2160, aspect: '1:1', resolution: '4k', label: '2160×2160' });
});

test('Movie Recorder cover-crop and allowlisted ffmpeg MP4/AV1 arguments are valid', () => {
  const cropSquare = computeCoverCropRect(1600, 900, 1080, 1080);
  assert.equal(Math.round(cropSquare.sw), 900);
  assert.equal(Math.round(cropSquare.sx), 350);

  const mp4Args = buildFfmpegTranscodeArgs('/tmp/in.webm', '/tmp/out.mp4', 'mp4', 1920, 1080);
  assert.ok(mp4Args.includes('libx264'));
  assert.ok(mp4Args.includes('aac'));
  assert.ok(mp4Args.includes('+faststart'));

  const av1Args = buildFfmpegTranscodeArgs('/tmp/in.webm', '/tmp/out.mp4', 'av1', 3840, 2160, 'libaom-av1');
  assert.ok(av1Args.includes('libaom-av1'));
  assert.ok(av1Args.includes('scale=3840:2160:force_original_aspect_ratio=increase,crop=3840:2160,setsar=1'));

  assert.equal(buildRecordingFilename('9:16', '4k', 'av1'), 'elovibe-9x16-4k-av1.mp4');
});

test('Three.js mrdoob/three.js revision parsing and upgrade comparison', () => {
  assert.equal(parseThreeRevision('r188'), 188);
  assert.equal(parseThreeRevision('0.188.0'), 188);
  assert.equal(parseThreeRevision('invalid'), null);
  assert.equal(revisionToSemver(189), '0.189.0');

  assert.equal(isThreeUpgradeAvailable('0.188.0', 'r189'), true);
  assert.equal(isThreeUpgradeAvailable('0.188.0', 'r188'), false);
  assert.equal(isThreeUpgradeAvailable('0.188.0', 'r187'), false);
});

import {
  clampGalaxyZoom,
  computeGalaxyViewBox,
  getNextVuColor,
  isAllowedArtworkUrl,
  isFolderCoverImage,
  isSupportedAudioFile,
  parseAudioMetadataFromPath,
  upgradeItunesArtworkUrl,
} from './mediaImport';

test('folder import detects audio files, cover images, and parses nested folder metadata', () => {
  assert.equal(isSupportedAudioFile('01 - One More Time.flac'), true);
  assert.equal(isSupportedAudioFile('track.m4a'), true);
  assert.equal(isSupportedAudioFile('unknown.bin', 'audio/mpeg'), true);
  assert.equal(isSupportedAudioFile('notes.txt'), false);

  assert.equal(isFolderCoverImage('cover.jpg'), true);
  assert.equal(isFolderCoverImage('Folder.PNG'), true);
  assert.equal(isFolderCoverImage('front.webp'), true);
  assert.equal(isFolderCoverImage('readme.txt'), false);

  const nested = parseAudioMetadataFromPath('01 - One More Time.flac', 'Daft Punk/Discovery/01 - One More Time.flac');
  assert.equal(nested.artist, 'Daft Punk');
  assert.equal(nested.album, 'Discovery');
  assert.equal(nested.title, 'One More Time');
  assert.equal(nested.format, 'FLAC');

  const dashNamed = parseAudioMetadataFromPath('03. Muse - Uprising.mp3', 'Rock Collection/03. Muse - Uprising.mp3');
  assert.equal(dashNamed.artist, 'Muse');
  assert.equal(dashNamed.title, 'Uprising');
  assert.equal(dashNamed.album, 'Rock Collection');
  assert.equal(dashNamed.format, 'MP3');
});

test('online album artwork validation allows only trusted HTTPS cover art hosts', () => {
  const upgraded = upgradeItunesArtworkUrl('https://is1-ssl.mzstatic.com/image/thumb/Music/v4/ab/cd/100x100bb.jpg');
  assert.equal(upgraded, 'https://is1-ssl.mzstatic.com/image/thumb/Music/v4/ab/cd/600x600bb.jpg');

  assert.equal(isAllowedArtworkUrl('https://coverartarchive.org/release/1234/front-500'), true);
  assert.equal(isAllowedArtworkUrl('https://ia800100.us.archive.org/12/items/mbid/cover.jpg'), true);

  assert.equal(isAllowedArtworkUrl('http://is1-ssl.mzstatic.com/image/600x600bb.jpg'), false);
  assert.equal(isAllowedArtworkUrl('https://169.254.169.254/latest/meta-data'), false);
  assert.equal(isAllowedArtworkUrl('https://evil.example.com/mzstatic.com/cover.jpg'), false);
  assert.equal(isAllowedArtworkUrl('javascript:alert(1)'), false);
});

test('Music Galaxy zoom/pan viewBox and VU color cycling behave predictably', () => {
  assert.equal(clampGalaxyZoom(0.1), 0.6);
  assert.equal(clampGalaxyZoom(9.9), 3.5);
  assert.equal(clampGalaxyZoom(NaN), 1);

  const base = computeGalaxyViewBox({ zoom: 1, panX: 0, panY: 0 });
  assert.equal(base.width, 840);
  assert.equal(base.height, 460);

  const zoomed = computeGalaxyViewBox({ zoom: 2, panX: 50, panY: -20 });
  assert.equal(zoomed.width, 420);
  assert.equal(zoomed.height, 230);
  assert.ok(zoomed.x > 210);
  assert.ok(zoomed.y < 115);

  const presets = [
    { hex: '#f59e0b', name: 'Vintage Amber' },
    { hex: '#38bdf8', name: 'Marantz Blue' },
    { hex: '#10b981', name: 'McIntosh Emerald' },
  ];
  assert.equal(getNextVuColor('#f59e0b', presets).name, 'Marantz Blue');
  assert.equal(getNextVuColor('#10b981', presets).name, 'Vintage Amber');
});



