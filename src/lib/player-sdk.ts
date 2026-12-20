import type {PlayerCommand, PlayerEventPayload} from '../types';
import {FRAMEXTV_ORIGIN} from './framextv';

const KNOWN_EVENTS = new Set<PlayerEventPayload['event']>([
  'frameXTV:ready',
  'frameXTV:progress',
  'frameXTV:episodechange',
  'frameXTV:play',
  'frameXTV:pause',
  'frameXTV:ended',
]);

function isFiniteNonNegative(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function isPositiveInt(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val > 0;
}

/**
 * Sends a documented command to the active frameXTV iframe using exact target origin.
 * Never uses wildcard `*` target origin.
 */
export function sendPlayerCommand(
  iframe: HTMLIFrameElement | null,
  command: PlayerCommand,
): boolean {
  const targetWindow = iframe?.contentWindow;
  if (!targetWindow) return false;

  try {
    targetWindow.postMessage(command, FRAMEXTV_ORIGIN);
    return true;
  } catch {
    return false;
  }
}

/**
 * Registers a strict origin- and source-verified listener for frameXTV postMessage events.
 */
export function subscribePlayerEvents(
  getIframe: () => HTMLIFrameElement | null,
  onEvent: (payload: PlayerEventPayload) => void,
): () => void {
  const handleMessage = (event: MessageEvent) => {
    if (event.origin !== FRAMEXTV_ORIGIN) return;

    const iframe = getIframe();
    if (!iframe?.contentWindow || event.source !== iframe.contentWindow) return;

    const raw = event.data as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return;
    if (typeof raw.event !== 'string' || !KNOWN_EVENTS.has(raw.event as PlayerEventPayload['event'])) {
      return;
    }

    const sanitized: PlayerEventPayload = {
      event: raw.event as PlayerEventPayload['event'],
    };

    if (isFiniteNonNegative(raw.currentTime)) sanitized.currentTime = raw.currentTime;
    if (isFiniteNonNegative(raw.duration)) sanitized.duration = raw.duration;
    if (isPositiveInt(raw.season)) sanitized.season = raw.season;
    if (isPositiveInt(raw.episode)) sanitized.episode = raw.episode;
    if (typeof raw.paused === 'boolean') sanitized.paused = raw.paused;
    if (isFiniteNonNegative(raw.volume) && raw.volume <= 1) sanitized.volume = raw.volume;
    if (isFiniteNonNegative(raw.speed) && raw.speed >= 0.25 && raw.speed <= 4) {
      sanitized.speed = raw.speed;
    }
    if (typeof raw.provider === 'string' && /^[a-z0-9_-]{1,32}$/i.test(raw.provider)) {
      sanitized.provider = raw.provider.toLowerCase();
    }

    onEvent(sanitized);
  };

  window.addEventListener('message', handleMessage);
  return () => window.removeEventListener('message', handleMessage);
}
