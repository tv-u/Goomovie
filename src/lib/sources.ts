import type {AudioLanguageTag, AuthorizedHlsSource, MediaItem, StreamSource} from '../types';
import {FRAMEXTV_PROVIDERS} from './framextv';

const LAST_SOURCE_KEY = 'googoo_last_working_source_v1';
const CUSTOM_HLS_KEY = 'googoo_custom_hls_sources_v1';
const LAST_QUALITY_KEY = 'googoo_last_quality_v1';
const SESSION_AD_KEY = 'googoo_ad_seen_v1';
const SESSION_AD_INDEX_KEY = 'googoo_ad_rot_v1';

/** Strictly 5-second server startup failover timeout */
export const STARTUP_TIMEOUT_MS = 5000;

/** User-configured sponsored direct links shown once per active playback session */
export const MONETAG_DIRECT_LINKS = [
  'https://uplcm.com/4/12282219',
  'https://uplcm.com/4/10649566',
] as const;

export function pickNextMonetagDirectLink(): string {
  try {
    const raw = window.sessionStorage.getItem(SESSION_AD_INDEX_KEY);
    const idx = raw ? Number.parseInt(raw, 10) : 0;
    const safeIdx = Number.isFinite(idx) && idx >= 0 ? idx % MONETAG_DIRECT_LINKS.length : 0;
    window.sessionStorage.setItem(SESSION_AD_INDEX_KEY, String((safeIdx + 1) % MONETAG_DIRECT_LINKS.length));
    return MONETAG_DIRECT_LINKS[safeIdx];
  } catch {
    return MONETAG_DIRECT_LINKS[0];
  }
}

const SESSION_AD_TTL_MS = 30 * 60 * 1000;

export function hasSeenSessionAd(sessionKey: string): boolean {
  try {
    const raw = window.sessionStorage.getItem(SESSION_AD_KEY);
    if (!raw) return false;
    const seen = JSON.parse(raw) as Record<string, number>;
    const ts = seen[sessionKey];
    if (!ts) return false;
    return Date.now() - ts < SESSION_AD_TTL_MS;
  } catch {
    return false;
  }
}

