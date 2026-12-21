import type {SiteLanguage} from '../types';

export const LANGUAGE_LABELS: Record<SiteLanguage, string> = {
  en: 'English',
  hi: 'हिन्दी',
  es: 'Español',
  fr: 'Français',
};

export interface Translations {
  nav: {
    movies: string;
    tv: string;
    anime: string;
    reels: string;
    myList: string;
    search: string;
    home: string;
  };
  hero: {
    featured: string;
    playNow: string;
    moreInfo: string;
    saved: string;
    addMyList: string;
  };
  sections: {
    nowWatching: string;
    findByGenre: string;
    trending: string;
    newReleases: string;
    worldwideIndustries: string;
    topRated: string;
    surpriseMe: string;
    clearFilter: string;
    continueWatching: string;
    featuredMovies: string;
    tvSeries: string;
    animeCatalog: string;
    quickReels: string;
    browseGenre: string;
    viewAll: string;
    browseMovies: string;
    browseTv: string;
    exploreAnime: string;
    openFeed: string;
    watchHistory: string;
    resumePlayback: string;
  };
  search: {
    title: string;
    placeholder: string;
    aiToggle: string;
    aiPlaceholder: string;
    aiRun: string;
    aiRunning: string;
    suggestions: string;
    all: string;
    movies: string;
    tv: string;
    anime: string;
    recentlyViewed: string;
    resultsSuffix: string;
    aiIntent: string;
    longTail: string;
  };
  player: {
    servers: string;
    autoFailover: string;
    autoSource: string;
    connected: string;
    ready: string;
    standby: string;
    buffering: string;
    error: string;
    lastWorking: string;
    startupTimeout: string;
    addHls: string;
    reload: string;
    reportIssue: string;
    subtitle: string;
    speed: string;
    audioFilter: string;
    allAudio: string;
    skipIntro: string;
  };
  footer: {
    tagline: string;
    browse: string;
    library: string;
    platform: string;
    language: string;
    lightMode: string;
    darkMode: string;
  };
}

const EN: Translations = {
  nav: {
    home: 'Home',
    movies: 'Movies',
    tv: 'TV',
    anime: 'Anime',
    reels: 'Reels',
    myList: 'My List',
    search: 'Search',
  },
  hero: {
    featured: 'Featured Tonight',
    playNow: 'Play Now',
    moreInfo: 'More Info',
    saved: 'Saved',
    addMyList: 'My List',
  },
  sections: {
    nowWatching: 'Now watching',
    findByGenre: 'Find by genre',
    trending: 'Trending',
    newReleases: 'New',
    worldwideIndustries: 'Worldwide Film Industries',
    topRated: 'Top Rated',
    surpriseMe: 'Surprise Me',
    clearFilter: 'Clear',
    continueWatching: 'Continue Watching',
    featuredMovies: 'Featured Movies',
    tvSeries: 'TV Series',
    animeCatalog: 'Anime Catalog',
    quickReels: 'Quick Reels',
    browseGenre: 'Browse by Genre',
    viewAll: 'View all',
    browseMovies: 'Browse movies',
    browseTv: 'Browse TV series',
    exploreAnime: 'Explore anime',
    openFeed: 'Open feed',
    watchHistory: 'Watch History',
    resumePlayback: 'Resume Playback',
  },
  search: {
    title: 'Smart Search',
    placeholder: 'Search movies, TV shows, anime, genre, year, or TMDB ID...',
    aiToggle: 'AI Smart Search',
    aiPlaceholder: 'Describe what you want to watch in any language...',
    aiRun: 'Ask AI Search',
    aiRunning: 'Searching…',
    suggestions: 'Suggestions:',
    all: 'All',
    movies: 'Movies',
    tv: 'TV Series',
    anime: 'Anime',
    recentlyViewed: 'Recently Viewed',
    resultsSuffix: 'results',
    aiIntent: 'AI Search Intent',
    longTail: 'Suggested long-tail queries',
  },
  player: {
    servers: 'Source Switching',
    autoFailover: 'Auto failover (5s timeout)',
    autoSource: 'Auto Select',
    connected: 'Connected',
    ready: 'Ready',
    standby: 'Standby',
    buffering: 'Buffering',
    error: 'Error',
    lastWorking: 'Last working',
    startupTimeout: '5s startup timeout',
    addHls: 'Add Authorized HLS Stream',
    reload: 'Reload',
    reportIssue: 'Report Issue',
    subtitle: 'Default Subtitle',
    speed: 'Playback Speed',
    audioFilter: 'Audio:',
    allAudio: 'All Audio',
    skipIntro: 'Auto-skip intro (when supported)',
  },
  footer: {
    tagline:
      'Entertainment discovery and playback hub combining TMDB metadata with frameXTV embedded streaming, authorized HLS switching, watch history, and curated lists.',
    browse: 'Browse',
    library: 'Library',
    platform: 'Platform',
    language: 'Language',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
  },
};

