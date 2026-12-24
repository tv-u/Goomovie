export type MediaType = 'movie' | 'tv';
export type ContentCategory = 'movie' | 'tv' | 'anime';
export type SiteLanguage = 'en' | 'hi' | 'es' | 'fr';

export type ProviderId = 'auto' | 'vega' | 'nebula' | 'sirius' | 'solis';
export type AudioLanguageTag = 'English' | 'Hindi' | 'Japanese' | 'Korean' | 'Multi-Audio';
export type ServerState = 'connected' | 'ready' | 'standby' | 'buffering' | 'error';

export interface AuthorizedHlsSource {
  id: string;
  label: string;
  url: string;
  audioTags: AudioLanguageTag[];
  quality?: string;
}

export interface StreamSource {
  id: string;
  label: string;
  kind: 'framextv' | 'hls';
  provider?: ProviderId;
  hlsUrl?: string;
  audioTags: AudioLanguageTag[];
  quality?: string;
  description: string;
  isCustom?: boolean;
}

export interface SeasonSummary {
  seasonNumber: number;
  name: string;
  episodeCount: number;
}

export interface MediaItem {
  id: string; // TMDB ID as numeric string
  slug: string;
  title: string;
  mediaType: MediaType;
  category: ContentCategory;
  overview: string;
  year: number;
  releaseDate: string;
  rating: number | null;
  runtimeMinutes?: number;
  genres: string[];
  country: string;
  language: string;
  audioTags?: AudioLanguageTag[];
  authorizedHls?: AuthorizedHlsSource[];
  poster: string;
  backdrop: string;
  palette: [string, string];
  seasons?: SeasonSummary[];
  directorOrCreator?: string;
  source: 'curated' | 'tmdb';
  animeNote?: string;
}

export interface ReelHighlight {
  id: string;
  title: string;
  caption: string;
  mediaId: string;
  mediaType: MediaType;
  category: ContentCategory;
  season?: number;
  episode?: number;
  durationLabel: string;
  image: string;
  genres: string[];
  year: number;
}

export interface WatchHistoryEntry {
  mediaType: MediaType;
  id: string;
  slug: string;
  title: string;
  category: ContentCategory;
  poster: string;
  season?: number;
  episode?: number;
  currentTime: number;
  duration: number;
  updatedAt: number;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  uiLang: SiteLanguage;
  defaultProvider: ProviderId;
  defaultSub: string;
  autoSkipIntro: boolean;
  autoFailover: boolean;
  autoplay: boolean;
  muted: boolean;
  accentColor: string;
}

export interface AiSearchResult {
  intentSummary: string;
  searchTerms: string[];
  mediaType: 'all' | 'movie' | 'tv' | 'anime';
  genres: string[];
  audioPreference: string;
  yearFrom?: number;
  yearTo?: number;
  longTailKeywords: string[];
  matchedIds: string[];
}

export interface FrameXTVOptions {
  mediaType: MediaType;
  tmdbId: string;
  season?: number;
  episode?: number;
  autoplay?: boolean;
  muted?: boolean;
  t?: number;
  speed?: number;
  controls?: boolean;
  provider?: ProviderId;
  title?: string;
  poster?: string;
  backdrop?: string;
  color?: string;
  progress?: boolean;
  skipIntro?: boolean;
  autoskip?: boolean;
  episodeSelector?: boolean;
  nextEpisode?: boolean;
  defaultSub?: string;
}

export type PlayerCommand =
  | {command: 'play'}
  | {command: 'pause'}
  | {command: 'restart'}
  | {command: 'seek'; value: number}
  | {command: 'seekBy'; value: number}
  | {command: 'setVolume'; value: number}
  | {command: 'setSpeed'; value: number}
  | {command: 'setProvider'; value: string}
  | {command: 'setSubtitle'; value: string}
  | {command: 'setEpisode'; season: number; episode: number}
  | {command: 'nextEpisode'}
  | {command: 'getState'};

export interface PlayerEventPayload {
  event:
    | 'frameXTV:ready'
    | 'frameXTV:progress'
    | 'frameXTV:episodechange'
    | 'frameXTV:play'
    | 'frameXTV:pause'
    | 'frameXTV:ended';
  currentTime?: number;
  duration?: number;
  season?: number;
  episode?: number;
  paused?: boolean;
  volume?: number;
  speed?: number;
  provider?: string;
}

export interface RouteState {
  name:
    | 'home'
    | 'movies'
    | 'tv'
    | 'anime'
    | 'kdrama'
    | 'collections'
    | 'industries'
    | 'industry'
    | 'genres'
    | 'reels'
    | 'details'
    | 'watch-movie'
    | 'watch-tv'
    | 'search'
    | 'my-list'
    | 'history'
    | 'genre'
    | 'year'
    | 'country'
    | 'about'
    | 'contact'
    | 'privacy'
    | 'terms'
    | 'dmca'
    | 'help'
    | 'admin'
    | 'not-found';
  slug?: string;
  category?: ContentCategory;
  id?: string;
  season?: number;
  episode?: number;
  query?: string;
  param?: string;
}
