import {useEffect, useRef, useState} from 'react';

interface BannerAdProps {
  className?: string;
  slotId?: string;
}

const BANNER_KEY = '68673ec5a3bd33f48c910f41f8453228';
const BANNER_SRC = `https://bancadeltempoidea.org/22/${BANNER_KEY}`;
const BANNER_WIDTH = 468;
const BANNER_HEIGHT = 60;

declare global {
  interface Window {
    atOptions?: {
      key: string;
      format: string;
      height: number;
      width: number;
      params: Record<string, unknown>;
    };
  }
}

// Serialize Adsterra atOptions initialization so multiple BannerAd slots on one page
// never overwrite each other's global window.atOptions before the script reads it.
let adQueue: Promise<void> = Promise.resolve();

function enqueueAdMount(task: () => Promise<void>): void {
  adQueue = adQueue.then(task).catch(() => {});
}

/**
 * Direct-DOM Adsterra 468x60 Banner Ad component (no sandbox / no about:srcdoc).
 * Uses real page URL & referrer so Adsterra verifies the domain and serves paid creatives.
 */
export function BannerAd({className = '', slotId = 'default'}: BannerAdProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [adStatus, setAdStatus] = useState<'loading' | 'loaded' | 'empty'>('loading');

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let cancelled = false;
    let observer: MutationObserver | null = null;
    let fallbackTimer: number | null = null;

    container.innerHTML = '';

    enqueueAdMount(
      () =>
        new Promise<void>((resolve) => {
          if (cancelled) {
            resolve();
            return;
          }

          window.atOptions = {
            key: BANNER_KEY,
            format: 'iframe',
            height: BANNER_HEIGHT,
            width: BANNER_WIDTH,
            params: {},
          };

          observer = new MutationObserver(() => {
            if (cancelled) return;
            const hasCreative = Boolean(
              container.querySelector('iframe, img, ins, a, object, embed'),
            );
            if (hasCreative) {
              setAdStatus('loaded');
            }
          });
          observer.observe(container, {childList: true, subtree: true});

          const script = document.createElement('script');
          script.setAttribute('data-cfasync', 'false');
          script.type = 'text/javascript';
          script.async = true;
          script.src = BANNER_SRC;

          const finish = () => {
            if (fallbackTimer !== null) {
              window.clearTimeout(fallbackTimer);
              fallbackTimer = null;
            }
            if (!cancelled) {
              const hasCreative = Boolean(
                container.querySelector('iframe, img, ins, a, object, embed'),
              );
              if (hasCreative) setAdStatus('loaded');
            }
            resolve();
          };

          script.onload = () => {
            window.setTimeout(finish, 400);
          };
          script.onerror = () => {
            if (!cancelled) setAdStatus('empty');
            finish();
          };

          fallbackTimer = window.setTimeout(() => {
            if (!cancelled) {
              const hasCreative = Boolean(
                container.querySelector('iframe, img, ins, a, object, embed'),
              );
              setAdStatus(hasCreative ? 'loaded' : 'empty');
            }
            resolve();
          }, 3500);

          container.appendChild(script);
        }),
    );

    return () => {
      cancelled = true;
      if (observer) observer.disconnect();
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      container.innerHTML = '';
    };
  }, [slotId]);

  // If browser/adblocker completely blocked the ad script, collapse gracefully after check
  if (adStatus === 'empty') return null;

  return (
    <div
      className={`mx-auto flex w-full max-w-[500px] flex-col items-center justify-center px-2 py-2 ${className}`}
      data-ad-slot={slotId}
      aria-label="Advertisement"
    >
      <span
        className={`mb-1 text-[10px] font-medium uppercase tracking-widest text-slate-400 dark:text-[#AAB6C8]/60 ${
          adStatus === 'loaded' ? 'opacity-100' : 'opacity-60'
        }`}
      >
        Advertisement
      </span>
      <div className="flex min-h-[60px] w-full max-w-[468px] items-center justify-center overflow-x-auto rounded-lg">
        <div
          ref={hostRef}
          className="flex min-h-[60px] w-[468px] max-w-full items-center justify-center [&_iframe]:max-w-full [&_iframe]:border-0"
        />
      </div>
    </div>
  );
}
