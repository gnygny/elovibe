import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildLocalAiDjMix,
  generateLiveMixNotes,
  generatePlaylistWeatherReport,
  getForkChoices,
  INITIAL_DISCOVERY_MISSIONS,
  organizeSmartQueue,
  type MixResult,
} from './core/aiEngine';
import { DEFAULT_DSP_STATE, ElovibeAudioEngine } from './core/audioEngine';
import { buildProceduralCoverSvg, INITIAL_CATALOG } from './core/catalog';
import {
  extractAudioFromDataTransfer,
  extractAudioFromFileList,
  isAllowedArtworkUrl,
  parseAudioMetadataFromPath,
  type FolderDropResult,
} from './core/mediaImport';
import './core/scriptWizardsKit';
import { DEFAULT_TASTE_PROFILE, storage } from './core/storage';
import { buildAdaptiveThemeFromCover, getThemeById } from './core/themes';
import type { ThreeJsUpgradeStatus } from './core/threeRuntime';
import type {
  AppSection,
  AppSettings,
  DiscoveryMission,
  DspEffectsState,
  ListeningPostcard,
  MixRecipe,
  Playlist,
  ResolutionMode,
  TasteProfile,
  Track,
  VisualizerConfig,
} from './core/types';
import { AiDjAndSocialPanel } from './components/AiDjAndSocialPanel';
import { DspEffectsPanel } from './components/DspEffectsPanel';
import { HardwareDeck } from './components/HardwareDeck';
import { LibraryStudioView } from './components/LibraryStudioView';
import { MusicGalaxyPanel } from './components/MusicGalaxyPanel';
import { NowPlayingPanel } from './components/NowPlayingPanel';
import { PlaylistsAndMuseumPanel } from './components/PlaylistsAndMuseumPanel';
import { ReactiveBackdrop } from './components/ReactiveBackdrop';
import { SettingsAndStatsPanel } from './components/SettingsAndStatsPanel';
import { TopAnalyzersAndVu } from './components/TopAnalyzersAndVu';
import { VisualsAndThemesPanel } from './components/VisualsAndThemesPanel';
import { World3DViewport } from './components/World3DViewport';
import { reorderList } from './core/worlds3d';

const RESOLUTION_FRAME_CLASSES: Record<ResolutionMode, string> = {
  'hd-full': 'w-full h-screen overflow-hidden',
  desktop: 'w-full max-w-[1280px] h-[820px] max-h-[calc(100vh-24px)] mx-auto my-3 rounded-2xl border border-[var(--border-strong)] shadow-2xl overflow-hidden',
  compact: 'w-full max-w-[980px] h-[680px] max-h-[calc(100vh-32px)] mx-auto my-4 rounded-2xl border border-[var(--border-strong)] shadow-2xl overflow-hidden',
  miniplayer: 'w-full max-w-[460px] mx-auto my-12 rounded-2xl border border-[var(--border-strong)] shadow-2xl overflow-hidden',
  mobile: 'w-full max-w-[396px] h-[820px] max-h-[calc(100vh-24px)] mx-auto my-3 rounded-[28px] border-2 border-[var(--border-strong)] shadow-2xl overflow-hidden',
  widget: 'w-full max-w-[360px] mx-auto my-16 rounded-2xl shadow-2xl overflow-hidden',
};

