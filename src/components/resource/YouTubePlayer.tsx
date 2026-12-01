import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Play, RotateCcw } from 'lucide-react';
import { PlaybackNavigation } from './PlaybackNavigation';
import { commandMessage, embedUrl, isYouTubeOrigin, listeningMessage, readCurrentTime, readPlaybackError, readPlaylistUpdate, watchUrl, YOUTUBE_EMBED_ORIGIN } from './youtubeBridge';

export type YouTubePlayerHandle = {
  /** Jump to a position, loading the embed first when the learner has not pressed play yet. */
  seekTo: (seconds: number) => void;
};

/**
 * Click-to-load YouTube player: no third-party iframe, cookies or scripts until the learner asks
 * to play, then the privacy-enhanced embed starts immediately.
 */
export function YouTubePlayer({ videoId, playlistId, title, thumbnail, autoPlay = false, onPlay, start = null, onTime, ref }: {
  title: string; thumbnail: string | null;
  /** Start in the embedded state, for when the learner already chose to play a previous video. */
  autoPlay?: boolean; onPlay?: () => void;
  /** Initial position in seconds, e.g. from a `?t=` link. */
  start?: number | null;
  /** Called with the playback position while the embed is playing. */
  onTime?: (seconds: number) => void;
  ref?: Ref<YouTubePlayerHandle>;
} & ({ videoId: string; playlistId?: never } | { playlistId: string; videoId?: never })) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(autoPlay);
  const [startAt, setStartAt] = useState(start);
  const [imageFailed, setImageFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [playbackError, setPlaybackError] = useState(false);
  const lastTime = useRef(start ?? 0);
  const [position, setPosition] = useState<{ index?: number; total?: number }>({});
  const frame = useRef<HTMLIFrameElement>(null);
  const onTimeRef = useRef(onTime);
  useEffect(() => { onTimeRef.current = onTime; }, [onTime]);

  useImperativeHandle(ref, () => ({
    seekTo(seconds) {
      lastTime.current = Math.floor(seconds);
      if (!playing) {
        setStartAt(Math.floor(seconds));
        setPlaying(true);
        onPlay?.();
        return;
      }
      const target = frame.current?.contentWindow;
      target?.postMessage(commandMessage('seekTo', [seconds, true]), YOUTUBE_EMBED_ORIGIN);
      target?.postMessage(commandMessage('playVideo'), YOUTUBE_EMBED_ORIGIN);
    },
  }), [playing, onPlay]);

  useEffect(() => {
    if (!playing) return;
    const handler = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || !isYouTubeOrigin(event.origin)) return;
      if (playlistId) {
        const { index, total } = readPlaylistUpdate(event.data);
        if (index !== undefined || total !== undefined) setPosition(current => {
          const next = { index: index ?? current.index, total: total ?? current.total };
          return current.index === next.index && current.total === next.total ? current : next;
        });
      }
      if (readPlaybackError(event.data)) setPlaybackError(true);
      const time = readCurrentTime(event.data);
      if (time !== null) {
        lastTime.current = time;
        onTimeRef.current?.(time);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [playing, playlistId]);

  function reload() {
    // Retry only on explicit learner action, preserving the last known position for a video.
    if (!playlistId) setStartAt(Math.floor(lastTime.current));
    setLoaded(false);
    setPlaybackError(false);
    setPosition({});
    setAttempt(current => current + 1);
  }

  function move(command: 'previousVideo' | 'nextVideo') {
    frame.current?.contentWindow?.postMessage(commandMessage(command), YOUTUBE_EMBED_ORIGIN);
  }
  const { index, total } = position;
  const knownPosition = index !== undefined && total !== undefined && index < total;

  return <>
    <div className="relative aspect-video min-h-[200px] w-full overflow-hidden bg-ink">
      {playing
        ? <iframe
          key={attempt}
          ref={frame}
          className="absolute inset-0 h-full w-full"
          src={embedUrl(playlistId ?? videoId, window.location.origin, startAt, !!playlistId)}
          title={title}
          onLoad={event => {
            event.currentTarget.contentWindow?.postMessage(listeningMessage(), YOUTUBE_EMBED_ORIGIN);
            setLoaded(true);
          }}
          onError={() => setPlaybackError(true)}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
        : <button type="button" onClick={() => { setPlaying(true); onPlay?.(); }} aria-label={t(playlistId ? 'video.playPlaylist' : 'video.play', { title })}
          className="group absolute inset-0 block h-full w-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-primary">
          {thumbnail && !imageFailed && <img src={thumbnail} alt="" decoding="async" onError={() => setImageFailed(true)} className="h-full w-full object-cover opacity-75 transition-opacity duration-300 group-hover:opacity-95" />}
          <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center bg-primary text-primary-foreground shadow-[0_10px_30px_rgb(0_0_0/0.45)] transition-transform duration-200 ease-out group-hover:scale-105 sm:h-20 sm:w-20">
            <Play className="h-7 w-7 translate-x-0.5 fill-current sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <span className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-ink/90 to-transparent px-4 pb-3 pt-10 text-left text-xs text-ink-foreground/85 sm:block">{t('video.privacyNote')}</span>
        </button>}
    </div>
    <div className="border-t border-input bg-card px-3 py-2 sm:px-4">
      {playbackError && <p role="alert" className="mb-1 text-sm text-muted-foreground">{t('video.playbackUnavailable')}</p>}
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <a href={watchUrl(playlistId ?? videoId, !!playlistId, startAt)} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {t('video.watchOnYoutube')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
        {playing && <button type="button" onClick={reload}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />{t('video.reloadPlayer')}
        </button>}
      </div>
    </div>
    {playlistId && <div className="space-y-2 border-t border-input bg-card px-3 py-3 sm:px-4">
      <PlaybackNavigation kind="video"
        previous={loaded && index !== 0 ? () => move('previousVideo') : undefined}
        next={loaded && !(knownPosition && index + 1 === total) ? () => move('nextVideo') : undefined} />
      {knownPosition && <p role="status" className="text-center font-mono text-xs text-muted-foreground">
        {t('video.position', { current: index + 1, total })}
      </p>}
    </div>}
  </>;
}