const HI: Translations = {
  nav: {
    home: 'होम',
    movies: 'फ़िल्में',
    tv: 'टीवी शो',
    anime: 'एनीमे',
    reels: 'रील्स',
    myList: 'मेरी सूची',
    search: 'खोजें',
  },
  hero: {
    featured: 'आज की ख़ास पेशकश',
    playNow: 'अभी चलाएँ',
    moreInfo: 'पूरी जानकारी',
    saved: 'सहेजा गया',
    addMyList: 'मेरी सूची',
  },
  sections: {
    nowWatching: 'अभी देख रहे हैं',
    findByGenre: 'शैली से खोजें',
    trending: 'ट्रेंडिंग',
    newReleases: 'नया',
    worldwideIndustries: 'विश्व सिनेमा उद्योग',
    topRated: 'शीर्ष रेटेड',
    surpriseMe: 'रैंडम सुझाव',
    clearFilter: 'हटाएँ',
    continueWatching: 'जहाँ छोड़ा था वहाँ से देखें',
    featuredMovies: 'प्रमुख फ़िल्में',
    tvSeries: 'टीवी सीरीज़',
    animeCatalog: 'एनीमे कैटलॉग',
    quickReels: 'त्वरित रील्स',
    browseGenre: 'शैली के अनुसार खोजें',
    viewAll: 'सभी देखें',
    browseMovies: 'फ़िल्में देखें',
    browseTv: 'टीवी सीरीज़ देखें',
    exploreAnime: 'एनीमे देखें',
    openFeed: 'रील्स खोलें',
    watchHistory: 'वॉच हिस्ट्री',
    resumePlayback: 'जारी रखें',
  },
  search: {
    title: 'स्मार्ट खोज',
    placeholder: 'फ़िल्म, टीवी शो, एनीमे, शैली, वर्ष या TMDB ID खोजें...',
    aiToggle: 'AI स्मार्ट सर्च',
    aiPlaceholder: 'किसी भी भाषा में लिखें कि आप क्या देखना चाहते हैं...',
    aiRun: 'AI से खोजें',
    aiRunning: 'खोज जारी है…',
    suggestions: 'सुझाव:',
    all: 'सभी',
    movies: 'फ़िल्में',
    tv: 'टीवी शो',
    anime: 'एनीमे',
    recentlyViewed: 'हाल ही में देखे गए',
    resultsSuffix: 'परिणाम',
    aiIntent: 'AI खोज सारांश',
    longTail: 'सुझाए गए लॉन्ग-टेल कीवर्ड',
  },
  player: {
    servers: 'सोर्स स्विचिंग',
    autoFailover: 'ऑटो फ़ेलओवर (5 सेकंड टाइमआउट)',
    autoSource: 'ऑटो चयन',
    connected: 'कनेक्टेड',
    ready: 'रेडी',
    standby: 'स्टैंडबाय',
    buffering: 'बफरिंग',
    error: 'त्रुटि',
    lastWorking: 'अंतिम कार्यशील',
    startupTimeout: '5s स्टार्टअप टाइमआउट',
    addHls: 'अधिकृत HLS स्ट्रीम जोड़ें',
    reload: 'रीलोड',
    reportIssue: 'समस्या बताएँ',
    subtitle: 'डिफ़ॉल्ट सबटाइटल',
    speed: 'प्लेबैक गति',
    audioFilter: 'ऑडियो:',
    allAudio: 'सभी ऑडियो',
    skipIntro: 'ऑटो-स्किप इंट्रो (जहाँ समर्थित हो)',
  },
  footer: {
    tagline:
      'TMDB मेटाडेटा, frameXTV एम्बेडेड प्लेयर, अधिकृत HLS स्विचिंग और वॉच हिस्ट्री के साथ पूर्ण एंटरटेनमेंट हब।',
    browse: 'ब्राउज़ करें',
    library: 'लाइब्रेरी',
    platform: 'प्लेटफ़ॉर्म',
    language: 'भाषा',
    lightMode: 'लाइट मोड',
    darkMode: 'डार्क मोड',
  },
};

