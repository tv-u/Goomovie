import Hls from 'hls.js';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flag,
  Maximize,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Server,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {QualitySheet, ServersSheet} from './PlayerSheets';
import {SPEED_OPTIONS, SUBTITLE_OPTIONS, buildFrameXTVEmbedUrl} from '../lib/framextv';
import {getTranslations} from '../lib/i18n';
import {sendPlayerCommand, subscribePlayerEvents} from '../lib/player-sdk';
import {
  DEFAULT_QUALITY_OPTIONS,
  STARTUP_TIMEOUT_MS,
  buildAvailableSources,
  hasSeenSessionAd,
  isValidAuthorizedHttpsUrl,
  loadCustomHlsSources,
  loadLastQuality,
  loadLastWorkingSource,
  markSessionAdSeen,
  pickNextMonetagDirectLink,
  removeCustomHlsSource,
  saveCustomHlsSource,
  saveLastQuality,
  saveLastWorkingSource,
  type QualityOption,
} from '../lib/sources';
import {formatTime, saveIssueReport} from '../lib/storage';
import type {
  AudioLanguageTag,
  AuthorizedHlsSource,
  MediaItem,
  MediaType,
  PlayerEventPayload,
  ServerState,
  StreamSource,
  UserPreferences,
} from '../types';

const TIMEOUT_SECONDS = Math.round(STARTUP_TIMEOUT_MS / 1000);

interface FrameXTVPlayerProps {
  mediaType: MediaType;
  tmdbId: string;
  item?: MediaItem;
  season?: number;
  episode?: number;
  startTime?: number;
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onProgress: (payload: {
    currentTime: number;
    duration: number;
    season?: number;
    episode?: number;
  }) => void;
  onEpisodeChange: (season: number, episode: number) => void;
  onNavigate: (path: string) => void;
}

const AUDIO_FILTER_TAGS: ('All' | AudioLanguageTag)[] = [
  'All',
  'English',
  'Hindi',
  'Japanese',
  'Korean',
  'Multi-Audio',
];

