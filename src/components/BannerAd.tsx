import {useEffect, useRef, useState} from 'react';

interface BannerAdProps {
  className?: string;
  slotId?: string;
}

const BANNER_KEY = '68673ec5a3bd33f48c910f41f8453228';
const BANNER_SRC = `https://bancadeltempoidea.org/22/${BANNER_KEY}`;
const BANNER_WIDTH = 468;
const BANNER_HEIGHT = 60;

/**
 * Adsterra 468x60 Banner Ad powered by a same-origin dynamically written iframe.
 * Why this approach:
 * - No sandbox attribute and no about:srcdoc (preserves real domain origin & referrer).
 * - Uses doc.open()/write()/close() so Adsterra's synchronous document.write() works in React SPAs.
 * - Isolates window.atOptions per slot so multiple banners load simultaneously without collisions.
 */
export function BannerAd({className = '', slotId = 'default'}: BannerAdProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    setHidden(false);
    container.innerHTML = '';

    const iframe = document.createElement('iframe');
    iframe.width = String(BANNER_WIDTH);
    iframe.height = String(BANNER_HEIGHT);
    iframe.title = `Advertisement ${slotId}`;
    iframe.scrolling = 'no';
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('allowtransparency', 'true');
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    iframe.style.cssText =
      'border:0;margin:0;padding:0;overflow:hidden;display:block;width:468px;max-width:100%;height:60px;background:transparent;';

    container.appendChild(iframe);

    let checkTimer: number | null = null;
    try {
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (doc) {
        const origin = window.location.origin;
        doc.open();
        doc.write(
          `<!doctype html><html><head><meta charset="utf-8"><base href="${origin}/"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;width:100%;height:100%;}</style></head><body><script type="text/javascript">atOptions={'key':'${BANNER_KEY}','format':'iframe','height':${BANNER_HEIGHT},'width':${BANNER_WIDTH},'params':{}};<\/script><script type="text/javascript" data-cfasync="false" src="${BANNER_SRC}"><\/script></body></html>`,
        );
        doc.close();
      }
    } catch {
      setHidden(true);
      return;
    }

    // Check after 5s whether adblock blocked the creative completely (avoid empty white/dark gap)
    checkTimer = window.setTimeout(() => {
      try {
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        const body = doc?.body;
        if (!body) return;
        const hasCreative = Boolean(
          body.querySelector('iframe, img, ins, a, object, embed, canvas, div[id], div[class]'),
        );
        if (!hasCreative) {
          setHidden(true);
        }
      } catch {
        // Cross-origin frame injected by Adsterra => creative loaded successfully!
      }
    }, 5000);

    return () => {
      if (checkTimer !== null) window.clearTimeout(checkTimer);
      container.innerHTML = '';
    };
  }, [slotId]);

  if (hidden) return null;

  return (
    <div
      className={`mx-auto flex w-full max-w-[500px] flex-col items-center justify-center px-2 py-2 ${className}`}
      data-ad-slot={slotId}
      aria-label="Advertisement"
    >
      <span className="mb-1 text-[10px] font-medium uppercase tracking-widest text-slate-400 dark:text-[#AAB6C8]/60">
        Advertisement
      </span>
      <div
        ref={hostRef}
        className="flex min-h-[60px] w-full max-w-[468px] items-center justify-center overflow-x-auto rounded-lg"
      />
    </div>
  );
}
