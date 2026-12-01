/**
 * Minimal bridge to the YouTube embed's postMessage protocol (the one the IFrame API uses),
 * so the page can read the playback position and seek without loading YouTube's script.
 */
export const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com';
const ORIGINS = new Set([YOUTUBE_EMBED_ORIGIN, 'https://www.youtube.com']);

export const isYouTubeOrigin = (origin: string) => ORIGINS.has(origin);

export const listeningMessage = () => JSON.stringify({ event: 'listening', id: 1, channel: 'widget' });

export const commandMessage = (func: 'seekTo' | 'playVideo' | 'pauseVideo' | 'setPlaybackRate' | 'setVolume' | 'mute' | 'unMute' | 'previousVideo' | 'nextVideo', args: unknown[] = []) =>
  JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' });

function readPlayerInfo(data: unknown): Record<string, unknown> | null {
  if (typeof data !== 'string') return null;
  try {
    const { event, info } = JSON.parse(data);
    return (event === 'infoDelivery' || event === 'initialDelivery')
      && info && typeof info === 'object' && !Array.isArray(info) ? info : null;
  } catch {
    return null;
  }
}

export function readCurrentTime(data: unknown): number | null {
  const time = readPlayerInfo(data)?.currentTime;
  return typeof time === 'number' && Number.isFinite(time) && time >= 0 ? time : null;
}

export function readPlaylistUpdate(data: unknown) {
  const info = readPlayerInfo(data);
  const index = info?.playlistIndex;
  return {
    index: typeof index === 'number' && Number.isInteger(index) && index >= 0 ? index : undefined,
    total: Array.isArray(info?.playlist) && info.playlist.length ? info.playlist.length : undefined,
  };
}

export function embedUrl(videoId: string, origin: string, start: number | null, playlist = false) {
  const params = new URLSearchParams({ autoplay: '1', rel: '0', enablejsapi: '1', origin });
  params.set('playsinline', '1');
  if (playlist) params.set('list', videoId);
  if (start) params.set('start', String(start));
  return `${YOUTUBE_EMBED_ORIGIN}/embed/${playlist ? 'videoseries' : videoId}?${params}`;
}

/** Errors explicitly reported by the embed, not inferred from a missing heartbeat. */
export function readPlaybackError(data: unknown): boolean {
  if (typeof data !== 'string') return false;
  try {
    const { event, info } = JSON.parse(data);
    return event === 'onError' && typeof info === 'number' && Number.isInteger(info);
  } catch {
    return false;
  }
}

/** Provide an original-source escape hatch even when embedding is blocked. */
export function watchUrl(id: string, playlist = false, start: number | null = null) {
  const params = new URLSearchParams(playlist ? { list: id } : { v: id });
  if (!playlist && start !== null && Number.isFinite(start) && start > 0) params.set('t', String(Math.floor(start)));
  return `https://www.youtube.com/${playlist ? 'playlist' : 'watch'}?${params}`;
}

/** Only accept finite, bounded state from the validated iframe message. */
export type PlaybackSnapshot = { state?: number; time?: number; duration?: number; volume?: number; muted?: boolean };

export function readPlaybackSnapshot(data: unknown): PlaybackSnapshot {
  const info = readPlayerInfo(data);
  const numberIn = (value: unknown, min: number, max = Infinity) =>
    typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : undefined;
  const snapshot: PlaybackSnapshot = {};
  const time = numberIn(info?.currentTime, 0);
  const duration = numberIn(info?.duration, 0);
  const volume = numberIn(info?.volume, 0, 100);
  if (time !== undefined) snapshot.time = time;
  if (duration !== undefined) snapshot.duration = duration;
  if (volume !== undefined) snapshot.volume = volume;
  if (typeof info?.muted === 'boolean') snapshot.muted = info.muted;
  const state = info?.playerState;
  if (typeof state === 'number' && [-1, 0, 1, 2, 3, 5].includes(state)) snapshot.state = state;
  if (typeof data === 'string') {
    try {
      const message = JSON.parse(data);
      if (message?.event === 'onStateChange' && [-1, 0, 1, 2, 3, 5].includes(message.info)) snapshot.state = message.info;
    } catch { /* Ignore malformed messages. */ }
  }
  return snapshot;
}

export type PlaybackShortcut = { command: Parameters<typeof commandMessage>[0]; args?: unknown[]; update?: PlaybackSnapshot };

/** Pure mapping for the focused host player; the iframe retains its own shortcuts. */
export function playbackShortcut(key: string, snapshot: PlaybackSnapshot, playlist?: { index?: number; total?: number }): PlaybackShortcut | null {
  if (key === 'k' || key === ' ') {
    if (snapshot.state === undefined) return null;
    const pause = snapshot.state === 1 || snapshot.state === 3;
    return { command: pause ? 'pauseVideo' : 'playVideo', update: { state: pause ? 2 : 1 } };
  }
  const offsets: Record<string, number> = { j: -10, l: 10, ArrowLeft: -5, ArrowRight: 5 };
  let target: number | undefined;
  if (Object.prototype.hasOwnProperty.call(offsets, key) && snapshot.time !== undefined) target = snapshot.time + offsets[key];
  if (/^[0-9]$/.test(key) && snapshot.duration !== undefined && snapshot.duration > 0) target = snapshot.duration * Number(key) / 10;
  if (target !== undefined) {
    const time = Math.max(0, Math.min(target, snapshot.duration && snapshot.duration > 0 ? snapshot.duration : Infinity));
    return { command: 'seekTo', args: [time, true], update: { time } };
  }
  if ((key === 'ArrowUp' || key === 'ArrowDown') && snapshot.volume !== undefined) {
    const volume = Math.max(0, Math.min(100, snapshot.volume + (key === 'ArrowUp' ? 5 : -5)));
    return { command: 'setVolume', args: [volume], update: { volume } };
  }
  if (key === 'm' && snapshot.muted !== undefined) return { command: snapshot.muted ? 'unMute' : 'mute', update: { muted: !snapshot.muted } };
  if (playlist?.index !== undefined && playlist.total !== undefined) {
    if (key === 'Shift+N' && playlist.index + 1 < playlist.total) return { command: 'nextVideo' };
    if (key === 'Shift+P' && playlist.index > 0) return { command: 'previousVideo' };
  }
  return null;
}

/** Rate options and confirmed rate are supplied by the current video, never guessed. */
export type PlaybackRates = { rate?: number; available?: number[] };
export function readPlaybackRates(data: unknown): PlaybackRates {
  const info = readPlayerInfo(data);
  const valid = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
  const result: PlaybackRates = {};
  if (valid(info?.playbackRate)) result.rate = info.playbackRate;
  if (Array.isArray(info?.availablePlaybackRates)) result.available = [...new Set(info.availablePlaybackRates.filter(valid))].sort((a,b) => a-b);
  if (typeof data === 'string') {
    try {
      const message = JSON.parse(data);
      if (message?.event === 'onPlaybackRateChange' && valid(message.info)) result.rate = message.info;
    } catch { /* Ignore malformed messages. */ }
  }
  return result;
}

export function adjacentPlaybackRate(rates: PlaybackRates, direction: -1 | 1): number | undefined {
  if (rates.rate === undefined || !rates.available?.length) return undefined;
  const current = rates.rate;
  return direction === 1 ? rates.available.find(rate => rate > current) : [...rates.available].reverse().find(rate => rate < current);
}
