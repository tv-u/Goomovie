import Hls from 'hls.js';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Flag,
  Maximize,
  Pause,
  Play,
  Plus,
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
  isValidAuthorizedHttpsUrl,
  loadCustomHlsSources,
  loadLastQuality,
  loadLastWorkingSource,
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
    return prefMatch?.id || allSources[0]?.id || 'fx-auto';
  }, [mediaKey, allSources, prefs.defaultProvider]);

  const [activeSourceId, setActiveSourceId] = useState<string>(initialSourceId);
  const [sourceStates, setSourceStates] = useState<Record<string, ServerState>>({});
  const [elapsedWaitSec, setElapsedWaitSec] = useState<number>(0);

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

  const visibleSources = useMemo(() => {
    if (audioFilter === 'All') return allSources;
    return allSources.filter((s) => s.audioTags.includes(audioFilter));
  }, [allSources, audioFilter]);

  const showNotice = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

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

  const markSourceState = useCallback((id: string, state: ServerState) => {
    setSourceStates((prev) => (prev[id] === state ? prev : {...prev, [id]: state}));
  }, []);

  const markWorkingSource = useCallback(
    (id: string) => {
      failedIdsRef.current.delete(id);
      markSourceState(id, 'connected');
      setLastWorkingId(id);
      saveLastWorkingSource(mediaKey, id);
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    },
    [markSourceState, mediaKey],
  );

  const triggerFailover = useCallback(
    (failedId: string, reason: string) => {
      failedIdsRef.current.add(failedId);
      markSourceState(failedId, 'error');
      setIsLoaded(true);

      if (!prefs.autoFailover) {
        showNotice(`${reason} Auto failover is off — select another source manually.`);
        return;
      }

      const candidate = allSources.find(
        (s) => s.id !== failedId && !failedIdsRef.current.has(s.id),
      );
      if (candidate) {
        showNotice(`${reason} Switching to ${candidate.label}…`);
        setActiveSourceId(candidate.id);
      } else {
        showNotice(`${reason} All available sources were attempted. Reload or add an authorized HLS stream.`);
      }
    },
    [allSources, markSourceState, prefs.autoFailover, showNotice],
  );

  // Sync custom HLS list and last working source when media changes
  useEffect(() => {
    failedIdsRef.current.clear();
    setCustomHls(loadCustomHlsSources(tmdbId));
    const remembered = loadLastWorkingSource(mediaKey);
    setLastWorkingId(remembered);
    if (remembered && allSources.some((s) => s.id === remembered)) {
      setActiveSourceId(remembered);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaKey, tmdbId]);

  const embedUrl = useMemo(() => {
    if (activeSource?.kind !== 'framextv') return null;
    return buildFrameXTVEmbedUrl({
      mediaType,
      tmdbId,
      season: mediaType === 'tv' ? season : undefined,
      episode: mediaType === 'tv' ? episode : undefined,
      autoplay: prefs.autoplay,
      muted,
      controls: true,
      progress: true,
      skipIntro: true,
      autoskip: prefs.autoSkipIntro,
      episodeSelector: mediaType === 'tv',
      nextEpisode: mediaType === 'tv',
      defaultSub: subtitle,
      provider: activeSource.provider || 'auto',
      color: 'e50914',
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
    prefs.autoplay,
    prefs.autoSkipIntro,
    muted,
    subtitle,
    startTime,
    speed,
    item,
  ]);

  // 8-second startup timeout monitor
  useEffect(() => {
    if (!activeSource) return;
    setIsLoaded(false);
    setElapsedWaitSec(0);
    markSourceState(activeSource.id, 'buffering');

    const startMs = Date.now();
    const tick = window.setInterval(() => {
      const sec = Math.min(8, Math.floor((Date.now() - startMs) / 1000));
      setElapsedWaitSec(sec);
    }, 500);

    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      // Only timeout if source has not yet moved to 'connected' or 'ready'
      setSourceStates((prev) => {
        const cur = prev[activeSource.id];
        if (cur === 'connected' || cur === 'ready') return prev;
        triggerFailover(activeSource.id, `${activeSource.label} timed out after 8 seconds.`);
        return prev;
      });
    }, STARTUP_TIMEOUT_MS);

    return () => {
      window.clearInterval(tick);
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [activeSource, reloadNonce, markSourceState, triggerFailover]);

  // Real HLS.js attachment when an Authorized HLS source is selected
  useEffect(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (activeSource?.kind !== 'hls' || !activeSource.hlsUrl) return;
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
      if (prefs.autoplay) {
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
  }, [activeSource, reloadNonce, startTime, prefs.autoplay, mediaType, season, episode, markWorkingSource, markSourceState, triggerFailover, onProgress]);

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

  const issueCommand = useCallback(
    (label: string, cmd: Parameters<typeof sendPlayerCommand>[1]) => {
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
    [activeSource, showNotice],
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
      setActiveSourceId('fx-auto');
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
    if (st === 'connected') return 'text-emerald-600 dark:text-emerald-400';
    if (st === 'ready') return 'text-sky-600 dark:text-sky-400';
    if (st === 'buffering') return 'text-amber-600 dark:text-amber-400';
    if (st === 'error') return 'text-red-600 dark:text-red-400';
    return 'text-zinc-500';
  };

  if (activeSource?.kind === 'framextv' && !embedUrl) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-[#121216] p-8 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-[#E50914]" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-semibold text-zinc-900 dark:text-white">
          Invalid TMDB Identifier
        </h2>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Player Stage */}
      <div
        ref={containerRef}
        className="relative aspect-video w-full overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-black"
      >
        {!isLoaded && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#08080a] px-6 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-[#E50914]" />
            <p className="mt-4 text-sm font-medium text-zinc-200">
              {activeSource?.label} · {stateLabel(activeState)}
            </p>
            <p className="mt-1 font-mono text-xs text-zinc-500 tabular-nums">
              {t.player.startupTimeout}: {elapsedWaitSec}s / 8s
            </p>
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
                setSourceStates((prev) =>
                  prev[activeSource.id] === 'connected'
                    ? prev
                    : {...prev, [activeSource.id]: 'ready'},
                );
                setLastWorkingId(activeSource.id);
                saveLastWorkingSource(mediaKey, activeSource.id);
                if (timeoutRef.current) {
                  window.clearTimeout(timeoutRef.current);
                  timeoutRef.current = null;
                }
              }
            }}
            onError={() => {
              if (activeSource) {
                triggerFailover(activeSource.id, `${activeSource.label} failed to load.`);
              }
            }}
          />
        )}
      </div>

      {/* Transport & SDK Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => issueCommand('play', {command: 'play'})}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#E50914] px-3 text-xs font-medium text-white hover:bg-[#c90812] cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            Play
          </button>
          <button
            type="button"
            onClick={() => issueCommand('pause', {command: 'pause'})}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            Pause
          </button>
          <button
            type="button"
            onClick={() => issueCommand('-15s', {command: 'seekBy', value: -15})}
            aria-label="Seek back 15 seconds"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            15s
          </button>
          <button
            type="button"
            onClick={() => issueCommand('+15s', {command: 'seekBy', value: 15})}
            aria-label="Seek forward 15 seconds"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setReloadNonce((n) => n + 1);
              showNotice(`Reloading ${activeSource?.label}.`);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
          >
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
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                onClick={goNextEpisode}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-[#E50914] cursor-pointer"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => issueCommand('next episode', {command: 'nextEpisode'})}
                aria-label="Skip to next episode"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                <SkipForward className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setServersOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 px-3 text-xs font-semibold text-zinc-900 dark:text-zinc-100 hover:border-[#E50914] cursor-pointer whitespace-nowrap"
          >
            <Server className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            {activeSource?.label || 'Servers'}
          </button>
          <button
            type="button"
            onClick={() => setQualityOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 px-3 text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:border-[#E50914] cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            {qualityOptions.find((q) => q.id === selectedQualityId)?.label || 'Auto'}
          </button>
          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Toggle fullscreen"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 cursor-pointer"
          >
            <Maximize className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowReport((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-[#E50914] cursor-pointer"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            {t.player.reportIssue}
          </button>
        </div>
      </div>

      {/* Connected / Ready / Standby Source Switcher */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              {t.player.servers}
            </h2>
            <p className="text-[11px] text-zinc-500">
              Documented frameXTV providers and authorized HTTPS HLS streams only — no fabricated mirrors.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.autoFailover}
                onChange={(e) => onUpdatePrefs({autoFailover: e.target.checked})}
                className="rounded border-zinc-400 accent-[#E50914]"
              />
              {t.player.autoFailover}
            </label>
            <button
              type="button"
              onClick={() => setShowAddHls((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-[#E50914] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t.player.addHls}
            </button>
          </div>
        </div>

        {/* Audio Language Filter */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="mr-1 text-zinc-500">{t.player.audioFilter}</span>
          {AUDIO_FILTER_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setAudioFilter(tag)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                audioFilter === tag
                  ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                  : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {tag === 'All' ? t.player.allAudio : tag}
            </button>
          ))}
        </div>

        {/* Source List Grid */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSources.map((src) => {
            const isSelected = src.id === activeSource?.id;
            const st: ServerState = isSelected
              ? activeState
              : sourceStates[src.id] === 'error'
                ? 'error'
                : 'standby';
            const isRemembered = lastWorkingId === src.id;

            return (
              <div
                key={src.id}
                className={`flex items-start justify-between gap-2 rounded-lg border p-3 transition-colors ${
                  isSelected
                    ? 'border-[#E50914] bg-[#E50914]/5'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    failedIdsRef.current.delete(src.id);
                    setActiveSourceId(src.id);
                    if (src.provider) {
                      onUpdatePrefs({defaultProvider: src.provider});
                    }
                    showNotice(`Switched source to ${src.label}.`);
                  }}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                      {src.label}
                    </span>
                    {isRemembered && (
                      <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                        · {t.player.lastWorking}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                    <span className={`font-medium ${stateColor(st)}`}>{stateLabel(st)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{src.audioTags.join(' / ')}</span>
                    {src.quality && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{src.quality}</span>
                      </>
                    )}
                  </div>
                </button>
                {src.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomHls(src.id)}
                    aria-label={`Remove ${src.label}`}
                    className="p-1 text-zinc-400 hover:text-[#E50914] cursor-pointer"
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
            className="grid grid-cols-1 gap-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <input
                type="text"
                value={hlsLabelInput}
                onChange={(e) => setHlsLabelInput(e.target.value)}
                placeholder="Label (e.g. Authorized Mirror Hindi)"
                maxLength={60}
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-2 text-xs text-zinc-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-5">
              <input
                type="url"
                required
                value={hlsUrlInput}
                onChange={(e) => setHlsUrlInput(e.target.value)}
                placeholder="https://example.com/stream/playlist.m3u8"
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-2 text-xs font-mono text-zinc-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <select
                value={hlsAudioInput}
                onChange={(e) => setHlsAudioInput(e.target.value as AudioLanguageTag)}
                aria-label="Stream audio language"
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-2 text-xs text-zinc-900 dark:text-white"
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
                className="w-full rounded-lg bg-[#E50914] px-3 py-2 text-xs font-semibold text-white hover:bg-[#c90812] cursor-pointer"
              >
                Add & Play
              </button>
            </div>
            {hlsError && (
              <p className="sm:col-span-12 text-xs text-red-500">{hlsError}</p>
            )}
          </form>
        )}

        {/* Subtitle, Speed, Intro Skip & Telemetry Row */}
        <div className="grid grid-cols-1 gap-4 border-t border-zinc-200 dark:border-zinc-800 pt-4 sm:grid-cols-12 items-end">
          <div className="sm:col-span-3 space-y-1">
            <label
              htmlFor="player-subtitle-select"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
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
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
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
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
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
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 tabular-nums"
            >
              {SPEED_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4 flex items-center gap-2 font-mono text-xs text-zinc-500 tabular-nums pb-2">
            <span className={stateColor(activeState)}>{stateLabel(activeState)}</span>
            <span aria-hidden="true">·</span>
            <span>{isPlaying ? 'Playing' : 'Idle'}</span>
            <span aria-hidden="true">·</span>
            <span>
              {formatTime(currentTime)}
              {duration > 0 ? ` / ${formatTime(duration)}` : ''}
            </span>
          </div>

          <div className="sm:col-span-3 flex sm:justify-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.autoSkipIntro}
                onChange={(e) => onUpdatePrefs({autoSkipIntro: e.target.checked})}
                className="rounded border-zinc-400 accent-[#E50914]"
              />
              {t.player.skipIntro}
            </label>
          </div>
        </div>
      </div>

      {statusMessage && (
        <p role="status" className="text-xs text-zinc-600 dark:text-zinc-300 px-1">
          {statusMessage}
        </p>
      )}

      {showReport && (
        <form
          onSubmit={handleSubmitReport}
          className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
              {t.player.reportIssue}
            </h3>
            <span className="text-xs text-zinc-500 font-mono">
              {mediaType.toUpperCase()} {tmdbId}
              {mediaType === 'tv' ? ` · S${season} E${episode}` : ''}
            </span>
          </div>
          {reportSaved ? (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              Issue saved locally. Try switching source or adding an authorized HLS stream.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  <option>Stream did not load</option>
                  <option>Startup timeout (8s)</option>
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
                  className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-[#E50914] px-4 py-2 text-xs font-medium text-white hover:bg-[#c90812] cursor-pointer"
                >
                  Submit Report
                </button>
                <button
                  type="button"
                  onClick={() => setShowReport(false)}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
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