const ES: Translations = {
  nav: {
    home: 'Inicio',
    movies: 'Películas',
    tv: 'Series',
    anime: 'Anime',
    reels: 'Reels',
    myList: 'Mi Lista',
    search: 'Buscar',
  },
  hero: {
    featured: 'Destacado Hoy',
    playNow: 'Reproducir',
    moreInfo: 'Más Info',
    saved: 'Guardado',
    addMyList: 'Mi Lista',
  },
  sections: {
    nowWatching: 'Viendo ahora',
    findByGenre: 'Buscar por género',
    trending: 'Tendencias',
    newReleases: 'Nuevo',
    worldwideIndustries: 'Industrias del cine mundial',
    topRated: 'Mejor valoradas',
    surpriseMe: 'Sorpréndeme',
    clearFilter: 'Limpiar',
    continueWatching: 'Seguir Viendo',
    featuredMovies: 'Películas Destacadas',
    tvSeries: 'Series de TV',
    animeCatalog: 'Catálogo de Anime',
    quickReels: 'Reels Rápidos',
    browseGenre: 'Explorar por Género',
    viewAll: 'Ver todo',
    browseMovies: 'Ver películas',
    browseTv: 'Ver series',
    exploreAnime: 'Explorar anime',
    openFeed: 'Abrir reels',
    watchHistory: 'Historial',
    resumePlayback: 'Reanudar',
  },
  search: {
    title: 'Búsqueda Inteligente',
    placeholder: 'Buscar películas, series, anime, género, año o ID de TMDB...',
    aiToggle: 'Búsqueda AI',
    aiPlaceholder: 'Describe lo que quieres ver en cualquier idioma...',
    aiRun: 'Buscar con AI',
    aiRunning: 'Buscando…',
    suggestions: 'Sugerencias:',
    all: 'Todo',
    movies: 'Películas',
    tv: 'Series',
    anime: 'Anime',
    recentlyViewed: 'Vistos Recientemente',
    resultsSuffix: 'resultados',
    aiIntent: 'Intención de búsqueda AI',
    longTail: 'Consultas long-tail sugeridas',
  },
  player: {
    servers: 'Cambio de Fuente',
    autoFailover: 'Failover automático (5s)',
    autoSource: 'Selección Auto',
    connected: 'Conectado',
    ready: 'Listo',
    standby: 'En espera',
    buffering: 'Cargando',
    error: 'Error',
    lastWorking: 'Última activa',
    startupTimeout: 'Tiempo límite 5s',
    addHls: 'Añadir Stream HLS Autorizado',
    reload: 'Recargar',
    reportIssue: 'Reportar Problema',
    subtitle: 'Subtítulo Predeterminado',
    speed: 'Velocidad',
    audioFilter: 'Audio:',
    allAudio: 'Todo Audio',
    skipIntro: 'Omitir intro automáticamente',
  },
  footer: {
    tagline:
      'Centro de descubrimiento y reproducción que combina metadatos de TMDB con frameXTV, fuentes HLS autorizadas e historial local.',
    browse: 'Explorar',
    library: 'Biblioteca',
    platform: 'Plataforma',
    language: 'Idioma',
    lightMode: 'Modo Claro',
    darkMode: 'Modo Oscuro',
  },
};

