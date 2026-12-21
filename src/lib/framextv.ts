import type {FrameXTVOptions, ProviderId} from '../types';

export const FRAMEXTV_ORIGIN = 'https://framextv.app';

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  capability: string;
}

/**
 * Documented providers from frameXTV documentation.
 * Availability and per-title compatibility are not guaranteed by GOOGOO MOVIES.
 */
export const FRAMEXTV_PROVIDERS: ProviderInfo[] = [
  {id: 'auto', label: 'Auto', capability: 'Default automatic selection'},
  {id: 'vega', label: 'Vega', capability: 'Multilingual subtitles'},
  {id: 'nebula', label: 'Nebula', capability: 'Multi-audio, 4K UHD'},
  {id: 'sirius', label: 'Sirius', capability: 'Multi-server extraction'},
  {id: 'solis', label: 'Solis', capability: '4K / 1080p'},
];

export const SUBTITLE_OPTIONS: {code: string; label: string}[] = [
  {code: 'en', label: 'English'},
  {code: 'hi', label: 'Hindi'},
  {code: 'es', label: 'Spanish'},
  {code: 'fr', label: 'French'},
  {code: 'ja', label: 'Japanese'},
  {code: 'ko', label: 'Korean'},
  {code: 'ar', label: 'Arabic'},
];

export const SPEED_OPTIONS: number[] = [0.75, 1, 1.25, 1.5, 2];

function isPositiveIntegerString(value: string): boolean {
  return /^\d+$/.test(value) && Number(value) > 0;
}

function sanitizeHexColor(hex?: string): string {
  if (!hex) return '00a8ff';
  const cleaned = hex.replace(/^#/, '').trim();
  return /^[0-9a-fA-F]{6}$/.test(cleaned) ? cleaned.toLowerCase() : '00a8ff';
}

/**
 * Builds a validated, documented frameXTV embed URL using URLSearchParams.
 * Note: intentionally excludes undocumented `resume` parameter and relies on `progress=1`.
 */
export function buildFrameXTVEmbedUrl(options: FrameXTVOptions): string | null {
  if (!isPositiveIntegerString(options.tmdbId)) {
    return null;
  }

  let basePath = `/embed/${options.tmdbId}`;
  if (options.mediaType === 'tv') {
    const season = Number.isInteger(options.season) && (options.season ?? 0) > 0 ? options.season! : 1;
    const episode = Number.isInteger(options.episode) && (options.episode ?? 0) > 0 ? options.episode! : 1;
    basePath = `/embed/${options.tmdbId}/${season}/${episode}`;
  }

  const url = new URL(basePath, FRAMEXTV_ORIGIN);
  const params = url.searchParams;

  params.set('autoplay', options.autoplay === false ? '0' : '1');
  params.set('muted', options.muted ? '1' : '0');
  params.set('controls', options.controls === false ? '0' : '1');
  params.set('progress', options.progress === false ? '0' : '1');
  params.set('color', sanitizeHexColor(options.color));

  if (options.skipIntro !== false) {
    params.set('skipIntro', '1');
  }
  if (options.autoskip) {
    params.set('autoskip', '1');
  }
  if (options.mediaType === 'tv') {
    params.set('episodeSelector', options.episodeSelector === false ? '0' : '1');
    params.set('nextEpisode', options.nextEpisode === false ? '0' : '1');
  }

  if (options.provider && options.provider !== 'auto') {
    params.set('provider', options.provider);
  }
  if (options.defaultSub) {
    params.set('defaultSub', options.defaultSub.slice(0, 8));
  }
  if (typeof options.t === 'number' && Number.isFinite(options.t) && options.t > 0) {
    params.set('t', String(Math.floor(options.t)));
  }
  if (typeof options.speed === 'number' && Number.isFinite(options.speed) && options.speed >= 0.5 && options.speed <= 2.5) {
    params.set('speed', String(options.speed));
  }
  if (options.title) {
    params.set('title', options.title.slice(0, 120));
  }
  if (options.poster && /^https:\/\//.test(options.poster)) {
    params.set('poster', options.poster);
  }
  if (options.backdrop && /^https:\/\//.test(options.backdrop)) {
    params.set('backdrop', options.backdrop);
  }

  return url.toString();
}
