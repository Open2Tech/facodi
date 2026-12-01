/**
 * Minimal bridge to the YouTube embed's postMessage protocol (the one the IFrame API uses),
 * so the page can read the playback position and seek without loading YouTube's script.
 */
export const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com';
const ORIGINS = new Set([YOUTUBE_EMBED_ORIGIN, 'https://www.youtube.com']);

export const isYouTubeOrigin = (origin: string) => ORIGINS.has(origin);

export const listeningMessage = () => JSON.stringify({ event: 'listening', id: 1, channel: 'widget' });

export const commandMessage = (func: 'seekTo' | 'playVideo' | 'previousVideo' | 'nextVideo', args: unknown[] = []) =>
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