const FR: Translations = {
  nav: {
    home: 'Accueil',
    movies: 'Films',
    tv: 'Séries',
    anime: 'Anime',
    reels: 'Reels',
    myList: 'Ma Liste',
    search: 'Rechercher',
  },
  hero: {
    featured: 'À la Une',
    playNow: 'Regarder',
    moreInfo: 'Infos',
    saved: 'Enregistré',
    addMyList: 'Ma Liste',
  },
  sections: {
    nowWatching: 'En cours',
    findByGenre: 'Par genre',
    trending: 'Tendances',
    newReleases: 'Nouveautés',
    worldwideIndustries: 'Cinémas du monde',
    topRated: 'Les mieux notés',
    surpriseMe: 'Au hasard',
    clearFilter: 'Effacer',
    continueWatching: 'Reprendre la Lecture',
    featuredMovies: 'Films à la Une',
    tvSeries: 'Séries TV',
    animeCatalog: 'Catalogue Anime',
    quickReels: 'Reels Rapides',
    browseGenre: 'Parcourir par Genre',
    viewAll: 'Tout voir',
    browseMovies: 'Voir les films',
    browseTv: 'Voir les séries',
    exploreAnime: 'Explorer anime',
    openFeed: 'Ouvrir le flux',
    watchHistory: 'Historique',
    resumePlayback: 'Reprendre',
  },
  search: {
    title: 'Recherche Intelligente',
    placeholder: 'Rechercher films, séries, anime, genre, année ou ID TMDB...',
    aiToggle: 'Recherche AI',
    aiPlaceholder: 'Décrivez ce que vous voulez regarder dans toute langue...',
    aiRun: 'Rechercher avec AI',
    aiRunning: 'Recherche…',
    suggestions: 'Suggestions :',
    all: 'Tout',
    movies: 'Films',
    tv: 'Séries',
    anime: 'Anime',
    recentlyViewed: 'Vus Récemment',
    resultsSuffix: 'résultats',
    aiIntent: 'Intention AI',
    longTail: 'Mots-clés longue traîne',
  },
  player: {
    servers: 'Sélection de Source',
    autoFailover: 'Bascule auto (5s)',
    autoSource: 'Auto',
    connected: 'Connecté',
    ready: 'Prêt',
    standby: 'Veille',
    buffering: 'Mise en mémoire',
    error: 'Erreur',
    lastWorking: 'Dernière active',
    startupTimeout: 'Délai 5s',
    addHls: 'Ajouter un flux HLS autorisé',
    reload: 'Recharger',
    reportIssue: 'Signaler',
    subtitle: 'Sous-titres par défaut',
    speed: 'Vitesse',
    audioFilter: 'Audio :',
    allAudio: 'Tout audio',
    skipIntro: 'Passer l’intro automatiquement',
  },
  footer: {
    tagline:
      'Plateforme de découverte combinant métadonnées TMDB, lecture frameXTV, sources HLS autorisées et historique local.',
    browse: 'Parcourir',
    library: 'Bibliothèque',
    platform: 'Plateforme',
    language: 'Langue',
    lightMode: 'Mode Clair',
    darkMode: 'Mode Sombre',
  },
};

const DICT: Record<SiteLanguage, Translations> = {en: EN, hi: HI, es: ES, fr: FR};

export function getTranslations(lang: SiteLanguage): Translations {
  return DICT[lang] || EN;
}
