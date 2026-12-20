import {ChevronLeft, ChevronRight} from 'lucide-react';
import {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';

interface LazyRailProps {
  id: string;
  title: string;
  itemCount: number;
  viewAllLabel?: string;
  onViewAll?: () => void;
  eager?: boolean;
  skeletonType?: 'poster' | 'landscape' | 'top10';
  children: ReactNode;
}

export function LazyRail({
  id,
  title,
  itemCount,
  viewAllLabel = 'View All',
  onViewAll,
  eager = false,
  skeletonType = 'poster',
  children,
}: LazyRailProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(eager);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  useEffect(() => {
    if (visible) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      {rootMargin: '280px 0px'},
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  const updateScrollButtons = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    if (!visible) return;
    updateScrollButtons();
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateScrollButtons, {passive: true});
    window.addEventListener('resize', updateScrollButtons);
    return () => {
      el.removeEventListener('scroll', updateScrollButtons);
      window.removeEventListener('resize', updateScrollButtons);
    };
  }, [visible, updateScrollButtons, itemCount]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(300, Math.floor(el.clientWidth * 0.82));
    el.scrollBy({left: direction * step, behavior: 'smooth'});
  };

  if (itemCount === 0) return null;

  return (
    <section
      ref={containerRef}
      id={`rail-${id}`}
      className="space-y-3.5"
      aria-labelledby={`rail-heading-${id}`}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3 min-w-0">
          <h2
            id={`rail-heading-${id}`}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-white truncate"
          >
            {title}
          </h2>
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-[#00A8E1] hover:text-[#B8F35A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {viewAllLabel}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            disabled={!canPrev || !visible}
            aria-label={`Scroll ${title} left`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101720] text-zinc-700 dark:text-[#A7B0BD] hover:border-[#00A8E1] hover:text-[#00A8E1] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            disabled={!canNext || !visible}
            aria-label={`Scroll ${title} right`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101720] text-zinc-700 dark:text-[#A7B0BD] hover:border-[#00A8E1] hover:text-[#00A8E1] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {!visible ? (
        <div className="flex gap-4 overflow-hidden">
          {Array.from({length: skeletonType === 'landscape' ? 4 : 7}, (_, idx) => (
            <div
              key={idx}
              className={
                skeletonType === 'landscape'
                  ? 'w-[75%] sm:w-[44%] lg:w-[24%] shrink-0 aspect-video rounded-xl bg-zinc-200 dark:bg-[#101720] animate-pulse'
                  : 'w-[44%] min-w-[144px] sm:w-[29%] md:w-[22%] lg:w-[15%] shrink-0 aspect-[2/3] rounded-xl bg-zinc-200 dark:bg-[#101720] animate-pulse'
              }
            />
          ))}
        </div>
      ) : (
        <div
          ref={scrollerRef}
          className="flex gap-4 overflow-x-auto pb-2 scroll-smooth snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {children}
        </div>
      )}
    </section>
  );
}