export function markSessionAdSeen(sessionKey: string): void {
  try {
    const raw = window.sessionStorage.getItem(SESSION_AD_KEY);
    const seen = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    seen[sessionKey] = Date.now();
    window.sessionStorage.setItem(SESSION_AD_KEY, JSON.stringify(seen));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export interface ExtendedServerDef {
  id: string;
  label: string;
  providerKey: string;
  quality?: '4K' | 'FHD' | 'HD';
  multiAudio?: boolean;
  documented: boolean;
  description: string;
}

/**
 * Combines documented frameXTV providers (Vega, Nebula, Sirius, Solis) with the
 * extended server identifiers shown in the player UI. Extended entries pass the
 * server key directly to frameXTV via URL parameter/postMessage and remain in
 * Standby unless frameXTV confirms readiness for the current title.
 */
export const EXTENDED_SERVER_CATALOG: ExtendedServerDef[] = [
  {id: 'fx-vega', label: 'Vega', providerKey: 'vega', documented: true, description: 'Documented frameXTV provider · multilingual subtitles'},
  {id: 'fx-cobalt', label: 'Cobalt', providerKey: 'cobalt', quality: '4K', documented: false, description: 'Extended provider alias (availability managed by frameXTV)'},
  {id: 'fx-echo', label: 'Echo', providerKey: 'echo', quality: 'FHD', documented: false, description: 'Extended provider alias (availability managed by frameXTV)'},
  {id: 'fx-backup', label: 'Backup', providerKey: 'backup', documented: false, description: 'Extended backup alias (availability managed by frameXTV)'},
  {id: 'fx-drift', label: 'Drift', providerKey: 'drift', quality: 'FHD', multiAudio: true, documented: false, description: 'Extended multi-audio alias'},
  {id: 'fx-chorus', label: 'Chorus', providerKey: 'chorus', multiAudio: true, documented: false, description: 'Extended multi-audio alias'},
  {id: 'fx-aether', label: 'Aether', providerKey: 'aether', quality: '4K', documented: false, description: 'Extended 4K alias'},
  {id: 'fx-light', label: 'Light', providerKey: 'light', quality: '4K', documented: false, description: 'Extended 4K alias'},
  {id: 'fx-cygnus', label: 'Cygnus', providerKey: 'cygnus', quality: 'HD', documented: false, description: 'Extended HD alias'},
  {id: 'fx-flux', label: 'Flux', providerKey: 'flux', quality: 'FHD', documented: false, description: 'Extended FHD alias'},
  {id: 'fx-apex', label: 'Apex', providerKey: 'apex', quality: 'HD', documented: false, description: 'Extended HD alias'},
  {id: 'fx-nebula', label: 'Nebula', providerKey: 'nebula', quality: 'FHD', multiAudio: true, documented: true, description: 'Documented frameXTV provider · multi-audio, 4K UHD'},
  {id: 'fx-vexa', label: 'Vexa', providerKey: 'vexa', documented: false, description: 'Extended alias'},
  {id: 'fx-krypton', label: 'Krypton', providerKey: 'krypton', quality: '4K', documented: false, description: 'Extended 4K alias'},
  {id: 'fx-zenith', label: 'Zenith', providerKey: 'zenith', quality: 'FHD', documented: false, description: 'Extended FHD alias'},
  {id: 'fx-direct', label: 'Direct', providerKey: 'direct', quality: 'FHD', documented: false, description: 'Extended direct alias'},
  {id: 'fx-glacier', label: 'Glacier', providerKey: 'glacier', quality: '4K', documented: false, description: 'Extended 4K alias'},
  {id: 'fx-polaris', label: 'Polaris', providerKey: 'polaris', quality: 'FHD', multiAudio: true, documented: false, description: 'Extended multi-audio alias'},
  {id: 'fx-sirius', label: 'Sirius', providerKey: 'sirius', quality: '4K', documented: true, description: 'Documented frameXTV provider · multi-server extraction'},
  {id: 'fx-solis', label: 'Solis', providerKey: 'solis', quality: 'FHD', documented: true, description: 'Documented frameXTV provider · 4K / 1080p'},
];

export interface QualityOption {
  id: string;
  label: string;
  kind: 'auto' | 'hls-level' | 'audio-pref' | 'mirror-slot';
  hlsLevelIndex?: number;
  subLang?: string;
  mirrorIndex?: number;
}

export const DEFAULT_QUALITY_OPTIONS: QualityOption[] = [
  {id: 'auto', label: 'Auto', kind: 'auto'},
  {id: 'mirror-1', label: 'Auto (Mirror 1)', kind: 'mirror-slot', mirrorIndex: 1},
  {id: 'mirror-2', label: 'Auto (Mirror 2)', kind: 'mirror-slot', mirrorIndex: 2},
  {id: 'mirror-3', label: 'Auto (Mirror 3)', kind: 'mirror-slot', mirrorIndex: 3},
  {id: 'mirror-4', label: 'Auto (Mirror 4)', kind: 'mirror-slot', mirrorIndex: 4},
  {id: 'mirror-5', label: 'Auto (Mirror 5)', kind: 'mirror-slot', mirrorIndex: 5},
  {id: 'audio-hi', label: 'Auto (Hindi)', kind: 'audio-pref', subLang: 'hi'},
  {id: 'audio-en', label: 'Auto (English)', kind: 'audio-pref', subLang: 'en'},
  {id: 'mirror-8', label: 'Auto (Mirror 8)', kind: 'mirror-slot', mirrorIndex: 8},
  {id: 'mirror-9', label: 'Auto (Mirror 9)', kind: 'mirror-slot', mirrorIndex: 9},
  {id: 'mirror-10', label: 'Auto (Mirror 10)', kind: 'mirror-slot', mirrorIndex: 10},
  {id: 'mirror-11', label: 'Auto (Mirror 11)', kind: 'mirror-slot', mirrorIndex: 11},
  {id: 'mirror-12', label: 'Auto (Mirror 12)', kind: 'mirror-slot', mirrorIndex: 12},
  {id: 'mirror-13', label: 'Auto (Mirror 13)', kind: 'mirror-slot', mirrorIndex: 13},
];

export function isValidAuthorizedHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function loadLastWorkingSource(mediaKey: string): string | null {
  try {
    const raw = window.localStorage.getItem(LAST_SOURCE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[mediaKey] === 'string' ? map[mediaKey] : null;
  } catch {
    return null;
  }
}

export function saveLastWorkingSource(mediaKey: string, sourceId: string): void {
  try {
    const raw = window.localStorage.getItem(LAST_SOURCE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[mediaKey] = sourceId;
    const keys = Object.keys(map);
    if (keys.length > 150) delete map[keys[0]];
    window.localStorage.setItem(LAST_SOURCE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function loadLastQuality(): string {
  try {
    return window.localStorage.getItem(LAST_QUALITY_KEY) || 'auto';
  } catch {
    return 'auto';
  }
}

export function saveLastQuality(qualityId: string): void {
  try {
    window.localStorage.setItem(LAST_QUALITY_KEY, qualityId);
  } catch {
    // Ignore storage errors
  }
}

export function loadCustomHlsSources(mediaId: string): AuthorizedHlsSource[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_HLS_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, AuthorizedHlsSource[]>;
    const list = map[mediaId];
    return Array.isArray(list) ? list.filter((s) => isValidAuthorizedHttpsUrl(s.url)) : [];
  } catch {
    return [];
  }
}

export function saveCustomHlsSource(mediaId: string, source: AuthorizedHlsSource): AuthorizedHlsSource[] {
  const existing = loadCustomHlsSources(mediaId).filter((s) => s.url !== source.url);
  const next = [source, ...existing].slice(0, 8);
  try {
    const raw = window.localStorage.getItem(CUSTOM_HLS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, AuthorizedHlsSource[]>) : {};
    map[mediaId] = next;
    window.localStorage.setItem(CUSTOM_HLS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function removeCustomHlsSource(mediaId: string, sourceId: string): AuthorizedHlsSource[] {
  const next = loadCustomHlsSources(mediaId).filter((s) => s.id !== sourceId);
  try {
    const raw = window.localStorage.getItem(CUSTOM_HLS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, AuthorizedHlsSource[]>) : {};
    map[mediaId] = next;
    window.localStorage.setItem(CUSTOM_HLS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function buildAvailableSources(
  item: MediaItem | undefined,
  customHls: AuthorizedHlsSource[],
): StreamSource[] {
  const defaultAudio: AudioLanguageTag[] =
    item?.audioTags && item.audioTags.length > 0 ? item.audioTags : ['English'];

  const documentedIds = new Set(FRAMEXTV_PROVIDERS.map((p) => p.id));

  const framextvSources: StreamSource[] = EXTENDED_SERVER_CATALOG.map((srv) => ({
    id: srv.id,
    label: srv.label,
    kind: 'framextv',
    provider: (documentedIds.has(srv.providerKey as 'vega') ? srv.providerKey : srv.providerKey) as StreamSource['provider'],
    audioTags: srv.multiAudio
      ? Array.from(new Set([...defaultAudio, 'Multi-Audio']))
      : defaultAudio,
    quality: srv.quality,
    description: srv.description,
  }));

  const attachedHls: StreamSource[] = (item?.authorizedHls || []).map((hls) => ({
    id: hls.id,
    label: hls.label,
    kind: 'hls',
    hlsUrl: hls.url,
    audioTags: hls.audioTags,
    quality: hls.quality || 'HLS',
    description: 'Authorized HTTPS HLS stream',
  }));

  const userHls: StreamSource[] = customHls.map((hls) => ({
    id: hls.id,
    label: hls.label,
    kind: 'hls',
    hlsUrl: hls.url,
    audioTags: hls.audioTags,
    quality: hls.quality || 'HLS',
    description: 'Authorized HTTPS HLS stream',
    isCustom: true,
  }));

  return [...userHls, ...attachedHls, ...framextvSources];
}
