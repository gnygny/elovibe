import type {
  DiscoveryMission,
  Playlist,
  SocialMember,
  TasteProfile,
  Track,
} from './types';

export interface MoodControls {
  chillIntense: number; // 0..100
  familiarSurprising: number; // 0..100
  backgroundFocus: number; // 0..100
}

export interface MixResult {
  tracks: Track[];
  whyNotes: Record<string, string>;
  weatherReport: string;
  liveNotes: string[];
  label: string;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'for', 'with', 'and', 'or', 'that', 'this', 'from', 'like',
  'song', 'songs', 'music', 'track', 'tracks', 'something', 'play', 'me', 'my',
  'sounds', 'sound', 'feels', 'feel', 'to', 'of', 'in', 'on', 'at', 'is', 'be',
  'but', 'some', 'make', 'playlist', 'mix',
]);

export function tokenizePrompt(prompt: string): string[] {
  return prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

export function applySafeBoundaries(tracks: Track[], profile: TasteProfile): Track[] {
  const excludedArtists = new Set(profile.excludedArtists.map((a) => a.toLowerCase()));
  const excludedGenres = new Set(profile.excludedGenres.map((g) => g.toLowerCase()));
  const excludedMoods = new Set(profile.excludedMoods.map((m) => m.toLowerCase()));

  return tracks.filter((t) => {
    if (profile.noExplicit && t.explicit) return false;
    if (t.loudnessDb > profile.maxLoudnessDb) return false;
    if (excludedArtists.has(t.artist.toLowerCase())) return false;
    if (excludedGenres.has(t.genre.toLowerCase())) return false;
    if (t.moods.some((m) => excludedMoods.has(m.toLowerCase()))) return false;
    return true;
  });
}

function trackSearchHaystack(track: Track): string {
  return [
    track.title,
    track.artist,
    track.album,
    track.genre,
    track.subgenre,
    track.era,
    track.season,
    String(track.year),
    track.themeSummary,
    ...track.moods,
    ...track.instruments,
    ...track.textures,
  ]
    .join(' ')
    .toLowerCase();
}

export function scoreTrackForPrompt(track: Track, prompt: string, mood?: MoodControls): number {
  const lower = prompt.toLowerCase();
  const tokens = tokenizePrompt(prompt);
  const hay = trackSearchHaystack(track);

  let score = 0;

  // Hard preference detection
  const wantsNoLyrics =
    lower.includes('no lyrics') ||
    lower.includes('instrumental') ||
    lower.includes('without lyrics') ||
    lower.includes('no vocals');
  if (wantsNoLyrics) {
    score += track.hasLyrics ? -80 : 35;
  }

  const wantsVocals = lower.includes('with lyrics') || lower.includes('vocals') || lower.includes('singing');
  if (wantsVocals) {
    score += track.hasLyrics ? 24 : -15;
  }

  // Semantic keyword matching
  for (const token of tokens) {
    if (track.title.toLowerCase().includes(token)) score += 26;
    if (track.artist.toLowerCase().includes(token)) score += 22;
    if (track.genre.toLowerCase().includes(token) || track.subgenre.toLowerCase().includes(token)) score += 20;
    if (track.moods.some((m) => m.toLowerCase().includes(token))) score += 18;
    if (track.instruments.some((i) => i.toLowerCase().includes(token))) score += 18;
    if (track.textures.some((x) => x.toLowerCase().includes(token))) score += 16;
    if (hay.includes(token)) score += 9;
  }

  // Intent heuristics
  if (lower.includes('upbeat') || lower.includes('energetic') || lower.includes('workout') || lower.includes('party')) {
    score += (track.energy - 50) * 0.45 + (track.bpm > 110 ? 12 : -6);
  }
  if (lower.includes('mellow') || lower.includes('calm') || lower.includes('gentle') || lower.includes('sleep') || lower.includes('bedtime')) {
    score += (60 - track.energy) * 0.55 + track.acousticness * 0.2;
  }
  if (lower.includes('warm') || lower.includes('summer') || lower.includes('evening')) {
    score += track.valence * 0.25 + (track.season === 'Summer' ? 14 : 0);
  }
  if (lower.includes('rain') || lower.includes('night') || lower.includes('drive')) {
    if (track.moods.includes('rainy') || track.moods.includes('night') || track.moods.includes('drive')) {
      score += 22;
    }
  }
  if (lower.includes('study') || lower.includes('focus') || lower.includes('deep work')) {
    score += track.focusScore * 0.35 + (track.hasLyrics ? -14 : 12);
  }
  if (lower.includes('college') || lower.includes('2000') || lower.includes('nostalg')) {
    if (track.year >= 2000 && track.year <= 2012) score += 25;
  }

  // One-tap mood slider shaping
  if (mood) {
    const energyDelta = 100 - Math.abs(track.energy - mood.chillIntense);
    const targetFamiliarity = 100 - mood.familiarSurprising;
    const famDelta = 100 - Math.abs(track.familiarity - targetFamiliarity);
    const focusDelta = 100 - Math.abs(track.focusScore - mood.backgroundFocus);
    score += energyDelta * 0.22 + famDelta * 0.16 + focusDelta * 0.18;
  }

  return Math.round(score * 10) / 10;
}

export function naturalLanguageSearch(
  tracks: Track[],
  query: string,
  profile?: TasteProfile
): Array<{ track: Track; score: number; reason: string }> {
  const pool = profile ? applySafeBoundaries(tracks, profile) : tracks;
  if (!query.trim()) {
    return pool.map((track) => ({ track, score: 50, reason: `${track.genre} · ${track.moods.slice(0, 2).join(', ')}` }));
  }

  const scored = pool
    .map((track) => {
      const score = scoreTrackForPrompt(track, query);
      return {
        track,
        score,
        reason: generateWhyNote(track, query),
      };
    })
    .filter((entry) => entry.score > 4)
    .sort((a, b) => b.score - a.score);

  return scored.length > 0
    ? scored
    : pool.slice(0, 5).map((track) => ({
        track,
        score: 10,
        reason: `Closest tonal match via ${track.instruments[0] ?? track.genre}`,
      }));
}

export function generateWhyNote(track: Track, prompt?: string): string {
  const leadInstrument = track.instruments[0] ?? track.genre;
  const moodTag = track.moods[0] ?? 'atmospheric';
  const vocalNote = track.hasLyrics ? 'expressive vocals' : 'purely instrumental flow';
  if (prompt && prompt.trim().length > 0) {
    const tokens = tokenizePrompt(prompt).slice(0, 3);
    const matched = tokens.filter((t) => trackSearchHaystack(track).includes(t));
    if (matched.length > 0) {
      return `Matches "${matched.join(', ')}" with ${leadInstrument.toLowerCase()}, ${track.bpm} BPM pulse, and ${vocalNote}.`;
    }
  }
  return `Selected for its ${moodTag} texture, ${leadInstrument.toLowerCase()}, and ${track.bpm} BPM ${track.musicalKey} feel.`;
}

export function generatePlaylistWeatherReport(tracks: Track[]): string {
  if (tracks.length === 0) return 'Clear skies — add tracks to read the sonic forecast.';
  const seg = Math.max(1, Math.floor(tracks.length / 3));
  const avg = (arr: Track[], fn: (t: Track) => number) =>
    arr.reduce((sum, t) => sum + fn(t), 0) / Math.max(1, arr.length);

  const describe = (slice: Track[]) => {
    const e = avg(slice, (t) => t.energy);
    const v = avg(slice, (t) => t.valence);
    if (e >= 75 && v >= 70) return 'bright high-pressure peaks';
    if (e >= 75) return 'electric storm surge';
    if (e <= 38 && v >= 65) return 'warm sunlit calm';
    if (e <= 38) return 'misty atmospheric stillness';
    if (v >= 72) return 'sunny steady breeze';
    return 'partly cloudy groove';
  };

  const start = describe(tracks.slice(0, seg));
  const mid = describe(tracks.slice(seg, seg * 2));
  const end = describe(tracks.slice(seg * 2));

  return `${start.charAt(0).toUpperCase() + start.slice(1)} opening, ${mid} middle, and ${end} finish.`;
}

export function generateLiveMixNotes(tracks: Track[], currentIndex: number): string[] {
  if (tracks.length < 2) return ['Single-track session ready for expansion.'];
  const notes: string[] = [];
  const startIdx = Math.max(0, currentIndex - 2);
  const window = tracks.slice(startIdx, Math.min(tracks.length, currentIndex + 2));

  if (window.length >= 2) {
    const bpmDiff = window[window.length - 1].bpm - window[0].bpm;
    if (bpmDiff >= 10) notes.push(`The tempo has been rising (+${bpmDiff} BPM across this stretch).`);
    else if (bpmDiff <= -10) notes.push(`The pace is gently easing (${bpmDiff} BPM downward drift).`);
    else notes.push(`Steady rhythmic pocket hovering around ${window[window.length - 1].bpm} BPM.`);

    const acousticAvg = window.reduce((s, t) => s + t.acousticness, 0) / window.length;
    if (acousticAvg >= 68) notes.push('This set has shifted toward warm acoustic instrumentation.');
    else if (acousticAvg <= 25) notes.push('Synthesizers and electronic textures are leading this segment.');

    const instrumentalCount = window.filter((t) => !t.hasLyrics).length;
    if (instrumentalCount === window.length) {
      notes.push('Vocals are stepped back — pure instrumental focus right now.');
    }
  }
  return notes;
}

export function buildLocalAiDjMix(
  tracks: Track[],
  prompt: string,
  mood: MoodControls,
  profile: TasteProfile,
  count = 8,
  forceNoLyrics = false
): MixResult {
  const safe = applySafeBoundaries(tracks, profile);
  const lower = prompt.toLowerCase();
  const wantsNoLyrics =
    forceNoLyrics ||
    lower.includes('no lyrics') ||
    lower.includes('instrumental') ||
    lower.includes('without lyrics');

  const filtered = wantsNoLyrics ? safe.filter((t) => !t.hasLyrics) : safe;
  const pool = filtered.length > 0 ? filtered : safe;

  const ranked = [...pool]
    .map((track) => ({ track, score: scoreTrackForPrompt(track, prompt, mood) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(count, pool.length))
    .map((r) => r.track);

  const whyNotes: Record<string, string> = {};
  for (const t of ranked) {
    whyNotes[t.id] = generateWhyNote(t, prompt);
  }

  return {
    tracks: ranked,
    whyNotes,
    weatherReport: generatePlaylistWeatherReport(ranked),
    liveNotes: generateLiveMixNotes(ranked, 0),
    label: `Local AI DJ: ${prompt.trim() || 'Adaptive Taste Mix'}`,
  };
}

export function buildContextPlaylist(
  tracks: Track[],
  context: 'workout' | 'study' | 'commute' | 'party' | 'wind-down',
  options: { energy: number; targetBpm: number; vocals: 'any' | 'instrumental' | 'vocal'; length: number },
  profile: TasteProfile
): MixResult {
  const safe = applySafeBoundaries(tracks, profile);
  const vocalFiltered = safe.filter((t) => {
    if (options.vocals === 'instrumental') return !t.hasLyrics;
    if (options.vocals === 'vocal') return t.hasLyrics;
    return true;
  });
  const pool = vocalFiltered.length > 0 ? vocalFiltered : safe;

  const ranked = [...pool]
    .map((t) => {
      const energyMatch = 100 - Math.abs(t.energy - options.energy);
      const bpmMatch = 100 - Math.min(100, Math.abs(t.bpm - options.targetBpm) * 1.5);
      const contextBonus = t.moods.includes(context) || (context === 'wind-down' && t.moods.includes('calm')) ? 28 : 0;
      return { track: t, score: energyMatch * 0.45 + bpmMatch * 0.35 + contextBonus };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(options.length, pool.length))
    .map((x) => x.track);

  const whyNotes: Record<string, string> = {};
  for (const t of ranked) {
    whyNotes[t.id] = `Tuned for ${context}: ${t.energy}% energy at ${t.bpm} BPM (${t.hasLyrics ? 'vocals' : 'instrumental'}).`;
  }

  return {
    tracks: ranked,
    whyNotes,
    weatherReport: generatePlaylistWeatherReport(ranked),
    liveNotes: generateLiveMixNotes(ranked, 0),
    label: `${context.charAt(0).toUpperCase() + context.slice(1)} Context Set`,
  };
}

export function applyDirectorsCutArc(
  tracks: Track[],
  arc: 'slow-build' | 'sudden-shift' | 'dreamy-landing'
): Track[] {
  if (tracks.length <= 2) return [...tracks];
  const byEnergy = [...tracks].sort((a, b) => a.energy - b.energy);

  if (arc === 'slow-build') {
    return byEnergy;
  }
  if (arc === 'dreamy-landing') {
    const peak = byEnergy.slice(-Math.ceil(byEnergy.length / 2)).reverse();
    const landing = byEnergy.slice(0, Math.floor(byEnergy.length / 2)).reverse();
    return [...peak, ...landing];
  }
  // sudden-shift: calm opening -> abrupt high energy surge -> rhythmic sustain
  const low = byEnergy.slice(0, Math.floor(byEnergy.length / 3));
  const high = byEnergy.slice(Math.floor(byEnergy.length / 3)).reverse();
  return [...low, ...high];
}

export function blendTwoWorlds(
  tracks: Track[],
  worldA: string,
  worldB: string,
  profile: TasteProfile,
  steps = 6
): MixResult {
  const safe = applySafeBoundaries(tracks, profile);
  const scoredA = new Map(safe.map((t) => [t.id, scoreTrackForPrompt(t, worldA)]));
  const scoredB = new Map(safe.map((t) => [t.id, scoreTrackForPrompt(t, worldB)]));

  const used = new Set<string>();
  const sequence: Track[] = [];
  const whyNotes: Record<string, string> = {};

  for (let i = 0; i < Math.min(steps, safe.length); i++) {
    const ratioB = steps <= 1 ? 0.5 : i / (steps - 1);
    const ratioA = 1 - ratioB;

    let best: Track | null = null;
    let bestScore = -Infinity;
    for (const t of safe) {
      if (used.has(t.id)) continue;
      const s = (scoredA.get(t.id) ?? 0) * ratioA + (scoredB.get(t.id) ?? 0) * ratioB;
      if (s > bestScore) {
        bestScore = s;
        best = t;
      }
    }
    if (best) {
      used.add(best.id);
      sequence.push(best);
      const pctA = Math.round(ratioA * 100);
      const pctB = Math.round(ratioB * 100);
      whyNotes[best.id] = `Transition step ${i + 1}/${steps}: ${pctA}% "${worldA}" ↔ ${pctB}% "${worldB}".`;
    }
  }

  return {
    tracks: sequence,
    whyNotes,
    weatherReport: generatePlaylistWeatherReport(sequence),
    liveNotes: [`Gradually morphing sonic palette from "${worldA}" into "${worldB}".`],
    label: `Blend: ${worldA} × ${worldB}`,
  };
}

export function buildTimeMachineMix(
  tracks: Track[],
  eraPrompt: string,
  yearFilter: number | null,
  seasonFilter: Track['season'] | 'Any',
  profile: TasteProfile
): MixResult {
  const safe = applySafeBoundaries(tracks, profile);
  const ranked = [...safe]
    .map((t) => {
      let score = scoreTrackForPrompt(t, eraPrompt);
      if (yearFilter !== null) {
        score += Math.max(0, 35 - Math.abs(t.year - yearFilter) * 2.2);
      }
      if (seasonFilter !== 'Any' && t.season === seasonFilter) {
        score += 24;
      }
      return { track: t, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.track);

  const whyNotes: Record<string, string> = {};
  for (const t of ranked) {
    whyNotes[t.id] = `${t.year} (${t.era} · ${t.season}) — resonates with "${eraPrompt || t.era}".`;
  }

  return {
    tracks: ranked,
    whyNotes,
    weatherReport: generatePlaylistWeatherReport(ranked),
    liveNotes: [`Time-machine calibrated for ${yearFilter ?? 'multi-era'} ${seasonFilter !== 'Any' ? seasonFilter : ''} memories.`],
    label: `Time Machine: ${eraPrompt || yearFilter || seasonFilter}`,
  };
}

export function soundtrackMemoryLocal(
  tracks: Track[],
  memoryPrompt: string,
  profile: TasteProfile
): MixResult {
  const base = buildLocalAiDjMix(tracks, memoryPrompt, { chillIntense: 55, familiarSurprising: 45, backgroundFocus: 60 }, profile, 6);
  // Structure into 3 narrative acts: gentle opening -> energetic climax -> reflective ending
  const sorted = [...base.tracks].sort((a, b) => a.energy - b.energy);
  const arranged: Track[] = [];
  if (sorted.length >= 3) {
    arranged.push(sorted[0], sorted[1]); // Beginning
    arranged.push(...sorted.slice(-2)); // Middle peak
    arranged.push(...sorted.slice(2, -2).reverse()); // Ending resolution
  } else {
    arranged.push(...sorted);
  }
  const unique = Array.from(new Map(arranged.map((t) => [t.id, t])).values());
  const whyNotes: Record<string, string> = {};
  unique.forEach((t, idx) => {
    const act = idx < 2 ? 'Act I · Beginning' : idx < 4 ? 'Act II · Turning Point' : 'Act III · Ending';
    whyNotes[t.id] = `${act} — ${generateWhyNote(t, memoryPrompt)}`;
  });

  return {
    tracks: unique,
    whyNotes,
    weatherReport: generatePlaylistWeatherReport(unique),
    liveNotes: ['Arranged as a 3-act narrative soundtrack (Local Engine).'],
    label: `Memory Soundtrack: ${memoryPrompt.slice(0, 32)}`,
  };
}

export function organizeSmartQueue(
  queue: Track[],
  currentIndex: number,
  action: 'keep_energy_up' | 'gentler_next' | 'anti_repeat' | 'save_rest',
  catalog: Track[],
  profile: TasteProfile
): { nextQueue: Track[]; note: string; savedForLater?: Track[] } {
  const pastAndCurrent = queue.slice(0, currentIndex + 1);
  const upcoming = queue.slice(currentIndex + 1);
  const currentTrack = queue[currentIndex];

  if (action === 'save_rest') {
    return {
      nextQueue: pastAndCurrent,
      savedForLater: upcoming,
      note: `Saved ${upcoming.length} upcoming tracks into a "Saved for Later" playlist.`,
    };
  }

  if (action === 'keep_energy_up') {
    const sorted = [...upcoming].sort((a, b) => b.energy - a.energy || b.bpm - a.bpm);
    return {
      nextQueue: [...pastAndCurrent, ...sorted],
      note: 'Reordered upcoming queue to sustain peak energy and tempo.',
    };
  }

  if (action === 'gentler_next') {
    const sorted = [...upcoming].sort((a, b) => a.energy - b.energy || b.acousticness - a.acousticness);
    return {
      nextQueue: [...pastAndCurrent, ...sorted],
      note: 'Stepped down energy for a gentler, smoother upcoming sequence.',
    };
  }

  // anti_repeat: detect duplicate artists/genres/narrow BPM bands and diversify with catalog tracks
  const safePool = applySafeBoundaries(catalog, profile);
  const seenArtists = new Set(pastAndCurrent.map((t) => t.artist));
  const seenGenres = new Set(pastAndCurrent.slice(-2).map((t) => t.genre));
  const diversified: Track[] = [];
  const usedIds = new Set(pastAndCurrent.map((t) => t.id));

  for (const t of upcoming) {
    const repeatsArtist = seenArtists.has(t.artist);
    const repeatsGenre = seenGenres.has(t.genre);
    const similarTempo = currentTrack ? Math.abs(t.bpm - currentTrack.bpm) < 6 : false;

    if (!repeatsArtist && !(repeatsGenre && similarTempo)) {
      diversified.push(t);
      seenArtists.add(t.artist);
      seenGenres.add(t.genre);
      usedIds.add(t.id);
    } else {
      const replacement = safePool.find(
        (cand) =>
          !usedIds.has(cand.id) &&
          !seenArtists.has(cand.artist) &&
          cand.genre !== t.genre
      );
      if (replacement) {
        diversified.push(replacement);
        seenArtists.add(replacement.artist);
        seenGenres.add(replacement.genre);
        usedIds.add(replacement.id);
      } else {
        diversified.push(t);
      }
    }
  }

  return {
    nextQueue: [...pastAndCurrent, ...diversified],
    note: 'Anti-repeat diversified overlapping artists, genres, and tempo clusters.',
  };
}

export function explainTrackBridge(from: Track, to: Track): {
  sharedTraits: string[];
  summary: string;
  compatibility: number;
} {
  const sharedTraits: string[] = [];
  const bpmGap = Math.abs(from.bpm - to.bpm);
  if (bpmGap <= 10) sharedTraits.push(`Close tempo (${from.bpm} → ${to.bpm} BPM)`);
  if (from.genre === to.genre) sharedTraits.push(`Shared ${from.genre} DNA`);
  if (from.era === to.era) sharedTraits.push(`${from.era} sonic era`);

  const sharedMoods = from.moods.filter((m) => to.moods.includes(m));
  if (sharedMoods.length > 0) sharedTraits.push(`Mood: ${sharedMoods.slice(0, 2).join(', ')}`);

  const sharedInstruments = from.instruments.filter((inst) =>
    to.instruments.some((b) => b.toLowerCase().includes(inst.split(' ')[0].toLowerCase()))
  );
  if (sharedInstruments.length > 0) sharedTraits.push(`Instrument: ${sharedInstruments[0]}`);

  const energyGap = Math.abs(from.energy - to.energy);
  const compatibility = Math.max(
    25,
    Math.min(
      99,
      Math.round(
        50 +
          sharedMoods.length * 14 +
          sharedInstruments.length * 10 +
          (from.genre === to.genre ? 14 : 0) -
          bpmGap * 0.45 -
          energyGap * 0.3
      )
    )
  );

  const summary =
    sharedTraits.length > 0
      ? `"${from.title}" bridges into "${to.title}" through ${sharedTraits.join(' · ')}.`
      : `Contrast bridge: shifts from ${from.genre} (${from.bpm} BPM) into ${to.genre} (${to.bpm} BPM) using a smooth tail crossfade.`;

  return { sharedTraits, summary, compatibility };
}

export function getForkChoices(current: Track, catalog: Track[], profile: TasteProfile): {
  mellow: Track;
  energetic: Track;
} {
  const safe = applySafeBoundaries(catalog, profile).filter((t) => t.id !== current.id);
  const mellow =
    [...safe].sort((a, b) => a.energy - b.energy + Math.abs(a.bpm - (current.bpm - 15)) * 0.2)[0] ?? current;
  const energetic =
    [...safe].sort((a, b) => b.energy - a.energy + Math.abs(a.bpm - (current.bpm + 15)) * 0.2)[0] ?? current;
  return { mellow, energetic };
}

export function translateGroupTaste(
  tracks: Track[],
  members: SocialMember[],
  profile: TasteProfile
): MixResult {
  const safe = applySafeBoundaries(tracks, profile);
  if (members.length === 0) {
    return buildLocalAiDjMix(safe, 'balanced evening groove', { chillIntense: 55, familiarSurprising: 45, backgroundFocus: 55 }, profile, 6);
  }

  const avgEnergy = members.reduce((s, m) => s + m.energyPref, 0) / members.length;
  const avgAcoustic = members.reduce((s, m) => s + m.acousticPref, 0) / members.length;

  // Score tracks by how well they satisfy ALL members simultaneously (min-max fairness + bridge bonus)
  const scored = safe.map((track) => {
    const memberScores = members.map((m) => {
      const genreHit = m.favoriteGenres.some(
        (g) => track.genre.toLowerCase().includes(g.toLowerCase()) || track.moods.includes(g.toLowerCase())
      )
        ? 30
        : 0;
      const eScore = 50 - Math.abs(track.energy - m.energyPref) * 0.5;
      const aScore = 30 - Math.abs(track.acousticness - m.acousticPref) * 0.3;
      return genreHit + eScore + aScore;
    });
    const minScore = Math.min(...memberScores);
    const meanScore = memberScores.reduce((a, b) => a + b, 0) / memberScores.length;
    const bridgeBonus = 20 - Math.abs(track.energy - avgEnergy) * 0.2 - Math.abs(track.acousticness - avgAcoustic) * 0.15;
    return {
      track,
      score: minScore * 0.55 + meanScore * 0.45 + bridgeBonus,
    };
  });

  const chosen = scored.sort((a, b) => b.score - a.score).slice(0, 6).map((s) => s.track);
  const whyNotes: Record<string, string> = {};
  for (const t of chosen) {
    whyNotes[t.id] = `Group bridge (${Math.round(avgEnergy)}% shared energy, ${Math.round(avgAcoustic)}% acoustic balance) uniting ${members.map((m) => m.name).join(' & ')}.`;
  }

  return {
    tracks: chosen,
    whyNotes,
    weatherReport: generatePlaylistWeatherReport(chosen),
    liveNotes: [`Harmonized ${members.length} taste profiles without turn-taking whiplash.`],
    label: `Shared Bridge: ${members.map((m) => m.name).join(' + ')}`,
  };
}

export function buildPersonalMusicMuseum(tracks: Track[], playCounts: Record<string, number>): Playlist[] {
  const byEra = new Map<string, Track[]>();
  for (const t of tracks) {
    const arr = byEra.get(t.era) ?? [];
    arr.push(t);
    byEra.set(t.era, arr);
  }

  const museum: Playlist[] = [];
  for (const [era, list] of byEra.entries()) {
    museum.push({
      id: `museum-${era.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: `${era} Wing`,
      description: `Curated archive of ${list.length} tracks from the ${era} soundscape.`,
      trackIds: list.map((t) => t.id),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      source: 'museum',
      weatherReport: generatePlaylistWeatherReport(list),
    });
  }

  const discoveries = tracks.filter((t) => t.familiarity < 55 || (playCounts[t.id] ?? 0) === 0).slice(0, 6);
  if (discoveries.length > 0) {
    museum.push({
      id: 'museum-undiscovered',
      name: 'Uncharted Discoveries Wing',
      description: 'Rare instruments and fresh territories waiting for their first spin.',
      trackIds: discoveries.map((t) => t.id),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      source: 'museum',
      weatherReport: generatePlaylistWeatherReport(discoveries),
    });
  }

  return museum;
}

export const INITIAL_DISCOVERY_MISSIONS: DiscoveryMission[] = [
  {
    id: 'm-1',
    title: 'Unusual Instrument Explorer',
    description: 'Play a track featuring Theremin, Koto, Oud, or Glass Harmonica.',
    targetType: 'instrument',
    targetValue: 'Theremin',
    completed: false,
  },
  {
    id: 'm-2',
    title: 'Three-Genre Wanderer',
    description: 'Listen across World Fusion, Dub, and Neoclassical in one session.',
    targetType: 'genre',
    targetValue: 'World Fusion',
    completed: false,
  },
  {
    id: 'm-3',
    title: '1970s Hi-Fi Time Traveler',
    description: 'Spin a lossless track from the 1970s Hi-Fi era with analog VU meters active.',
    targetType: 'era',
    targetValue: '1970s Hi-Fi',
    completed: false,
  },
];
