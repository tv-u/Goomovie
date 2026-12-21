import {Check, ChevronLeft, Server, Sparkles, Trash2, Wifi, X} from 'lucide-react';
import {useEffect} from 'react';
import type {QualityOption} from '../lib/sources';
import type {ServerState, StreamSource} from '../types';

function QualityTag({quality}: {quality?: string}) {
  if (!quality) return null;
  const upper = quality.toUpperCase();
  const styles = upper.includes('4K')
    ? 'bg-[#8758FF]/20 text-[#c4b0ff] border border-[#8758FF]/45'
    : upper.includes('FHD') || upper.includes('1080')
      ? 'bg-[#00A8FF]/20 text-[#66d9ff] border border-[#00A8FF]/45'
      : 'bg-[#141F32] text-[#AAB6C8] border border-white/15';
  return (
    <span className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${styles}`}>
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#04070d]/80 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Servers"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#00A8FF]/25 bg-[#0D1422] text-white shadow-[0_24px_80px_-20px_rgba(0,168,255,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top gradient bar */}
        <div className="h-1 w-full bg-gradient-to-r from-[#00A8FF] via-[#00E5FF] to-[#8758FF]" />

        {/* Grab indicator */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00A8FF]/15 text-[#00E5FF] border border-[#00A8FF]/30">
              <Server className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold tracking-wider uppercase text-white">
                Servers
              </h2>
              <p className="text-[11px] text-[#AAB6C8]">
                {sources.length} configured · 5s auto failover
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenQuality}
              className="btn-secondary h-8 px-3 text-[11px]"
            >
              Quality / Audio
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close servers panel"
              className="btn-icon h-8 w-8"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Server Rows */}
        <div className="cinema-scroll flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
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
                    : rawState === 'ready' ||
                        src.kind === 'hls' ||
                        ['fx-vega', 'fx-nebula', 'fx-sirius', 'fx-solis'].includes(src.id)
                      ? 'ready'
                      : 'standby';

            const isMulti = src.audioTags.includes('Multi-Audio');
            const isRemembered = lastWorkingId === src.id;

            return (
              <div
                key={src.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-all ${
                  isActive
                    ? state === 'connected'
                      ? 'server-card-connected'
                      : 'server-card-active'
                    : 'border-white/5 bg-[#141F32]/55 hover:border-[#00A8FF]/35 hover:bg-[#141F32]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(src)}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="truncate text-sm font-semibold text-white">
                      {src.label}
                    </span>
                    <QualityTag quality={src.quality} />
                    {isMulti && (
                      <span className="truncate text-[11px] font-medium text-[#c4b0ff]">
                        Multi-Audio
                      </span>
                    )}
                    {isRemembered && !isActive && (
                      <span className="hidden sm:inline font-mono text-[10px] text-[#20D99A]">
                        Last
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold">
                    {state === 'connected' ? (
                      <>
                        <span className="text-[#20D99A]">Connected</span>
                        <Wifi className="h-3.5 w-3.5 text-[#20D99A]" aria-hidden="true" />
                      </>
                    ) : state === 'ready' ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00E5FF]" aria-hidden="true" />
                        <span className="text-[#00E5FF]">Ready</span>
                      </>
                    ) : state === 'buffering' ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />
                        <span className="text-amber-300">Loading</span>
                      </>
                    ) : state === 'error' ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F044A4]" aria-hidden="true" />
                        <span className="text-[#F044A4]">Timeout</span>
                      </>
                    ) : (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-[#AAB6C8]/50" aria-hidden="true" />
                        <span className="text-[#AAB6C8]">Standby</span>
                      </>
                    )}
                  </div>
                </button>

                {src.isCustom && (
                  <button
                    type="button"
                    onClick={() => onRemoveCustom(src.id)}
                    aria-label={`Remove ${src.label}`}
                    className="rounded-lg p-1.5 text-[#AAB6C8] hover:bg-[#F044A4]/15 hover:text-[#F044A4] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-white/10 bg-[#070B14]/70 px-5 py-2.5 text-[11px] text-[#AAB6C8]">
          Vega, Nebula, Sirius & Solis are documented frameXTV providers. Extended aliases remain Standby until confirmed by the player.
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#04070d]/80 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quality and Audio"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#8758FF]/30 bg-[#0D1422] text-white shadow-[0_24px_80px_-20px_rgba(135,88,255,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#8758FF] via-[#00A8FF] to-[#00E5FF]" />

        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-bold text-white hover:bg-white/10 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5 text-[#00E5FF]" aria-hidden="true" />
            Quality & Audio
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quality panel"
            className="btn-icon h-8 w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="cinema-scroll flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
          {options.map((opt) => {
            const active = opt.id === selectedId;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt)}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left text-sm transition-all cursor-pointer ${
                  active
                    ? 'border-[#00E5FF]/80 bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] font-bold text-[#04101f] shadow-[0_8px_24px_-10px_rgba(0,229,255,0.75)]'
                    : 'border-white/5 bg-[#141F32]/55 font-medium text-white hover:border-[#00A8FF]/40 hover:bg-[#141F32]'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  {active && <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  <span className="truncate">{opt.label}</span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="border-t border-white/10 bg-[#070B14]/70 px-5 py-2.5 text-[11px] text-[#AAB6C8]">
          Mirror track availability is resolved dynamically by the active stream provider or HLS manifest.
        </div>
      </div>
    </div>
  );
}