export default function App() {
  const engineRef = useRef<ElovibeAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new ElovibeAudioEngine();
  }

  // Persisted local state
  const [settings, setSettings] = useState<AppSettings>(() => storage.loadSettings());
  const [visuals, setVisuals] = useState<VisualizerConfig>(() => storage.loadVisuals());
  const [tasteProfile, setTasteProfile] = useState<TasteProfile>(() => storage.loadTaste());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => storage.loadPlaylists());
  const [postcards, setPostcards] = useState<ListeningPostcard[]>(() => storage.loadPostcards());
  const [recipes, setRecipes] = useState<MixRecipe[]>(() => storage.loadRecipes());

  const [catalog, setCatalog] = useState<Track[]>(() => {
    const savedOffline = storage.loadOfflineIds();
    if (!savedOffline) return INITIAL_CATALOG;
    const set = new Set(savedOffline);
    return INITIAL_CATALOG.map((t) => ({ ...t, cachedOffline: set.has(t.id) }));
  });

  // Navigation & Playback state
  const [section, setSection] = useState<AppSection>('studio');
  const [queue, setQueue] = useState<Track[]>(() => INITIAL_CATALOG.slice(0, 12));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.76);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [dsp, setDsp] = useState<DspEffectsState>(() => ({ ...DEFAULT_DSP_STATE }));
  const [whyNotes, setWhyNotes] = useState<Record<string, string>>({});
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(playlists[0]?.id ?? null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [missions, setMissions] = useState<DiscoveryMission[]>(INITIAL_DISCOVERY_MISSIONS);
  const [inline3dVisible, setInline3dVisible] = useState(false);
  const [fileDropOverlay, setFileDropOverlay] = useState(false);
  const [threeStatus, setThreeStatus] = useState<ThreeJsUpgradeStatus | null>(null);
  const [threeBusy, setThreeBusy] = useState(false);
  const [coverSearching, setCoverSearching] = useState(false);
  const coverLookupCacheRef = useRef<Map<string, string | null>>(new Map());

  // Live lightweight meter readout (~12Hz React state for hardware bars & living art)
  const [meters, setMeters] = useState({
    vuLeft: 0.02,
    vuRight: 0.02,
    peakLeft: 0.02,
    peakRight: 0.02,
    bassEnergy: 0.08,
    midEnergy: 0.06,
    highEnergy: 0.05,
  });

  const currentTrack = queue[currentIndex] ?? catalog[0];
  const nextTrack = queue.length > 1 ? queue[(currentIndex + 1) % queue.length] : null;
  const progressPct = currentTrack.duration > 0 ? Math.min(100, (currentTime / currentTrack.duration) * 100) : 0;

  // Apply active theme (50 themes + optional adaptive album art + Quiet mode)
  useEffect(() => {
    const base = getThemeById(settings.themeId);
    const resolved = settings.adaptiveAlbumTheme
      ? buildAdaptiveThemeFromCover(base, currentTrack.coverColors)
      : base;

    const root = document.documentElement;
    root.classList.toggle('dark', !resolved.isLight);
    for (const [k, v] of Object.entries(resolved.vars)) {
      root.style.setProperty(k, v);
    }
  }, [settings.themeId, settings.adaptiveAlbumTheme, currentTrack.coverColors]);

  // Persist changes locally
  useEffect(() => storage.saveSettings(settings), [settings]);
  useEffect(() => storage.saveVisuals(visuals), [visuals]);
  useEffect(() => storage.saveTaste(tasteProfile), [tasteProfile]);
  useEffect(() => storage.savePlaylists(playlists), [playlists]);
  useEffect(() => storage.savePostcards(postcards), [postcards]);
  useEffect(() => storage.saveRecipes(recipes), [recipes]);
  useEffect(() => {
    storage.saveOfflineIds(catalog.filter((t) => t.cachedOffline).map((t) => t.id));
  }, [catalog]);

  // Push DSP & volume changes to WebAudio engine
  useEffect(() => {
    engineRef.current?.applyDsp(dsp);
  }, [dsp]);

  useEffect(() => {
    engineRef.current?.setVolume(volume);
  }, [volume]);

  const recordSpinAndMissions = useCallback((track: Track) => {
    setTasteProfile((prev) => ({
      ...prev,
      playCounts: { ...prev.playCounts, [track.id]: (prev.playCounts[track.id] ?? 0) + 1 },
    }));
    setMissions((prev) =>
      prev.map((m) => {
        if (m.completed) return m;
        const hit =
          (m.targetType === 'genre' && track.genre === m.targetValue) ||
          (m.targetType === 'era' && track.era === m.targetValue) ||
          (m.targetType === 'instrument' && track.instruments.some((i) => i.includes(m.targetValue)));
        return hit ? { ...m, completed: true } : m;
      })
    );
  }, []);

  const playTrack = useCallback(
    (track: Track, shouldPlay = true) => {
      const idx = queue.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        setCurrentIndex(idx);
      } else {
        setQueue((prev) => [track, ...prev]);
        setCurrentIndex(0);
      }
      setCurrentTime(0);
      engineRef.current?.loadTrack(track, shouldPlay);
      setIsPlaying(shouldPlay);
      if (shouldPlay) recordSpinAndMissions(track);
    },
    [queue, recordSpinAndMissions]
  );

  const handleNextTrack = useCallback(() => {
    if (queue.length === 0) return;
    const nextIdx = shuffle
      ? Math.floor(Math.random() * queue.length)
      : (currentIndex + 1) % queue.length;
    const next = queue[nextIdx];
    setCurrentIndex(nextIdx);
    setCurrentTime(0);
    engineRef.current?.loadTrack(next, isPlaying);
    if (isPlaying) recordSpinAndMissions(next);
  }, [queue, shuffle, currentIndex, isPlaying, recordSpinAndMissions]);

  const handlePrevTrack = useCallback(() => {
    if (queue.length === 0) return;
    if (currentTime > 4) {
      engineRef.current?.seek(0);
      setCurrentTime(0);
      return;
    }
    const prevIdx = (currentIndex - 1 + queue.length) % queue.length;
    const prev = queue[prevIdx];
    setCurrentIndex(prevIdx);
    setCurrentTime(0);
    engineRef.current?.loadTrack(prev, isPlaying);
  }, [queue, currentIndex, currentTime, isPlaying]);

  const checkThreeJsUpdate = useCallback(async (autoUpgrade: boolean, checkRemote: boolean) => {
    setThreeBusy(true);
    try {
      const resp = await fetch(`/api/threejs/status?checkRemote=${checkRemote ? '1' : '0'}`);
      if (!resp.ok) return;
      const status = (await resp.json()) as ThreeJsUpgradeStatus;
      setThreeStatus(status);
      if (autoUpgrade && status.updateAvailable) {
        const upResp = await fetch('/api/threejs/upgrade', { method: 'POST' });
        if (upResp.ok) {
          const upgraded = (await upResp.json()) as ThreeJsUpgradeStatus;
          setThreeStatus(upgraded);
          if (upgraded.upgraded) {
            setStatusNotice(upgraded.message);
          }
        }
      }
    } catch {
      // Strictly offline fallback — bundled Three.js continues seamlessly
    } finally {
      setThreeBusy(false);
    }
  }, []);

  // Wire engine callbacks once, initial track load, & startup Three.js version check
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.loadTrack(currentTrack, false);
    checkThreeJsUpdate(settings.internetEnabled, settings.internetEnabled);
    return () => {
      eng.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.onTimeUpdate = (t) => setCurrentTime(t);
    eng.onTrackEnd = () => {
      if (repeat) {
        eng.seek(0);
        eng.play();
      } else {
        handleNextTrack();
      }
    };
  }, [repeat, handleNextTrack]);

  // Poll meter readings gently, scaled by CPU/GPU PowerProfile and paused when tab hidden
  useEffect(() => {
    const intervalMs =
      settings.powerProfile === 'eco' ? 160 : settings.powerProfile === 'ultra' ? 60 : 95;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const f = engineRef.current?.getMeterFrame();
      if (!f) return;
      setMeters({
        vuLeft: f.vuLeft,
        vuRight: f.vuRight,
        peakLeft: f.peakLeft,
        peakRight: f.peakRight,
        bassEnergy: f.energyBass,
        midEnergy: f.energyMid,
        highEnergy: f.energyHigh,
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [settings.powerProfile]);

  // Global keyboard shortcuts (accessible desktop control)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((prev) => {
          if (prev) engineRef.current?.pause();
          else engineRef.current?.play();
          return !prev;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleTogglePlay = () => {
    if (isPlaying) {
      engineRef.current?.pause();
      setIsPlaying(false);
    } else {
      engineRef.current?.play();
      setIsPlaying(true);
      recordSpinAndMissions(currentTrack);
    }
  };

  const handleSeek = (sec: number) => {
    engineRef.current?.seek(sec);
    setCurrentTime(sec);
  };

  const applyTrackCoverUrl = useCallback((trackId: string, coverUrl: string) => {
    setCatalog((prev) => prev.map((t) => (t.id === trackId ? { ...t, coverArtUrl: coverUrl } : t)));
    setQueue((prev) => prev.map((t) => (t.id === trackId ? { ...t, coverArtUrl: coverUrl } : t)));
  }, []);

  const searchTrackCoverOnline = useCallback(
    async (track: Track, userInitiated = false) => {
      if (!settings.internetEnabled) {
        if (userInitiated) {
          setStatusNotice(
            'Online cover search is off in Strictly Local Mode. Enable Optional Internet in Settings to search covers online.'
          );
        }
        return;
      }

      const cacheKey = `${track.artist.toLowerCase()}::${track.title.toLowerCase()}::${track.album.toLowerCase()}`;
      if (!userInitiated && coverLookupCacheRef.current.has(cacheKey)) {
        const cached = coverLookupCacheRef.current.get(cacheKey);
        if (cached) applyTrackCoverUrl(track.id, cached);
        return;
      }

      if (userInitiated) setCoverSearching(true);
      try {
        const params = new URLSearchParams({
          title: track.title,
          artist: track.artist,
          album: track.album,
        });
        const resp = await fetch(`/api/artwork/search?${params.toString()}`);
        if (!resp.ok) {
          if (userInitiated) setStatusNotice('Cover search unavailable right now.');
          return;
        }
        const data = (await resp.json()) as {
          found?: boolean;
          coverUrl?: string | null;
          source?: string | null;
        };
        if (data.found && data.coverUrl && isAllowedArtworkUrl(data.coverUrl)) {
          coverLookupCacheRef.current.set(cacheKey, data.coverUrl);
          applyTrackCoverUrl(track.id, data.coverUrl);
          if (userInitiated) {
            setStatusNotice(`Found cover art for "${track.title}" via ${data.source || 'online database'}.`);
          }
        } else {
          coverLookupCacheRef.current.set(cacheKey, null);
          if (userInitiated) {
            setStatusNotice(`No online cover found for "${track.title}". Keeping local artwork.`);
          }
        }
      } catch {
        if (userInitiated) setStatusNotice('Could not reach online cover search.');
      } finally {
        if (userInitiated) setCoverSearching(false);
      }
    },
    [settings.internetEnabled, applyTrackCoverUrl]
  );

  // Automatically look up cover art when Optional Internet is active and current track has procedural cover
  useEffect(() => {
    if (!settings.internetEnabled) return;
    if (!currentTrack.coverArtUrl?.startsWith('data:image/svg+xml')) return;
    void searchTrackCoverOnline(currentTrack, false);
  }, [settings.internetEnabled, currentTrack.id, currentTrack.coverArtUrl, searchTrackCoverOnline]);

  const importFolderDropResult = useCallback(
    (result: FolderDropResult) => {
      if (result.audioFiles.length === 0) {
        setStatusNotice('No supported audio files (MP3, WAV, FLAC, OGG, M4A, AAC, OPUS) found in dropped item.');
        return;
      }

      const folderCoverUrls: Record<string, string> = {};
      for (const [folderKey, imgFile] of Object.entries(result.folderCovers)) {
        folderCoverUrls[folderKey] = URL.createObjectURL(imgFile);
      }

      const nowStamp = Date.now();
      const added: Track[] = result.audioFiles.map((item, idx) => {
        const meta = parseAudioMetadataFromPath(item.file.name, item.relativePath);
        const colors: [string, string, string] = ['#1e293b', '#0f766e', '#38bdf8'];
        const localFolderCover = folderCoverUrls[item.folderKey];
        return {
          id: `local-${nowStamp}-${idx}`,
          title: meta.title,
          artist: meta.artist,
          album: meta.album,
          year: new Date().getFullYear(),
          era: '2020s Modern',
          season: 'Autumn',
          genre: 'Local File',
          subgenre: 'User Audio',
          duration: 210,
          bpm: 112,
          musicalKey: 'C Minor',
          energy: 65,
          valence: 65,
          focusScore: 65,
          acousticness: 50,
          familiarity: 100,
          hasLyrics: true,
          explicit: false,
          loudnessDb: -9,
          sampleRate: 48000,
          bitDepth: 24,
          format: meta.format,
          moods: ['local', 'custom'],
          instruments: ['Local Master'],
          textures: ['original file audio'],
          themeSummary: `Imported local audio (${item.relativePath}).`,
          lyrics: [],
          sections: [{ name: 'Local Master', start: 0, end: 210, energy: 65 }],
          coverColors: colors,
          coverPattern: idx % 4,
          coverArtUrl: localFolderCover || buildProceduralCoverSvg(meta.title, meta.artist, colors, idx, 112),
          audioUrl: URL.createObjectURL(item.file),
          cachedOffline: true,
          sizeMb: Math.round((item.file.size / (1024 * 1024)) * 10) / 10,
          galaxyPos: { x: ((idx * 17) % 80) - 40, y: ((idx * 23) % 60) - 30, z: 10 },
          arrangement: INITIAL_CATALOG[0].arrangement,
        };
      });

      setCatalog((prev) => [...added, ...prev]);
      setQueue((prev) => [...added, ...prev]);
      setCurrentIndex(0);
      setCurrentTime(0);
      engineRef.current?.loadTrack(added[0], true);
      setIsPlaying(true);
      recordSpinAndMissions(added[0]);

      const folderLabel =
        result.folderNames.length > 0 ? ` from folder "${result.folderNames[0]}"` : '';
      const coverCount = Object.keys(folderCoverUrls).length;
      setStatusNotice(
        `Loaded ${added.length} audio track${added.length === 1 ? '' : 's'}${folderLabel}${
          coverCount > 0 ? ' with folder cover art' : ''
        }.`
      );

      // If Optional Internet is active, search online cover art for tracks without local folder covers
      if (settings.internetEnabled) {
        const missingCovers = added.filter((t) => Boolean(t.coverArtUrl?.startsWith('data:image/svg+xml'))).slice(0, 12);
        void Promise.all(missingCovers.map((t) => searchTrackCoverOnline(t, false)));
      }
    },
    [recordSpinAndMissions, settings.internetEnabled, searchTrackCoverOnline]
  );

  const handleImportLocalFiles = (files: FileList) => {
    const extracted = extractAudioFromFileList(files);
    importFolderDropResult(extracted);
  };

  const handleDropFilesDataTransfer = useCallback(
    async (dataTransfer: DataTransfer) => {
      const extracted = await extractAudioFromDataTransfer(dataTransfer);
      importFolderDropResult(extracted);
    },
    [importFolderDropResult]
  );

  const handleDropTrackToDeck = useCallback(
    (trackId: string) => {
      const found = catalog.find((t) => t.id === trackId);
      if (found) {
        playTrack(found, true);
        setStatusNotice(`Loaded "${found.title}" onto the Hardware Deck.`);
      }
    },
    [catalog, playTrack]
  );

  const handleAddTrackToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => [...prev, track]);
      setStatusNotice(`Queued "${track.title}" up next.`);
    },
    []
  );

  const handleDropTrackToQueue = useCallback(
    (trackId: string) => {
      const found = catalog.find((t) => t.id === trackId);
      if (found) {
        handleAddTrackToQueue(found);
      }
    },
    [catalog, handleAddTrackToQueue]
  );

  const handleReorderQueue = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      setQueue((prev) => {
        const currentId = prev[currentIndex]?.id;
        const next = reorderList(prev, fromIndex, toIndex);
        if (currentId) {
          const newCur = next.findIndex((t) => t.id === currentId);
          if (newCur >= 0) setCurrentIndex(newCur);
        }
        return next;
      });
    },
    [currentIndex]
  );

  const handleApplyMix = (mix: MixResult, _source?: Playlist['source']) => {
    if (mix.tracks.length === 0) return;
    setQueue(mix.tracks);
    setCurrentIndex(0);
    setWhyNotes(mix.whyNotes);
    engineRef.current?.loadTrack(mix.tracks[0], true);
    setIsPlaying(true);
    setStatusNotice(`${mix.label} — ${mix.weatherReport}`);
  };

  const handleSaveMixAsPlaylist = (name: string, mix: MixResult, source: Playlist['source']) => {
    const created: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      description: mix.weatherReport,
      trackIds: mix.tracks.map((t) => t.id),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      source,
      whyNotes: mix.whyNotes,
      weatherReport: mix.weatherReport,
    };
    setPlaylists((prev) => [created, ...prev]);
    setActivePlaylistId(created.id);
    setStatusNotice(`Saved "${name}" to your local playlists.`);
  };

  const handlePlayPlaylist = (pl: Playlist) => {
    const tracks = pl.trackIds
      .map((id) => catalog.find((t) => t.id === id))
      .filter((t): t is Track => Boolean(t));
    if (tracks.length === 0) return;
    setQueue(tracks);
    setCurrentIndex(0);
    setActivePlaylistId(pl.id);
    setWhyNotes(pl.whyNotes ?? {});
    engineRef.current?.loadTrack(tracks[0], true);
    setIsPlaying(true);
    setStatusNotice(`Playing playlist "${pl.name}" (${tracks.length} tracks).`);
  };

  const handleSmartQueueAction = (action: 'keep_energy_up' | 'gentler_next' | 'anti_repeat' | 'save_rest') => {
    const res = organizeSmartQueue(queue, currentIndex, action, catalog, tasteProfile);
    setQueue(res.nextQueue);
    setStatusNotice(res.note);
    if (res.savedForLater && res.savedForLater.length > 0) {
      const savedPl: Playlist = {
        id: `pl-saved-${Date.now()}`,
        name: `Saved for Later (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
        description: 'Remaining queue tracks saved with one tap.',
        trackIds: res.savedForLater.map((t) => t.id),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        source: 'user',
        weatherReport: generatePlaylistWeatherReport(res.savedForLater),
      };
      setPlaylists((prev) => [savedPl, ...prev]);
    }
  };

  const handleVoiceCommand = (command: string) => {
    const lower = command.toLowerCase();
    if (settings.audioCuesEnabled) {
      engineRef.current?.playEarcon(
        lower.includes('next') || lower.includes('skip')
          ? 'skip'
          : lower.includes('save')
          ? 'save'
          : lower.includes('gentle') || lower.includes('energy')
          ? 'mood'
          : 'confirm'
      );
    }
    if (lower.includes('next') || lower.includes('skip')) {
      handleNextTrack();
    } else if (lower.includes('gentle') || lower.includes('chill') || lower.includes('calm')) {
      handleSmartQueueAction('gentler_next');
    } else if (lower.includes('energy') || lower.includes('upbeat')) {
      handleSmartQueueAction('keep_energy_up');
    } else if (lower.includes('save')) {
      setPostcards((prev) => [
        {
          id: `pc-${Date.now()}`,
          trackId: currentTrack.id,
          place: 'Voice Saved on the Move',
          note: `Saved via voice cue while listening to ${currentTrack.title}.`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setStatusNotice(`Saved "${currentTrack.title}" to Listening Postcards.`);
    } else {
      const mix = buildLocalAiDjMix(
        catalog,
        command,
        { chillIntense: 55, familiarSurprising: 45, backgroundFocus: 60 },
        tasteProfile,
        6
      );
      handleApplyMix(mix, 'local-ai');
    }
  };

  const weatherReport = useMemo(() => generatePlaylistWeatherReport(queue), [queue]);
  const liveNotes = useMemo(() => generateLiveMixNotes(queue, currentIndex), [queue, currentIndex]);
  const forkChoices = useMemo(
    () => getForkChoices(currentTrack, catalog, tasteProfile),
    [currentTrack, catalog, tasteProfile]
  );

  const getMeterFrame = useCallback(
    () =>
      engineRef.current?.getMeterFrame() ?? {
        vuLeft: 0,
        vuRight: 0,
        peakLeft: 0,
        peakRight: 0,
        energyBass: 0,
        energyMid: 0,
        energyHigh: 0,
        spectrum: new Uint8Array(128),
        waveformL: new Uint8Array(128),
        waveformR: new Uint8Array(128),
      },
    []
  );

  const getAudioCaptureStream = useCallback(() => engineRef.current?.getCaptureStream() ?? null, []);

  const isCompactPlayer = settings.resolutionMode === 'miniplayer' || settings.resolutionMode === 'widget';
  const show3dBackdrop = visuals.mode === 'world-3d' && !inline3dVisible;

  return (
    <div
      data-resolution={settings.resolutionMode}
      data-playing={isPlaying ? 'true' : 'false'}
      data-power={settings.powerProfile}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setFileDropOverlay(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setFileDropOverlay(false);
      }}
      onDrop={(e) => {
        setFileDropOverlay(false);
        if (e.dataTransfer.items?.length || e.dataTransfer.files?.length) {
          e.preventDefault();
          void handleDropFilesDataTransfer(e.dataTransfer);
        }
      }}
      className="relative min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200"
    >
      {/* Global Drag-and-Drop Local Audio Files & Folder Overlay */}
      {fileDropOverlay && (
        <div
          data-testid="folder-drop-overlay"
          className="fixed inset-0 z-50 bg-[#050810]/85 flex items-center justify-center p-6 pointer-events-none"
        >
          <div className="kit-frame kit-drop-active px-8 py-6 text-center max-w-md">
            <div className="text-base font-bold text-[var(--accent)]">
              Drop Audio Files or Music Folder into Elovibe
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Drop entire music folders (including subfolders & cover.jpg) or MP3, WAV, FLAC, OGG, M4A files for instant local WebAudio playback.
            </p>
          </div>
        </div>
      )}

      {/* 50 Music-Reactive Background Effects / Plasma / Aurora / Gradient / Custom Picture */}
      <ReactiveBackdrop
        config={visuals}
        getFrame={getMeterFrame}
        progressPct={progressPct}
        currentTrack={currentTrack}
        nextTrack={nextTrack}
        powerProfile={settings.powerProfile}
        paused={inline3dVisible}
      />

      {/* Live Fullscreen 3D PBR Backdrop (strictly 1 WebGL context — paused when inline 3D tab is open) */}
      {show3dBackdrop && (
        <World3DViewport
          worldId={visuals.active3dWorldId}
          physics={visuals.worldPhysics}
          powerProfile={settings.powerProfile}
          quietMode={visuals.quietMode}
          getFrame={getMeterFrame}
          onSelectWorld={(active3dWorldId) => setVisuals((v) => ({ ...v, active3dWorldId }))}
          onUpdatePhysics={(worldPhysics) => setVisuals((v) => ({ ...v, worldPhysics }))}
          isBackdrop
        />
      )}

      <div className={`relative z-10 flex flex-col ${RESOLUTION_FRAME_CLASSES[settings.resolutionMode]}`}>
        {/* Clean 3-Zone Top Bar Contract (hidden in micro widget mode) */}
        {settings.resolutionMode !== 'widget' && (
          <header className="shrink-0 flex items-center justify-between gap-4 sm:gap-8 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => setSection('studio')}
              className="text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 font-display"
            >
              Elovibe
            </button>

            {/* Zone 2: Clean single-line navigation links (desktop/tablet) */}
            {!isCompactPlayer && (
              <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-5 text-sm font-medium">
                {(
                  [
                    { id: 'studio', label: 'Studio' },
                    { id: 'playlists', label: 'Playlists' },
                    { id: 'dsp', label: 'DSP & EQ' },
                    { id: 'visuals', label: 'Visuals' },
                    { id: 'galaxy', label: 'Galaxy' },
                    { id: 'dj', label: 'AI DJ' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`whitespace-nowrap shrink-0 px-2.5 py-1 rounded-md transition-colors ${
                      section === item.id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            )}

            {/* Zone 3: Single Primary Action */}
            <button
              type="button"
              onClick={() => {
                if (isCompactPlayer) {
                  setSettings((s) => ({ ...s, resolutionMode: 'hd-full' }));
                } else {
                  setSection(section === 'settings' ? 'studio' : 'settings');
                }
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                section === 'settings'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:border-[var(--accent)]'
              }`}
            >
              {isCompactPlayer ? 'Expand HD' : 'Settings'}
            </button>
          </header>
        )}

        {/* Mobile Secondary Horizontal Navigation Bar (zero character clipping on 390px) */}
        {!isCompactPlayer && settings.resolutionMode !== 'widget' && (
          <nav
            aria-label="Mobile navigation"
            className="flex md:hidden items-center gap-1.5 px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-deck)] overflow-x-auto shrink-0"
          >
            {(
              [
                { id: 'studio', label: 'Studio' },
                { id: 'playlists', label: 'Playlists' },
                { id: 'dsp', label: 'DSP & EQ' },
                { id: 'visuals', label: 'Visuals' },
                { id: 'galaxy', label: 'Galaxy' },
                { id: 'dj', label: 'AI DJ' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`whitespace-nowrap shrink-0 px-2.5 py-1 rounded-md text-xs font-medium ${
                  section === item.id
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}

        {/* Top ASTRA 4-Scope Analyzers + 70s Hi-Fi Stereo VU Meters */}
        {settings.showTopAnalyzers && settings.resolutionMode !== 'widget' && (
          <TopAnalyzersAndVu
            getFrame={getMeterFrame}
            vuStyle={settings.vuStyle}
            vuColor={settings.vuColor}
            quietMode={visuals.quietMode}
            powerProfile={settings.powerProfile}
            themeId={settings.themeId}
            compact={settings.resolutionMode === 'miniplayer' || settings.resolutionMode === 'mobile'}
            onToggleVuStyle={() =>
              setSettings((s) => ({
                ...s,
                vuStyle: s.vuStyle === 'analog-70s' ? 'led-bar' : 'analog-70s',
              }))
            }
            onChangeVuColor={(vuColor) => setSettings((s) => ({ ...s, vuColor }))}
          />
        )}

        {/* Brief dismissible notification banner for queue/playlist actions */}
        {statusNotice && settings.resolutionMode !== 'widget' && (
          <div className="px-4 py-1.5 bg-[var(--accent-soft)] border-b border-[var(--border-subtle)] text-xs text-[var(--text-primary)] flex items-center justify-between gap-2">
            <span className="truncate">{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main Workspace Stage (hidden in Miniplayer / Widget modes) */}
        {!isCompactPlayer && (
          <main className="flex-1 min-h-0 p-3 sm:p-3.5 overflow-y-auto">
            {section === 'studio' && (
              <div
                className={`grid gap-4 items-start ${
                  settings.resolutionMode === 'mobile'
                    ? 'grid-cols-1'
                    : 'grid-cols-1 lg:grid-cols-12'
                }`}
              >
                <div className={settings.resolutionMode === 'mobile' ? '' : 'lg:col-span-8 xl:col-span-9'}>
                  <LibraryStudioView
                    catalog={catalog}
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    bassEnergy={meters.bassEnergy}
                    livingArt={visuals.livingAlbumArt}
                    tasteProfile={tasteProfile}
                    resolutionMode={settings.resolutionMode}
                    onSelectTrack={(t) => playTrack(t, true)}
                    onAddToQueue={handleAddTrackToQueue}
                    onImportLocalFiles={handleImportLocalFiles}
                    onChangeResolution={(resolutionMode) => setSettings((s) => ({ ...s, resolutionMode }))}
                  />
                </div>
                <div className={settings.resolutionMode === 'mobile' ? '' : 'lg:col-span-4 xl:col-span-3'}>
                  <NowPlayingPanel
                    track={currentTrack}
                    nextTrack={nextTrack}
                    queue={queue}
                    currentIndex={currentIndex}
                    currentTime={currentTime}
                    isPlaying={isPlaying}
                    bassEnergy={meters.bassEnergy}
                    midEnergy={meters.midEnergy}
                    highEnergy={meters.highEnergy}
                    whyNote={whyNotes[currentTrack.id]}
                    weatherReport={weatherReport}
                    liveNotes={liveNotes}
                    spotlight={dsp.spotlight}
                    livingArt={visuals.livingAlbumArt}
                    beatReactiveType={visuals.beatReactiveType}
                    forkChoices={forkChoices}
                    onSelectTrack={(t) => playTrack(t, true)}
                    onPrevTrack={handlePrevTrack}
                    onNextTrack={handleNextTrack}
                    onDropTrackToQueue={handleDropTrackToQueue}
                    onReorderQueue={handleReorderQueue}
                    onSmartQueueAction={handleSmartQueueAction}
                    onSetSpotlight={(spotlight) => setDsp((prev) => ({ ...prev, spotlight }))}
                    onSavePostcard={(trackId, place, note) => {
                      setPostcards((prev) => [
                        { id: `pc-${Date.now()}`, trackId, place, note, createdAt: new Date().toISOString() },
                        ...prev,
                      ]);
                      setStatusNotice('Saved listening postcard to your collection.');
                    }}
                    onChooseFork={(chosen) => {
                      setQueue((prev) => [
                        ...prev.slice(0, currentIndex + 1),
                        chosen,
                        ...prev.slice(currentIndex + 1).filter((t) => t.id !== chosen.id),
                      ]);
                      setStatusNotice(`Next direction set: "${chosen.title}" queued up next.`);
                    }}
                    onSearchCover={(t) => void searchTrackCoverOnline(t, true)}
                    coverSearching={coverSearching}
                    internetEnabled={settings.internetEnabled}
                  />
                </div>
              </div>
            )}

            {section === 'playlists' && (
              <PlaylistsAndMuseumPanel
                catalog={catalog}
                playlists={playlists}
                postcards={postcards}
                playCounts={tasteProfile.playCounts}
                currentTrackId={currentTrack.id}
                onCreatePlaylist={(name, description, trackIds) => {
                  const pl: Playlist = {
                    id: `pl-${Date.now()}`,
                    name,
                    description,
                    trackIds,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    source: 'user',
                  };
                  setPlaylists((prev) => [pl, ...prev]);
                  setStatusNotice(`Created playlist "${name}".`);
                }}
                onUpdatePlaylist={(updated) =>
                  setPlaylists((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                }
                onDeletePlaylist={(id) => setPlaylists((prev) => prev.filter((p) => p.id !== id))}
                onRestorePlaylists={(restored) => setPlaylists(restored)}
                onPlayPlaylist={handlePlayPlaylist}
                onSelectTrack={(t) => playTrack(t, true)}
                onToggleOfflineTrack={(trackId) =>
                  setCatalog((prev) =>
                    prev.map((t) => (t.id === trackId ? { ...t, cachedOffline: !t.cachedOffline } : t))
                  )
                }
                onCachePlaylistOffline={(trackIds) => {
                  const set = new Set(trackIds);
                  setCatalog((prev) => prev.map((t) => (set.has(t.id) ? { ...t, cachedOffline: true } : t)));
                  setStatusNotice(`Cached ${trackIds.length} tracks locally for offline playback.`);
                }}
                onDeletePostcard={(id) => setPostcards((prev) => prev.filter((p) => p.id !== id))}
              />
            )}

            {section === 'dsp' && (
              <DspEffectsPanel
                dsp={dsp}
                spatialCanvasEnabled={visuals.spatialCanvasEnabled}
                onChange={setDsp}
                onToggleSpatialCanvas={() =>
                  setVisuals((v) => ({ ...v, spatialCanvasEnabled: !v.spatialCanvasEnabled }))
                }
              />
            )}

            {section === 'visuals' && (
              <VisualsAndThemesPanel
                visuals={visuals}
                activeThemeId={settings.themeId}
                adaptiveAlbumTheme={settings.adaptiveAlbumTheme}
                internetEnabled={settings.internetEnabled}
                powerProfile={settings.powerProfile}
                currentTrack={currentTrack}
                progressPct={progressPct}
                getFrame={getMeterFrame}
                getAudioCaptureStream={getAudioCaptureStream}
                onUpdateVisuals={setVisuals}
                onSelectTheme={(themeId) => setSettings((s) => ({ ...s, themeId }))}
                onToggleAdaptiveTheme={() =>
                  setSettings((s) => ({ ...s, adaptiveAlbumTheme: !s.adaptiveAlbumTheme }))
                }
                onInline3dChange={setInline3dVisible}
              />
            )}

            {section === 'galaxy' && (
              <MusicGalaxyPanel
                catalog={catalog}
                currentTrack={currentTrack}
                playlists={playlists}
                activePlaylistId={activePlaylistId}
                missions={missions}
                playCounts={tasteProfile.playCounts}
                onSelectTrack={(t) => playTrack(t, true)}
                onPlayPlaylist={handlePlayPlaylist}
              />
            )}

            {section === 'dj' && (
              <AiDjAndSocialPanel
                catalog={catalog}
                tasteProfile={tasteProfile}
                recipes={recipes}
                internetEnabled={settings.internetEnabled}
                onApplyMix={handleApplyMix}
                onSaveMixAsPlaylist={handleSaveMixAsPlaylist}
                onSaveRecipe={(r) =>
                  setRecipes((prev) => [
                    { ...r, id: `rec-${Date.now()}`, createdAt: new Date().toISOString() },
                    ...prev,
                  ])
                }
                onDeleteRecipe={(id) => setRecipes((prev) => prev.filter((r) => r.id !== id))}
                onSyncTrackBroadcast={(trackId, roomCode) => {
                  if (typeof BroadcastChannel !== 'undefined') {
                    const ch = new BroadcastChannel(`elovibe-room-${roomCode}`);
                    ch.postMessage({ type: 'sync-track', trackId });
                    ch.close();
                  }
                }}
              />
            )}

            {section === 'settings' && (
              <SettingsAndStatsPanel
                settings={settings}
                tasteProfile={tasteProfile}
                catalog={catalog}
                threeStatus={threeStatus}
                threeBusy={threeBusy}
                onCheckThreeUpgrade={(autoUpgrade) => checkThreeJsUpdate(autoUpgrade, true)}
                onUpdateSettings={setSettings}
                onUpdateTaste={setTasteProfile}
                onResetTasteProfile={() => {
                  setTasteProfile({ ...DEFAULT_TASTE_PROFILE, playCounts: {} });
                  setStatusNotice('Listening profile and play history reset.');
                }}
                onVoiceCommand={handleVoiceCommand}
              />
            )}
          </main>
        )}

        {/* Bottom Hardware Control Deck (scriptwizards.org/kit components) */}
        <HardwareDeck
          track={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          volume={volume}
          shuffle={shuffle}
          repeat={repeat}
          dsp={dsp}
          vuLeft={meters.vuLeft}
          vuRight={meters.vuRight}
          peakLeft={meters.peakLeft}
          peakRight={meters.peakRight}
          bassEnergy={meters.bassEnergy}
          resolutionMode={settings.resolutionMode}
          onTogglePlay={handleTogglePlay}
          onPrevTrack={handlePrevTrack}
          onNextTrack={handleNextTrack}
          onSeek={handleSeek}
          onVolumeChange={setVolume}
          onToggleShuffle={() => setShuffle((v) => !v)}
          onToggleRepeat={() => setRepeat((v) => !v)}
          onUpdateDsp={(patch) => setDsp((prev) => ({ ...prev, ...patch }))}
          onOpenDsp={() => setSection('dsp')}
          onExpandFull={() => setSettings((s) => ({ ...s, resolutionMode: 'hd-full' }))}
          onDropTrackId={handleDropTrackToDeck}
          onDropFilesDataTransfer={(dt) => void handleDropFilesDataTransfer(dt)}
        />
      </div>
    </div>
  );
}