export function FrameXTVPlayer({
  mediaType,
  tmdbId,
  item,
  season = 1,
  episode = 1,
  startTime = 0,
  prefs,
  onUpdatePrefs,
  onProgress,
  onEpisodeChange,
  onNavigate,
}: FrameXTVPlayerProps) {
  const t = getTranslations(prefs.uiLang);
  const mediaKey = mediaType === 'tv' ? `tv:${tmdbId}:${season}:${episode}` : `movie:${tmdbId}`;

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const failedIdsRef = useRef<Set<string>>(new Set());
  const sourceStatesRef = useRef<Record<string, ServerState>>({});
  const isPlayingRef = useRef<boolean>(false);
  const pendingAdReturnRef = useRef<boolean>(false);

  const [customHls, setCustomHls] = useState<AuthorizedHlsSource[]>(() =>
    loadCustomHlsSources(tmdbId),
  );
  const allSources = useMemo(
    () => buildAvailableSources(item, customHls),
    [item, customHls],
  );

  const [audioFilter, setAudioFilter] = useState<'All' | AudioLanguageTag>('All');
  const [lastWorkingId, setLastWorkingId] = useState<string | null>(() =>
    loadLastWorkingSource(mediaKey),
  );

  const initialSourceId = useMemo(() => {
    const remembered = loadLastWorkingSource(mediaKey);
    if (remembered && allSources.some((s) => s.id === remembered)) return remembered;
    const prefMatch = allSources.find((s) => s.provider === prefs.defaultProvider);
    return prefMatch?.id || allSources[0]?.id || 'fx-vega';
  }, [mediaKey, allSources, prefs.defaultProvider]);

  const [activeSourceId, setActiveSourceId] = useState<string>(initialSourceId);
  const [sourceStates, setSourceStates] = useState<Record<string, ServerState>>({});
  const [elapsedWaitSec, setElapsedWaitSec] = useState<number>(0);
  const [allFailed, setAllFailed] = useState<boolean>(false);

  // Once-per-session sponsored play gate on the active streaming server window
  const [adGateCleared, setAdGateCleared] = useState<boolean>(() =>
    hasSeenSessionAd(mediaKey),
  );
  const [forceAutoplay, setForceAutoplay] = useState<boolean>(false);
  const [monetagLink] = useState<string>(() => pickNextMonetagDirectLink());

  const [subtitle, setSubtitle] = useState<string>(prefs.defaultSub);
  const [speed, setSpeed] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(prefs.muted);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(startTime);
  const [duration, setDuration] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const [showAddHls, setShowAddHls] = useState<boolean>(false);
  const [hlsLabelInput, setHlsLabelInput] = useState<string>('');
  const [hlsUrlInput, setHlsUrlInput] = useState<string>('');
  const [hlsAudioInput, setHlsAudioInput] = useState<AudioLanguageTag>('Hindi');
  const [hlsError, setHlsError] = useState<string>('');

  const [showReport, setShowReport] = useState<boolean>(false);
  const [reportReason, setReportReason] = useState<string>('Stream did not load');
  const [reportNotes, setReportNotes] = useState<string>('');
  const [reportSaved, setReportSaved] = useState<boolean>(false);

  const [serversOpen, setServersOpen] = useState<boolean>(false);
  const [qualityOpen, setQualityOpen] = useState<boolean>(false);
  const [selectedQualityId, setSelectedQualityId] = useState<string>(() => loadLastQuality());
  const [hlsLevels, setHlsLevels] = useState<QualityOption[]>([]);

  const activeSource: StreamSource =
    allSources.find((s) => s.id === activeSourceId) || allSources[0];

  const activeState: ServerState = sourceStates[activeSource?.id || ''] || 'ready';

  // Keep refs synchronized for safe timeout callbacks
  useEffect(() => {
    sourceStatesRef.current = sourceStates;
  }, [sourceStates]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const visibleSources = useMemo(() => {
    if (audioFilter === 'All') return allSources;
    return allSources.filter((s) => s.audioTags.includes(audioFilter));
  }, [allSources, audioFilter]);

  const showNotice = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

  const clearStartupTimer = useCallback(() => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const markSourceState = useCallback((id: string, state: ServerState) => {
    sourceStatesRef.current = {...sourceStatesRef.current, [id]: state};
    setSourceStates((prev) => (prev[id] === state ? prev : {...prev, [id]: state}));
  }, []);

  const markWorkingSource = useCallback(
    (id: string) => {
      failedIdsRef.current.delete(id);
      setAllFailed(false);
      markSourceState(id, 'connected');
      setLastWorkingId(id);
      saveLastWorkingSource(mediaKey, id);
      clearStartupTimer();
    },
    [markSourceState, mediaKey, clearStartupTimer],
  );

  const triggerFailover = useCallback(
    (failedId: string, reason: string) => {
      // Never interrupt an active playing stream
      if (isPlayingRef.current || sourceStatesRef.current[failedId] === 'connected') {
        return;
      }

      clearStartupTimer();
      failedIdsRef.current.add(failedId);
      markSourceState(failedId, 'error');
      setIsLoaded(true);

      if (!prefs.autoFailover) {
        setAllFailed(true);
        showNotice(`${reason} Auto failover is off — choose another server manually.`);
        return;
      }

      const candidate = allSources.find(
        (s) => s.id !== failedId && !failedIdsRef.current.has(s.id),
      );
      if (candidate) {
        setAllFailed(false);
        showNotice(`${reason} Switching to ${candidate.label}…`);
        setActiveSourceId(candidate.id);
      } else {
        setAllFailed(true);
        showNotice(`${reason} All available servers failed. Retry or select a server manually.`);
      }
    },
    [allSources, clearStartupTimer, markSourceState, prefs.autoFailover, showNotice],
  );

  const unlockPlaybackAfterGate = useCallback(() => {
    markSessionAdSeen(mediaKey);
    setAdGateCleared(true);
    setForceAutoplay(true);
    setAllFailed(false);
    showNotice(`Starting ${activeSource?.label || 'active server'}…`);
  }, [activeSource?.label, mediaKey, showNotice]);

  // Listen for return from sponsored partner tab (mobile back / tab switch) and start playback
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && pendingAdReturnRef.current) {
        pendingAdReturnRef.current = false;
        unlockPlaybackAfterGate();
        // Gently nudge active HLS or frameXTV player once visible
        if (activeSource?.kind === 'hls' && videoRef.current) {
          void videoRef.current.play().catch(() => {});
        } else {
          sendPlayerCommand(iframeRef.current, {command: 'play'});
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [activeSource?.kind, unlockPlaybackAfterGate]);

  // Sync custom HLS list, ad gate state, and last working source when media changes
  useEffect(() => {
    clearStartupTimer();
    failedIdsRef.current.clear();
    setAllFailed(false);
    setAdGateCleared(hasSeenSessionAd(mediaKey));
    setForceAutoplay(false);
    pendingAdReturnRef.current = false;
    setCustomHls(loadCustomHlsSources(tmdbId));
    const remembered = loadLastWorkingSource(mediaKey);
    setLastWorkingId(remembered);
    if (remembered && allSources.some((s) => s.id === remembered)) {
      setActiveSourceId(remembered);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaKey, tmdbId]);

  const qualityOptions = useMemo<QualityOption[]>(() => {
    if (activeSource?.kind === 'hls' && hlsLevels.length > 0) {
      return [
        {id: 'auto', label: 'Auto', kind: 'auto'},
        ...hlsLevels,
        {id: 'audio-hi', label: 'Auto (Hindi)', kind: 'audio-pref', subLang: 'hi'},
        {id: 'audio-en', label: 'Auto (English)', kind: 'audio-pref', subLang: 'en'},
      ];
    }
    return DEFAULT_QUALITY_OPTIONS;
  }, [activeSource, hlsLevels]);

  const handleSelectQuality = useCallback(
    (opt: QualityOption) => {
      setSelectedQualityId(opt.id);
      saveLastQuality(opt.id);
      setQualityOpen(false);

      if (opt.kind === 'hls-level' && hlsRef.current && typeof opt.hlsLevelIndex === 'number') {
        hlsRef.current.currentLevel = opt.hlsLevelIndex;
        showNotice(`Switched HLS quality to ${opt.label}.`);
      } else if (opt.kind === 'auto' && hlsRef.current) {
        hlsRef.current.currentLevel = -1;
        showNotice('HLS quality set to Auto.');
      } else if (opt.kind === 'audio-pref' && opt.subLang) {
        setSubtitle(opt.subLang);
        onUpdatePrefs({defaultSub: opt.subLang});
        sendPlayerCommand(iframeRef.current, {command: 'setSubtitle', value: opt.subLang});
        if (opt.subLang === 'hi') setAudioFilter('Hindi');
        if (opt.subLang === 'en') setAudioFilter('English');
        showNotice(`Selected ${opt.label}.`);
      } else if (opt.kind === 'mirror-slot' && opt.mirrorIndex) {
        sendPlayerCommand(iframeRef.current, {
          command: 'setProvider',
          value: `mirror-${opt.mirrorIndex}`,
        });
        showNotice(`Requested ${opt.label} from player.`);
      } else {
        showNotice(`Quality set to ${opt.label}.`);
      }
    },
    [onUpdatePrefs, showNotice],
  );

  const embedUrl = useMemo(() => {
    if (activeSource?.kind !== 'framextv') return null;
    return buildFrameXTVEmbedUrl({
      mediaType,
      tmdbId,
      season: mediaType === 'tv' ? season : undefined,
      episode: mediaType === 'tv' ? episode : undefined,
      autoplay: forceAutoplay || prefs.autoplay,
      muted,
      controls: true,
      progress: true,
      skipIntro: true,
      autoskip: prefs.autoSkipIntro,
      episodeSelector: mediaType === 'tv',
      nextEpisode: mediaType === 'tv',
      defaultSub: subtitle,
      provider: activeSource.provider || 'vega',
      color: '00a8ff',
      t: startTime > 5 ? startTime : undefined,
      speed: speed !== 1 ? speed : undefined,
      title: item?.title,
      poster: item?.poster && /^https:\/\//.test(item.poster) ? item.poster : undefined,
    });
  }, [
    activeSource,
    mediaType,
    tmdbId,
    season,
    episode,
    forceAutoplay,
    prefs.autoplay,
    prefs.autoSkipIntro,
    muted,
    subtitle,
    startTime,
    speed,
    item,
  ]);

  // Strict 5-second startup failover monitor (runs only after ad gate clears and when not exhausted)
  useEffect(() => {
    if (!activeSource || !adGateCleared || allFailed) return;

    const currentId = activeSource.id;
    setIsLoaded(false);
    setElapsedWaitSec(0);
    markSourceState(currentId, 'buffering');

    const startMs = Date.now();
    const tick = window.setInterval(() => {
      const sec = Math.min(TIMEOUT_SECONDS, Math.floor((Date.now() - startMs) / 1000));
      setElapsedWaitSec(sec);
    }, 500);

    clearStartupTimer();
    timeoutRef.current = window.setTimeout(() => {
      const currentStatus = sourceStatesRef.current[currentId];
      if (currentStatus === 'connected' || currentStatus === 'ready' || isPlayingRef.current) {
        return;
      }
      triggerFailover(currentId, `${activeSource.label} timed out after ${TIMEOUT_SECONDS}s.`);
    }, STARTUP_TIMEOUT_MS);

    return () => {
      window.clearInterval(tick);
      clearStartupTimer();
    };
  }, [activeSource, adGateCleared, allFailed, reloadNonce, markSourceState, triggerFailover, clearStartupTimer]);

  // Real HLS.js attachment when an Authorized HLS source is selected and gate is cleared
  useEffect(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (!adGateCleared || allFailed || activeSource?.kind !== 'hls' || !activeSource.hlsUrl) return;
    const video = videoRef.current;
    if (!video) return;

    const url = activeSource.hlsUrl;
    if (!isValidAuthorizedHttpsUrl(url)) {
      triggerFailover(activeSource.id, 'Invalid stream URL protocol (HTTPS required).');
      return;
    }

    const onReady = () => {
      setIsLoaded(true);
      markWorkingSource(activeSource.id);
      if (startTime > 5 && video.duration > startTime) {
        video.currentTime = startTime;
      }
      if (forceAutoplay || prefs.autoplay) {
        void video.play().catch(() => {
          setIsPlaying(false);
        });
      }
    };

    const onWaiting = () => markSourceState(activeSource.id, 'buffering');
    const onPlaying = () => {
      setIsPlaying(true);
      markWorkingSource(activeSource.id);
    };
    const onPause = () => setIsPlaying(false);
    const onTimeUpdate = () => {
      const ct = video.currentTime || 0;
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      setCurrentTime(ct);
      if (dur > 0) setDuration(dur);
      if (Math.floor(ct) % 5 === 0) {
        onProgress({
          currentTime: ct,
          duration: dur,
          season: mediaType === 'tv' ? season : undefined,
          episode: mediaType === 'tv' ? episode : undefined,
        });
      }
    };
    const onError = () => {
      triggerFailover(activeSource.id, 'HLS playback error detected.');
    };

    video.addEventListener('canplay', onReady);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('stalled', onWaiting);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('pause', onPause);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('error', onError);

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url;
    } else if (Hls.isSupported()) {
      const hls = new Hls({enableWorker: true, lowLatencyMode: false});
      hlsRef.current = hls;
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        const levels: QualityOption[] = (data.levels || [])
          .map((lvl, idx) => ({
            id: `hls-lvl-${idx}`,
            label: lvl.height ? `${lvl.height}p` : `Track ${idx + 1}`,
            kind: 'hls-level' as const,
            hlsLevelIndex: idx,
          }))
          .sort((a, b) => (parseInt(b.label, 10) || 0) - (parseInt(a.label, 10) || 0));
        setHlsLevels(levels);
        onReady();
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          hls.destroy();
          hlsRef.current = null;
          triggerFailover(activeSource.id, `HLS error (${data.details}).`);
        }
      });
    } else {
      triggerFailover(activeSource.id, 'HLS is not supported in this browser.');
    }

    return () => {
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('stalled', onWaiting);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('error', onError);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [
    adGateCleared,
    allFailed,
    activeSource,
    reloadNonce,
    startTime,
    forceAutoplay,
    prefs.autoplay,
    mediaType,
    season,
    episode,
    markWorkingSource,
    markSourceState,
    triggerFailover,
    onProgress,
  ]);

  // Secure origin- and source-validated frameXTV PostMessage listener
  useEffect(() => {
    return subscribePlayerEvents(
      () => iframeRef.current,
      (payload: PlayerEventPayload) => {
        switch (payload.event) {
          case 'frameXTV:ready':
            setIsLoaded(true);
            if (activeSource?.kind === 'framextv') {
              markWorkingSource(activeSource.id);
              showNotice(`${activeSource.label} connected.`);
            }
            break;
          case 'frameXTV:play':
            setIsPlaying(true);
            if (activeSource?.kind === 'framextv') {
              markWorkingSource(activeSource.id);
            }
            break;
          case 'frameXTV:pause':
            setIsPlaying(false);
            break;
          case 'frameXTV:progress': {
            const ct = payload.currentTime ?? 0;
            const dur = payload.duration ?? 0;
            setCurrentTime(ct);
            if (dur > 0) setDuration(dur);
            onProgress({
              currentTime: ct,
              duration: dur,
              season: payload.season ?? (mediaType === 'tv' ? season : undefined),
              episode: payload.episode ?? (mediaType === 'tv' ? episode : undefined),
            });
            break;
          }
          case 'frameXTV:episodechange':
            if (payload.season && payload.episode) {
              onEpisodeChange(payload.season, payload.episode);
            }
            break;
          case 'frameXTV:ended':
            setIsPlaying(false);
            onProgress({
              currentTime: duration || currentTime,
              duration: duration || currentTime,
              season: mediaType === 'tv' ? season : undefined,
              episode: mediaType === 'tv' ? episode : undefined,
            });
            showNotice('Playback finished.');
            break;
        }
      },
    );
  }, [activeSource, mediaType, season, episode, duration, currentTime, markWorkingSource, onProgress, onEpisodeChange, showNotice]);

  const handleRetryAllServers = useCallback(() => {
    failedIdsRef.current.clear();
    setAllFailed(false);
    setSourceStates({});
    sourceStatesRef.current = {};
    const first = allSources[0];
    if (first) {
      setActiveSourceId(first.id);
    }
    setReloadNonce((n) => n + 1);
    showNotice(`Retrying ${first?.label || 'primary server'}…`);
  }, [allSources, showNotice]);

  const issueCommand = useCallback(
    (label: string, cmd: Parameters<typeof sendPlayerCommand>[1]) => {
      if (!adGateCleared) {
        unlockPlaybackAfterGate();
        return;
      }
      if (activeSource?.kind === 'hls' && videoRef.current) {
        const v = videoRef.current;
        if (cmd.command === 'play') void v.play();
        if (cmd.command === 'pause') v.pause();
        if (cmd.command === 'seekBy') v.currentTime = Math.max(0, v.currentTime + cmd.value);
        if (cmd.command === 'setVolume') v.muted = cmd.value === 0;
        if (cmd.command === 'setSpeed') v.playbackRate = cmd.value;
        showNotice(`Applied ${label} to HLS player.`);
        return;
      }
      const ok = sendPlayerCommand(iframeRef.current, cmd);
      showNotice(ok ? `Sent ${label} command to frameXTV player.` : 'Player frame is not ready yet.');
    },
    [adGateCleared, activeSource, showNotice, unlockPlaybackAfterGate],
  );

  const handleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  }, []);

  const handleAddCustomHls = (e: React.FormEvent) => {
    e.preventDefault();
    setHlsError('');
    const url = hlsUrlInput.trim();
    if (!isValidAuthorizedHttpsUrl(url)) {
      setHlsError('Please enter a valid https:// stream URL (.m3u8 or .mp4).');
      return;
    }
    const entry: AuthorizedHlsSource = {
      id: `hls-${Date.now()}`,
      label: hlsLabelInput.trim() || `Authorized HLS (${hlsAudioInput})`,
      url,
      audioTags: [hlsAudioInput],
      quality: 'HLS',
    };
    const next = saveCustomHlsSource(tmdbId, entry);
    setCustomHls(next);
    setAllFailed(false);
    setActiveSourceId(entry.id);
    setHlsLabelInput('');
    setHlsUrlInput('');
    setShowAddHls(false);
    showNotice(`Added ${entry.label} and switched playback.`);
  };

  const handleRemoveCustomHls = (id: string) => {
    const next = removeCustomHlsSource(tmdbId, id);
    setCustomHls(next);
    if (activeSourceId === id) {
      setActiveSourceId(allSources.find((s) => s.id !== id)?.id || 'fx-vega');
    }
  };

  const currentSeasonMeta = item?.seasons?.find((s) => s.seasonNumber === season);
  const maxEpInSeason = currentSeasonMeta?.episodeCount ?? 24;

  const goPrevEpisode = () => {
    if (episode > 1) {
      onNavigate(`/watch/tv/${tmdbId}/${season}/${episode - 1}`);
    } else if (season > 1) {
      const prevSeason = item?.seasons?.find((s) => s.seasonNumber === season - 1);
      onNavigate(`/watch/tv/${tmdbId}/${season - 1}/${prevSeason?.episodeCount ?? 1}`);
    }
  };

  const goNextEpisode = () => {
    if (episode < maxEpInSeason) {
      onNavigate(`/watch/tv/${tmdbId}/${season}/${episode + 1}`);
    } else if (item?.seasons?.some((s) => s.seasonNumber === season + 1)) {
      onNavigate(`/watch/tv/${tmdbId}/${season + 1}/1`);
    } else {
      issueCommand('next episode', {command: 'nextEpisode'});
    }
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    saveIssueReport({
      mediaType,
      mediaId: tmdbId,
      title: item?.title ?? `TMDB ${tmdbId}`,
      season: mediaType === 'tv' ? season : undefined,
      episode: mediaType === 'tv' ? episode : undefined,
      provider: activeSource?.label || 'unknown',
      reason: reportReason,
      notes: reportNotes.trim(),
    });
    setReportSaved(true);
    setReportNotes('');
    window.setTimeout(() => {
      setShowReport(false);
      setReportSaved(false);
    }, 1800);
  };

  const stateLabel = (st: ServerState) => {
    if (st === 'connected') return t.player.connected;
    if (st === 'ready') return t.player.ready;
    if (st === 'buffering') return t.player.buffering;
    if (st === 'error') return t.player.error;
    return t.player.standby;
  };

  const stateColor = (st: ServerState) => {
    if (st === 'connected') return 'text-[#20D99A]';
    if (st === 'ready') return 'text-[#00E5FF]';
    if (st === 'buffering') return 'text-amber-300';
    if (st === 'error') return 'text-[#F044A4]';
    return 'text-[#AAB6C8]';
  };

  if (activeSource?.kind === 'framextv' && !embedUrl) {
    return (
      <div className="rounded-2xl border border-[#F044A4]/35 bg-[#0D1422] p-8 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-[#F044A4]" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-semibold text-white">
          Invalid TMDB Identifier
        </h2>
      </div>
    );
  }

  const posterBackdrop = item?.backdrop || item?.poster || '';

  return (
    <div className="space-y-4">
      {/* Ultra-Premium Cinematic Player Container */}
      <div
        ref={containerRef}
        className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#00A8FF]/30 bg-[#04070D] shadow-[0_24px_80px_-24px_rgba(0,168,255,0.4)]"
      >
        {/* Subtle outer top gradient hairline */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[2px] bg-gradient-to-r from-[#00A8FF] via-[#00E5FF] to-[#8758FF]" />

        {/* Once-per-session Sponsored Play Gate on the active streaming server window */}
        {!adGateCleared ? (
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#070B14]">
            {posterBackdrop && /^https:\/\//.test(posterBackdrop) && (
              <img
                src={posterBackdrop}
                alt={item?.title || 'Player backdrop'}
                className="absolute inset-0 h-full w-full object-cover opacity-35 scale-105 blur-[2px]"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/65 to-[#0D1422]/60" />

            <div className="relative z-10 mx-4 flex max-w-md flex-col items-center rounded-2xl border border-[#00A8FF]/35 bg-[#0D1422]/85 px-6 py-7 text-center backdrop-blur-xl shadow-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-lg border border-[#00E5FF]/30 bg-[#00A8FF]/15 px-3 py-1 text-[11px] font-semibold text-[#00E5FF]">
                <Server className="h-3.5 w-3.5" aria-hidden="true" />
                Active Server: {activeSource?.label || 'Vega'}
              </div>

              <h2 className="font-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
                {item?.title || `TMDB ${tmdbId}`}
              </h2>
              <p className="mt-1.5 text-xs text-[#AAB6C8]">
                Click Play to open a one-time partner tab for this session, then return right back for instant playback on {activeSource?.label || 'your active server'}.
              </p>

              <div className="mt-5 flex flex-col items-center gap-2.5 w-full sm:w-auto">
                <a
                  href={monetagLink}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() => {
                    pendingAdReturnRef.current = true;
                    markSessionAdSeen(mediaKey);
                    // Also unlock right away after a short beat so popup-blocked browsers never get stuck
                    window.setTimeout(() => {
                      unlockPlaybackAfterGate();
                    }, 300);
                  }}
                  className="btn-primary h-12 w-full px-8 text-sm sm:w-auto"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Play Now
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                </a>

                <div className="flex items-center gap-3 text-[11px] text-[#AAB6C8]">
                  <span>Sponsored · Once per session</span>
                  <span aria-hidden="true">•</span>
                  <button
                    type="button"
                    onClick={unlockPlaybackAfterGate}
                    className="font-semibold text-[#00E5FF] hover:underline cursor-pointer"
                  >
                    Skip & Play
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : allFailed ? (
          /* Exhausted / Error Panel */
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#070B14] px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F044A4]/40 bg-[#F044A4]/15 text-[#F044A4]">
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-white">
              Unable to connect to servers
            </h3>
            <p className="mt-1.5 max-w-md text-xs text-[#AAB6C8]">
              {statusMessage || `All checked servers timed out after ${TIMEOUT_SECONDS} seconds. You can retry all servers or pick one manually.`}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleRetryAllServers}
                className="btn-primary h-10 px-5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry All Servers
              </button>
              <button
                type="button"
                onClick={() => setServersOpen(true)}
                className="btn-secondary h-10 px-5 text-xs"
              >
                <Server className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
                Choose Server Manually
              </button>
            </div>
          </div>
        ) : (
          <>
            {!isLoaded && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#070B14]/95 px-6 text-center backdrop-blur-sm">
                <div className="relative h-12 w-12">
                  <div className="absolute inset-0 rounded-full border-2 border-[#141F32]" />
                  <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#00E5FF] border-r-[#8758FF]" />
                </div>
                <p className="mt-4 text-sm font-bold text-white">
                  Connecting to {activeSource?.label} · {stateLabel(activeState)}
                </p>
                <p className="mt-1 font-mono text-xs text-[#00E5FF] tabular-nums">
                  {t.player.startupTimeout}: {elapsedWaitSec}s / {TIMEOUT_SECONDS}s
                </p>
                <div className="mt-3 h-1 w-44 overflow-hidden rounded-full bg-[#141F32]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00A8FF] via-[#00E5FF] to-[#8758FF] transition-all duration-300"
                    style={{width: `${Math.min(100, (elapsedWaitSec / TIMEOUT_SECONDS) * 100)}%`}}
                  />
                </div>
              </div>
            )}

            {activeSource?.kind === 'hls' ? (
              <video
                key={`${activeSource.hlsUrl}:${reloadNonce}`}
                ref={videoRef}
                controls
                playsInline
                muted={muted}
                className="h-full w-full bg-black"
              />
            ) : (
              <iframe
                key={`${embedUrl}:${reloadNonce}`}
                ref={iframeRef}
                id="framextv-player"
                src={embedUrl || ''}
                title={`${item?.title ?? `TMDB ${tmdbId}`} embedded player`}
                className="h-full w-full border-0"
                allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                allowFullScreen
                referrerPolicy="origin"
                onLoad={() => {
                  setIsLoaded(true);
                  if (activeSource) {
                    if (sourceStatesRef.current[activeSource.id] !== 'connected') {
                      markSourceState(activeSource.id, 'ready');
                    }
                    setLastWorkingId(activeSource.id);
                    saveLastWorkingSource(mediaKey, activeSource.id);
                    clearStartupTimer();
                  }
                }}
                onError={() => {
                  if (activeSource) {
                    triggerFailover(activeSource.id, `${activeSource.label} failed to load.`);
                  }
                }}
              />
            )}
          </>
        )}
      </div>

      {/* Ultra-Premium Transport & Server Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D1422] px-4 py-3 shadow-lg">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => issueCommand('play', {command: 'play'})}
            className="btn-primary h-9 px-3.5 text-xs"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            Play
          </button>
          <button
            type="button"
            onClick={() => issueCommand('pause', {command: 'pause'})}
            className="btn-secondary h-9 px-3 text-xs"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            Pause
          </button>
          <button
            type="button"
            onClick={() => issueCommand('-15s', {command: 'seekBy', value: -15})}
            aria-label="Seek back 15 seconds"
            className="btn-secondary h-9 px-2.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            15s
          </button>
          <button
            type="button"
            onClick={() => issueCommand('+15s', {command: 'seekBy', value: 15})}
            aria-label="Seek forward 15 seconds"
            className="btn-secondary h-9 px-2.5 text-xs"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            15s
          </button>
          <button
            type="button"
            onClick={() => {
              const nextMuted = !muted;
              setMuted(nextMuted);
              onUpdatePrefs({muted: nextMuted});
              issueCommand(nextMuted ? 'mute' : 'unmute', {
                command: 'setVolume',
                value: nextMuted ? 0 : 1,
              });
            }}
            aria-label={muted ? 'Unmute player' : 'Mute player'}
            className="btn-icon h-9 w-9"
          >
            {muted ? <VolumeX className="h-4 w-4 text-[#F044A4]" /> : <Volume2 className="h-4 w-4 text-[#00E5FF]" />}
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeSource) failedIdsRef.current.delete(activeSource.id);
              setAllFailed(false);
              setReloadNonce((n) => n + 1);
              showNotice(`Reloading ${activeSource?.label}.`);
            }}
            className="btn-secondary h-9 px-3 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.player.reload}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mediaType === 'tv' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevEpisode}
                disabled={season === 1 && episode === 1}
                className="btn-secondary h-9 px-2.5 text-xs disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                onClick={goNextEpisode}
                className="btn-secondary h-9 px-2.5 text-xs"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => issueCommand('next episode', {command: 'nextEpisode'})}
                aria-label="Skip to next episode"
                className="btn-icon h-9 w-9"
              >
                <SkipForward className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setServersOpen(true)}
            className="btn-secondary h-9 border-[#00A8FF]/45 bg-[#00A8FF]/10 px-3.5 text-xs font-bold text-white whitespace-nowrap"
          >
            <Server className="h-3.5 w-3.5 text-[#20D99A]" aria-hidden="true" />
            {activeSource?.label || 'Servers'}
          </button>
          <button
            type="button"
            onClick={() => setQualityOpen(true)}
            className="btn-secondary h-9 border-[#8758FF]/40 bg-[#8758FF]/10 px-3 text-xs text-white whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#c4b0ff]" aria-hidden="true" />
            {qualityOptions.find((q) => q.id === selectedQualityId)?.label || 'Auto'}
          </button>
          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Toggle fullscreen"
            className="btn-icon h-9 w-9"
          >
            <Maximize className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowReport((v) => !v)}
            className="btn-secondary h-9 px-3 text-xs"
          >
            <Flag className="h-3.5 w-3.5 text-[#F044A4]" aria-hidden="true" />
            {t.player.reportIssue}
          </button>
        </div>
      </div>

      {/* Connected / Ready / Standby Server Selection Panel */}
      <div className="rounded-2xl border border-white/10 bg-[#0D1422] p-5 space-y-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Server className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
              {t.player.servers}
            </h2>
            <p className="text-xs text-[#AAB6C8]">
              Documented frameXTV providers and authorized HTTPS HLS streams — honest states with {TIMEOUT_SECONDS}s auto failover.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141F32] px-3 py-1.5 text-xs font-medium text-white cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.autoFailover}
                onChange={(e) => onUpdatePrefs({autoFailover: e.target.checked})}
                className="rounded accent-[#00E5FF]"
              />
              {t.player.autoFailover}
            </label>
            <button
              type="button"
              onClick={() => setShowAddHls((v) => !v)}
              className="btn-secondary h-8 px-3 text-xs"
            >
              <Plus className="h-3.5 w-3.5 text-[#20D99A]" aria-hidden="true" />
              {t.player.addHls}
            </button>
          </div>
        </div>

        {/* Audio Language Filter */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="mr-1 font-medium text-[#AAB6C8]">{t.player.audioFilter}</span>
          {AUDIO_FILTER_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setAudioFilter(tag)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                audioFilter === tag
                  ? 'bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] text-[#04101f] shadow-[0_6px_18px_-8px_rgba(0,229,255,0.75)]'
                  : 'border border-white/10 bg-[#141F32] text-[#AAB6C8] hover:border-[#00A8FF]/45 hover:text-white'
              }`}
            >
              {tag === 'All' ? t.player.allAudio : tag}
            </button>
          ))}
        </div>

        {/* Server Cards Grid */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSources.map((src) => {
            const isSelected = src.id === activeSource?.id;
            const st: ServerState = isSelected
              ? activeState
              : sourceStates[src.id] === 'error'
                ? 'error'
                : ['fx-vega', 'fx-nebula', 'fx-sirius', 'fx-solis'].includes(src.id) || src.kind === 'hls'
                  ? 'ready'
                  : 'standby';
            const isRemembered = lastWorkingId === src.id;

            return (
              <div
                key={src.id}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3.5 transition-all ${
                  isSelected
                    ? st === 'connected'
                      ? 'server-card-connected'
                      : 'server-card-active'
                    : 'border-white/10 bg-[#141F32]/75 hover:border-[#00A8FF]/50 hover:bg-[#141F32]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    failedIdsRef.current.delete(src.id);
                    setAllFailed(false);
                    setActiveSourceId(src.id);
                    if (src.provider) {
                      onUpdatePrefs({defaultProvider: src.provider});
                    }
                    showNotice(`Switched source to ${src.label}.`);
                  }}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-white">
                      {src.label}
                    </span>
                    <span className={`shrink-0 text-[11px] font-bold ${stateColor(st)}`}>
                      {stateLabel(st)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#AAB6C8]">
                    <span>{src.audioTags.join(' / ')}</span>
                    {src.quality && (
                      <span className="rounded bg-[#070B14]/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#00E5FF]">
                        {src.quality}
                      </span>
                    )}
                    {isRemembered && (
                      <span className="font-mono text-[10px] font-semibold text-[#20D99A]">
                        · {t.player.lastWorking}
                      </span>
                    )}
                  </div>
                </button>
                {src.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomHls(src.id)}
                    aria-label={`Remove ${src.label}`}
                    className="rounded-lg p-1 text-[#AAB6C8] hover:bg-[#F044A4]/15 hover:text-[#F044A4] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Add Authorized HLS Stream Form */}
        {showAddHls && (
          <form
            onSubmit={handleAddCustomHls}
            className="grid grid-cols-1 gap-3 rounded-xl border border-[#00A8FF]/30 bg-[#070B14]/80 p-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <input
                type="text"
                value={hlsLabelInput}
                onChange={(e) => setHlsLabelInput(e.target.value)}
                placeholder="Label (e.g. Authorized Mirror Hindi)"
                maxLength={60}
                className="w-full rounded-lg border border-white/15 bg-[#141F32] px-3 py-2 text-xs text-white placeholder:text-[#AAB6C8]/60"
              />
            </div>
            <div className="sm:col-span-5">
              <input
                type="url"
                required
                value={hlsUrlInput}
                onChange={(e) => setHlsUrlInput(e.target.value)}
                placeholder="https://example.com/stream/playlist.m3u8"
                className="w-full rounded-lg border border-white/15 bg-[#141F32] px-3 py-2 font-mono text-xs text-white placeholder:text-[#AAB6C8]/60"
              />
            </div>
            <div className="sm:col-span-2">
              <select
                value={hlsAudioInput}
                onChange={(e) => setHlsAudioInput(e.target.value as AudioLanguageTag)}
                aria-label="Stream audio language"
                className="w-full rounded-lg border border-white/15 bg-[#141F32] px-3 py-2 text-xs text-white"
              >
                <option value="Hindi">Hindi</option>
                <option value="English">English</option>
                <option value="Japanese">Japanese</option>
                <option value="Korean">Korean</option>
                <option value="Multi-Audio">Multi-Audio</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="btn-success h-9 w-full px-3 text-xs"
              >
                Add & Play
              </button>
            </div>
            {hlsError && (
              <p className="sm:col-span-12 text-xs font-medium text-[#F044A4]">{hlsError}</p>
            )}
          </form>
        )}

        {/* Subtitle, Speed, Intro Skip & Status Row */}
        <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-4 sm:grid-cols-12 items-end">
          <div className="sm:col-span-3 space-y-1">
            <label
              htmlFor="player-subtitle-select"
              className="block text-xs font-semibold text-[#AAB6C8]"
            >
              {t.player.subtitle}
            </label>
            <select
              id="player-subtitle-select"
              value={subtitle}
              onChange={(e) => {
                const code = e.target.value;
                setSubtitle(code);
                onUpdatePrefs({defaultSub: code});
                issueCommand(`subtitle ${code.toUpperCase()}`, {
                  command: 'setSubtitle',
                  value: code,
                });
              }}
              className="w-full rounded-lg border border-white/15 bg-[#141F32] px-3 py-2 text-xs text-white"
            >
              {SUBTITLE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label
              htmlFor="player-speed-select"
              className="block text-xs font-semibold text-[#AAB6C8]"
            >
              {t.player.speed}
            </label>
            <select
              id="player-speed-select"
              value={speed}
              onChange={(e) => {
                const nextSpeed = Number(e.target.value);
                setSpeed(nextSpeed);
                issueCommand(`speed ${nextSpeed}x`, {command: 'setSpeed', value: nextSpeed});
              }}
              className="w-full rounded-lg border border-white/15 bg-[#141F32] px-3 py-2 font-mono text-xs text-white tabular-nums"
            >
              {SPEED_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4 flex items-center gap-2 font-mono text-xs text-[#AAB6C8] tabular-nums pb-2">
            <span className={`font-bold ${stateColor(activeState)}`}>{stateLabel(activeState)}</span>
            <span aria-hidden="true">·</span>
            <span>{isPlaying ? 'Playing' : 'Idle'}</span>
            <span aria-hidden="true">·</span>
            <span>
              {formatTime(currentTime)}
              {duration > 0 ? ` / ${formatTime(duration)}` : ''}
            </span>
          </div>

          <div className="sm:col-span-3 flex sm:justify-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs text-[#AAB6C8] cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.autoSkipIntro}
                onChange={(e) => onUpdatePrefs({autoSkipIntro: e.target.checked})}
                className="rounded accent-[#00E5FF]"
              />
              {t.player.skipIntro}
            </label>
          </div>
        </div>
      </div>

      {statusMessage && (
        <p role="status" className="px-1 text-xs font-medium text-[#00E5FF]">
          {statusMessage}
        </p>
      )}

      {showReport && (
        <form
          onSubmit={handleSubmitReport}
          className="rounded-2xl border border-[#F044A4]/30 bg-[#0D1422] p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {t.player.reportIssue}
            </h3>
            <span className="font-mono text-xs text-[#AAB6C8]">
              {mediaType.toUpperCase()} {tmdbId}
              {mediaType === 'tv' ? ` · S${season} E${episode}` : ''}
            </span>
          </div>
          {reportSaved ? (
            <p className="text-sm font-medium text-[#20D99A]">
              Issue saved locally. Try switching servers or adding an authorized HLS stream.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#141F32] px-3 py-2 text-xs text-white"
                >
                  <option>Stream did not load</option>
                  <option>Startup timeout ({TIMEOUT_SECONDS}s)</option>
                  <option>Provider unavailable</option>
                  <option>Audio or subtitle mismatch</option>
                  <option>Excessive buffering</option>
                </select>
                <input
                  type="text"
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  placeholder="Optional details (browser, source)"
                  maxLength={200}
                  className="rounded-lg border border-white/15 bg-[#141F32] px-3 py-2 text-xs text-white placeholder:text-[#AAB6C8]/60"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="btn-danger h-9 px-4 text-xs"
                >
                  Submit Report
                </button>
                <button
                  type="button"
                  onClick={() => setShowReport(false)}
                  className="btn-secondary h-9 px-4 text-xs"
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </form>
      )}

      <ServersSheet
        open={serversOpen}
        sources={allSources}
        activeSourceId={activeSourceId}
        sourceStates={sourceStates}
        lastWorkingId={lastWorkingId}
        onSelect={(src) => {
          failedIdsRef.current.delete(src.id);
          setAllFailed(false);
          setActiveSourceId(src.id);
          if (src.provider) {
            onUpdatePrefs({defaultProvider: src.provider});
          }
          showNotice(`Switched source to ${src.label}.`);
          setServersOpen(false);
        }}
        onRemoveCustom={handleRemoveCustomHls}
        onOpenQuality={() => {
          setServersOpen(false);
          setQualityOpen(true);
        }}
        onClose={() => setServersOpen(false)}
      />

      <QualitySheet
        open={qualityOpen}
        options={qualityOptions}
        selectedId={selectedQualityId}
        onSelect={handleSelectQuality}
        onBack={() => {
          setQualityOpen(false);
          setServersOpen(true);
        }}
        onClose={() => setQualityOpen(false)}
      />
    </div>
  );
}
