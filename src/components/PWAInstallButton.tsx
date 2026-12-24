import {Download, X} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  variant?: 'default' | 'header3d';
}

export function PWAInstallButton({
  className = '',
  variant = 'default',
}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  if (variant === 'header3d') {
    return (
      <>
        <button
          type="button"
          onClick={() => void handleClick()}
          aria-label="Install GOOMOVIES App"
          title={isInstallable ? '1-Tap Install Ready' : 'Install GOOMOVIES App'}
          className={`relative inline-flex h-9 items-center justify-center gap-1 sm:gap-1.5 rounded-xl border-t border-red-200/60 border-b-[3px] border-b-[#73050c] bg-gradient-to-b from-[#ff4d4d] via-[#e51923] to-[#b50913] px-2 sm:px-3.5 text-[10.5px] sm:text-xs font-extrabold tracking-wide text-white whitespace-nowrap shrink-0 cursor-pointer shadow-[0_3px_0_#63040a,0_8px_20px_-4px_rgba(229,25,35,0.72),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-150 hover:from-[#ff6161] hover:via-[#f0222d] hover:to-[#c40c17] hover:shadow-[0_4px_0_#63040a,0_10px_24px_-4px_rgba(229,25,35,0.85),inset_0_1px_0_rgba(255,255,255,0.55)] active:translate-y-[2px] active:border-b active:shadow-[0_1px_0_#63040a,0_3px_10px_-2px_rgba(229,25,35,0.6),inset_0_1px_0_rgba(255,255,255,0.3)] ${className}`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-1 top-0.5 h-[42%] rounded-t-lg bg-gradient-to-b from-white/30 to-transparent"
          />
          {isInstallable && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-1 -right-1 flex h-2.5 w-2.5"
            >
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-80" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-white/80 bg-emerald-400" />
            </span>
          )}
          <Download
            className="relative h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]"
            strokeWidth={2.5}
            aria-hidden="true"
          />
          <span className="relative drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
            Install App
          </span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-app-guide-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-red-500/35 bg-white dark:bg-[#0D1422] p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="install-app-guide-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  {isIOS ? 'Install GOOMOVIES on iPhone / iPad' : 'Install GOOMOVIES App'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="btn-icon h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-4 space-y-2 text-sm text-slate-600 dark:text-[#AAB6C8] list-decimal list-inside">
                  <li>Tap the Share button in Safari’s toolbar.</li>
                  <li>Scroll down and select Add to Home Screen.</li>
                  <li>Tap Add to launch GOOMOVIES with its app icon full-screen.</li>
                </ol>
              ) : (
                <ol className="mt-4 space-y-2 text-sm text-slate-600 dark:text-[#AAB6C8] list-decimal list-inside">
                  <li>Open your browser menu (three dots ⋮ icon).</li>
                  <li>Tap &ldquo;Install app&rdquo; or &ldquo;Add to Home screen&rdquo;.</li>
                  <li>Confirm &ldquo;Install&rdquo; to launch GOOMOVIES like a native app.</li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-xl border-b-[3px] border-[#73050c] bg-gradient-to-b from-[#ff4d4d] via-[#e51923] to-[#b50913] text-sm font-extrabold text-white shadow-[0_3px_0_#63040a,0_8px_18px_-4px_rgba(229,25,35,0.6)] active:translate-y-[2px] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`btn-secondary h-9 px-3.5 text-xs whitespace-nowrap shrink-0 ${className}`}
      >
        <Download className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`btn-secondary h-9 px-3.5 text-xs whitespace-nowrap shrink-0 ${className}`}
        >
          <Download className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
          Install on iOS
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#00A8FF]/30 bg-white dark:bg-[#0D1422] p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="ios-install-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="btn-icon h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm text-slate-600 dark:text-[#AAB6C8] list-decimal list-inside">
                <li>Tap the Share button in Safari’s toolbar.</li>
                <li>Scroll down and select Add to Home Screen.</li>
                <li>Tap Add to launch GOOGOO MOVIES full-screen.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="btn-primary mt-6 h-10 w-full text-sm"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
