import {Check, ChevronLeft, Trash2, Wifi, X} from 'lucide-react';
import {useEffect} from 'react';
import type {QualityOption} from '../lib/sources';
import type {ServerState, StreamSource} from '../types';

function QualityTag({quality}: {quality?: string}) {
  if (!quality) return null;
  const upper = quality.toUpperCase();
  const styles =
    upper.includes('4K')
      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
      : upper.includes('FHD') || upper.includes('1080')
        ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
        : 'bg-zinc-700/50 text-zinc-300 border border-zinc-600/50';
  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${styles}`}>
      {quality}
    </span>
  );
}

interface ServersSheetProps {
  open: boolean;
  sources: StreamSource[];
  activeSourceId: string;
  sourceStates: Record<string, ServerState>;
  lastWorkingId: string | null;
  onSelect: (source: StreamSource) => void;
  onRemoveCustom: (id: string) => void;
  onOpenQuality: () => void;
  onClose: () => void;
}

export function ServersSheet({
  open,
  sources,
  activeSourceId,
  sourceStates,
  lastWorkingId,
  onSelect,
  onRemoveCustom,
  onOpenQuality,
  onClose,
}: ServersSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Servers"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#0d0d11] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top grab indicator */}
        <div className="flex justify-center pt-2.5">
          <div className="h-1 w-10 rounded-full bg-zinc-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-sm font-bold tracking-wider uppercase text-zinc-200">
              Servers
            </h2>
            <button
              type="button"
              onClick={onOpenQuality}
              className="rounded-md border border-zinc-700/80 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-zinc-500 hover:text-white cursor-pointer"
            >
              Quality / Audio
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close servers panel"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Server Rows matching screenshot */}
        <div className="cinema-scroll flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {sources.map((src) => {
            const isActive = src.id === activeSourceId;
            const rawState = sourceStates[src.id];
            const state: ServerState =
              rawState === 'connected'
                ? 'connected'
                : rawState === 'buffering'
                  ? 'buffering'
                  : rawState === 'error'
                    ? 'error'
                    : rawState === 'ready' || src.kind === 'hls' || ['fx-vega', 'fx-nebula', 'fx-sirius', 'fx-solis'].includes(src.id)
                      ? 'ready'
                      : 'standby';

            const isMulti = src.audioTags.includes('Multi-Audio');
            const isRemembered = lastWorkingId === src.id;

            return (
              <div
                key={src.id}
                className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-3 transition-colors ${
                  isActive
                    ? 'border border-zinc-700 bg-zinc-900/90'
                    : 'border border-transparent hover:bg-zinc-900/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(src)}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="truncate text-sm font-semibold text-zinc-100">
                      {src.label}
                    </span>
                    <QualityTag quality={src.quality} />
                    {isMulti && (
                      <span className="truncate text-xs text-zinc-400">Multi-Audio</span>
                    )}
                    {isRemembered && !isActive && (
                      <span className="hidden sm:inline text-[10px] font-mono text-zinc-500">
                        Last
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium">
                    {state === 'connected' ? (
                      <>
                        <span className="text-emerald-400">Connected</span>
                        <Wifi className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      </>
                    ) : state === 'ready' ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-400">Ready</span>
                      </>
                    ) : state === 'buffering' ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
                        <span className="text-amber-400">Loading</span>
                      </>
                    ) : state === 'error' ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-red-400" aria-hidden="true" />
                        <span className="text-red-400">Timeout</span>
                      </>
                    ) : (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" aria-hidden="true" />
                        <span className="text-zinc-500">Standby</span>
                      </>
                    )}
                  </div>
                </button>

                {src.isCustom && (
                  <button
                    type="button"
                    onClick={() => onRemoveCustom(src.id)}
                    aria-label={`Remove ${src.label}`}
                    className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-zinc-800/80 px-5 py-2.5 text-[11px] text-zinc-500">
          Vega, Nebula, Sirius & Solis are documented frameXTV providers. Extended aliases stay Standby unless confirmed by the player.
        </div>
      </div>
    </div>
  );
}

interface QualitySheetProps {
  open: boolean;
  options: QualityOption[];
  selectedId: string;
  onSelect: (opt: QualityOption) => void;
  onBack: () => void;
  onClose: () => void;
}

export function QualitySheet({
  open,
  options,
  selectedId,
  onSelect,
  onBack,
  onClose,
}: QualitySheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quality and Audio"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#0d0d11] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5">
          <div className="h-1 w-10 rounded-full bg-zinc-700" />
        </div>

        <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-3.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-100 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            Quality
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quality panel"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="cinema-scroll flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {options.map((opt) => {
            const active = opt.id === selectedId;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt)}
                className={`flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left text-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-white font-semibold text-zinc-950'
                    : 'font-normal text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Check className="h-4 w-4 shrink-0 text-zinc-950" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="border-t border-zinc-800/80 px-5 py-2.5 text-[11px] text-zinc-500">
          Mirror track availability is resolved dynamically by the active stream provider or HLS manifest.
        </div>
      </div>
    </div>
  );
}
