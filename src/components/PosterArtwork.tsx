import {Film} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {MediaItem} from '../types';

interface PosterArtworkProps {
  item: MediaItem;
  className?: string;
  priority?: boolean;
  useBackdrop?: boolean;
}


const TMDB_IMG = (v?: string | null) => {
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith('/')) return `https://image.tmdb.org/t/p/w500${v}`;
  return v;
};
export function PosterArtwork({
  item,
  className = '',
  priority = false,
  useBackdrop = false,
}: PosterArtworkProps) {
  const candidates = useBackdrop
    ? [item.backdrop, item.poster].filter((u): u is string => Boolean(u))
    : [item.poster, item.backdrop].filter((u): u is string => Boolean(u));

  const [attempt, setAttempt] = useState(0);
  const srcKey = candidates.join('|');

  useEffect(() => {
    setAttempt(0);
  }, [srcKey]);

  const activeSrc = candidates[attempt] || '';
  const showImage = Boolean(activeSrc);
  const [colorA, colorB] = item.palette || ['#141F32', '#070B14'];

  if (showImage) {
    return (
      <div className={`relative overflow-hidden bg-[#0D1422] ${className}`}>
        <img
          src={activeSrc}
          alt={`${item.title} ${item.year > 0 ? `(${item.year}) ` : ''}official poster`}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setAttempt((prev) => prev + 1)}
          className="h-full w-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.04]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden p-3.5 ${className}`}
      style={{
        background: `radial-gradient(circle at 20% 18%, ${colorA} 0%, ${colorB} 90%)`,
      }}
    >
      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#AAB6C8]">
        <span>{item.year > 0 ? item.year : 'TMDB'}</span>
        <span>{item.category === 'anime' ? 'ANIME' : item.mediaType === 'tv' ? 'TV' : 'MOVIE'}</span>
      </div>

      <div className="space-y-1.5">
        <Film className="h-4 w-4 text-[#00E5FF]/90" aria-hidden="true" />
        <p className="font-display text-sm sm:text-base font-bold leading-snug text-white line-clamp-3">
          {item.title}
        </p>
        <p className="text-[11px] text-[#AAB6C8] truncate">
          {item.genres.slice(0, 2).join(' · ') || item.country}
        </p>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-[#00A8FF]/70 via-[#8758FF]/50 to-transparent" />
    </div>
  );
}
