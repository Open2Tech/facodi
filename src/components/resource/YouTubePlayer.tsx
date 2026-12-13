import { useEffect, useId, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Maximize, Play, RotateCcw } from 'lucide-react';
import { PlaybackNavigation } from './PlaybackNavigation';
import { Button } from '@/components/ui/button';
import { readPreferredRate, savePreferredRate } from './playbackPreference';
import { commandMessage, embedUrl, isYouTubeOrigin, listeningMessage, readCurrentTime, readPlaybackError, readPlaybackSnapshot, readPlaylistUpdate, playbackShortcut, readPlaybackRates, adjacentPlaybackRate, type PlaybackRates, watchUrl, YOUTUBE_EMBED_ORIGIN, type PlaybackSnapshot } from './youtubeBridge';
import * as stylex from '@stylexjs/stylex';
import { colors } from '@/shared/design/tokens.stylex';

const actionStyles = stylex.create({
  reload: { color: colors.mutedForeground },
});

export type YouTubePlayerHandle = {
  /** Jump to a position, loading the embed first when the learner has not pressed play yet. */
  seekTo: (seconds: number) => void;
};

/**
 * Click-to-load YouTube player: no third-party iframe, cookies or scripts until the learner asks
 * to play, then the privacy-enhanced embed starts immediately.
 */
export function YouTubePlayer({ videoId, playlistId, title, thumbnail, autoPlay = false, onPlay, start = null, onTime, ref, onPreviousLesson, onNextLesson, focusOnMount = false }: {
  title: string; thumbnail: string | null;
  /** Start in the embedded state, for when the learner already chose to play a previous video. */
  autoPlay?: boolean; onPlay?: () => void;
  /** Initial position in seconds, e.g. from a `?t=` link. */
  start?: number | null;
  /** Called with the playback position while the embed is playing. */
  onTime?: (seconds: number) => void;
  ref?: Ref<YouTubePlayerHandle>;
  onPreviousLesson?: () => void;
  onNextLesson?: () => void;
  focusOnMount?: boolean;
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
  const keyboardSurface = useRef<HTMLDivElement>(null);
  const shortcutHint = useId();
  const snapshot = useRef<PlaybackSnapshot>({});
  const ratesRef = useRef<PlaybackRates>({});
  const preferenceAttempted = useRef(false);
  const requestedRate = useRef<number | undefined>(undefined);
  const [rates, setRates] = useState<PlaybackRates>({});
  useEffect(() => { if (focusOnMount) keyboardSurface.current?.focus({ preventScroll: true }); }, [focusOnMount]);
  const playlistIndex = useRef<number | undefined>(undefined);
  const onTimeRef = useRef(onTime);
  useEffect(() => { onTimeRef.current = onTime; }, [onTime]);

  useImperativeHandle(ref, () => ({
    seekTo(seconds) {
      lastTime.current = Math.floor(seconds);
      snapshot.current.time = seconds;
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
        if (index !== undefined && index !== playlistIndex.current) {
          snapshot.current = {};
          ratesRef.current = {};
          preferenceAttempted.current = false;
          requestedRate.current = undefined;
          setRates({});
          playlistIndex.current = index;
        }
        if (index !== undefined || total !== undefined) setPosition(current => {
          const next = { index: index ?? current.index, total: total ?? current.total };
          return current.index === next.index && current.total === next.total ? current : next;
        });
      }
      snapshot.current = { ...snapshot.current, ...readPlaybackSnapshot(event.data) };
      const incomingRates = readPlaybackRates(event.data);
      const currentRates = ratesRef.current;
      if ((incomingRates.rate !== undefined && incomingRates.rate !== currentRates.rate) ||
          (incomingRates.available !== undefined && incomingRates.available.join(',') !== currentRates.available?.join(','))) {
        ratesRef.current = { ...currentRates, ...incomingRates };
        setRates(ratesRef.current);
      }
      if (readPlaybackError(event.data)) {
        preferenceAttempted.current = true;
        requestedRate.current = undefined;
        setPlaybackError(true);
      } else {
        const reported = ratesRef.current;
        if (incomingRates.rate !== undefined && requestedRate.current === incomingRates.rate) {
          savePreferredRate(incomingRates.rate);
          requestedRate.current = undefined;
        }
        // Attempt restoration only once per video, only after the iframe reports its options.
        // Never send a guessed rate or repeatedly override native YouTube controls.
        if (!preferenceAttempted.current && reported.rate !== undefined && reported.available?.length) {
          preferenceAttempted.current = true;
          const preferred = readPreferredRate();
          if (preferred !== undefined && preferred !== reported.rate && reported.available.includes(preferred)) {
            frame.current?.contentWindow?.postMessage(commandMessage('setPlaybackRate', [preferred]), YOUTUBE_EMBED_ORIGIN);
          }
        }
      }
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
    keyboardSurface.current?.focus({ preventScroll: true });
    // Retry only on explicit learner action, preserving the last known position for a video.
    if (!playlistId) setStartAt(Math.floor(lastTime.current));
    setLoaded(false);
    snapshot.current = {};
    ratesRef.current = {};
    preferenceAttempted.current = false;
    requestedRate.current = undefined;
    setRates({});
    playlistIndex.current = undefined;
    setPlaybackError(false);
    setPosition({});
    setAttempt(current => current + 1);
  }

  function move(command: 'previousVideo' | 'nextVideo') {
    keyboardSurface.current?.focus({ preventScroll: true });
    frame.current?.contentWindow?.postMessage(commandMessage(command), YOUTUBE_EMBED_ORIGIN);
  }
  function changeRate(rate: number) {
    if (!playing || !loaded || playbackError || !ratesRef.current.available?.includes(rate)) return;
    preferenceAttempted.current = true;
    requestedRate.current = rate;
    frame.current?.contentWindow?.postMessage(commandMessage('setPlaybackRate', [rate]), YOUTUBE_EMBED_ORIGIN);
    // Keep the displayed rate tied to the iframe's confirmation, not the command.
  }
  function toggleFullscreen() {
    const surface = keyboardSurface.current;
    if (document.fullscreenElement === surface && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (!document.fullscreenElement && document.fullscreenEnabled && surface?.requestFullscreen) {
      surface.focus({ preventScroll: true });
      void surface.requestFullscreen().catch(() => undefined);
    }
  }
  function handleKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    // Character shortcuts are scoped to this focused surface, not the document.
    // The iframe itself handles native shortcuts; child buttons keep their usual keyboard behaviour.
    if (event.target !== event.currentTarget || event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.shiftKey
      ? (event.key.toLowerCase() === 'n' ? 'Shift+N' : event.key.toLowerCase() === 'p' ? 'Shift+P' : event.key === '<' || event.key === '>' ? event.key : '')
      : event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!key) return;
    if (event.repeat && ['k', ' ', 'm', 'f', 'Shift+N', 'Shift+P'].includes(key)) { event.preventDefault(); return; }
    if (!playlistId && (key === 'Shift+N' || key === 'Shift+P')) {
      const navigate = key === 'Shift+N' ? onNextLesson : onPreviousLesson;
      if (navigate) { event.preventDefault(); navigate(); }
      return;
    }
    if (!playing && (key === 'k' || key === ' ')) {
      event.preventDefault();
      setPlaying(true);
      onPlay?.();
      return;
    }
    if (key === 'f') {
      event.preventDefault();
      toggleFullscreen();
      return;
    }
    if (!playing || playbackError) return;
    if (!loaded || !frame.current?.contentWindow) return;
    if (key === '<' || key === '>') {
      const rate = adjacentPlaybackRate(ratesRef.current, key === '>' ? 1 : -1);
      if (rate !== undefined) { event.preventDefault(); changeRate(rate); }
      return;
    }
    const action = playbackShortcut(key, snapshot.current, playlistId ? position : undefined);
    if (!action) return;
    event.preventDefault();
    frame.current.contentWindow.postMessage(commandMessage(action.command, action.args), YOUTUBE_EMBED_ORIGIN);
    if (action.update) snapshot.current = { ...snapshot.current, ...action.update };
  }

  const { index, total } = position;
  const knownPosition = index !== undefined && total !== undefined && index < total;

  return <>
    <div ref={keyboardSurface} role="group" aria-label={t('video.keyboardPlayer', { title })} aria-describedby={shortcutHint} tabIndex={0} onKeyDown={handleKeyboard}
      className="relative aspect-video min-h-[200px] w-full overflow-hidden bg-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&:fullscreen]:aspect-auto [&:fullscreen]:h-full">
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
        : <button type="button" onClick={() => { keyboardSurface.current?.focus({ preventScroll: true }); setPlaying(true); onPlay?.(); }} aria-label={t(playlistId ? 'video.playPlaylist' : 'video.play', { title })}
          className="group absolute inset-0 block h-full w-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-primary">
          {thumbnail && !imageFailed && <img src={thumbnail} alt="" decoding="async" onError={() => setImageFailed(true)} className="h-full w-full object-cover opacity-75 transition-opacity duration-300 group-hover:opacity-95 motion-reduce:transition-none" />}
          <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center bg-primary text-primary-foreground shadow-[0_10px_30px_rgb(0_0_0/0.45)] transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:h-20 sm:w-20">
            <Play className="h-7 w-7 translate-x-0.5 fill-current sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <span className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-ink/90 to-transparent px-4 pb-3 pt-10 text-left text-xs text-ink-foreground/85 sm:block">{t('video.privacyNote')}</span>
        </button>}
    </div>
    <div className="border-t border-input bg-card px-3 py-2 sm:px-4">
      <details className="mb-1 text-xs text-muted-foreground">
        <summary className="min-h-11 cursor-pointer py-2 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t('video.keyboardShortcuts')}</summary>
        <p id={shortcutHint} className="pb-2 leading-relaxed">{t('video.keyboardHint')}{playlistId && <> {t('video.keyboardPlaylistHint')}</>}{!playlistId && (onPreviousLesson || onNextLesson) && <> {t('video.keyboardLessonHint')}</>} {t('video.keyboardSpeedHint')}</p>
        <Button type="button" onClick={() => keyboardSurface.current?.focus()} layout="contextual" variant="link">{t('video.keyboardFocus')}</Button>
      </details>
      {playbackError && <p role="alert" className="mb-1 text-sm text-muted-foreground">{t('video.playbackUnavailable')}</p>}
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        {playing && loaded && !playbackError && rates.rate !== undefined && rates.available?.includes(rates.rate) && rates.available.length > 1 && <label className="inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center gap-2 text-sm [overflow-wrap:anywhere]">
          {t('video.playbackSpeed')}
          <select value={rates.rate} onChange={event => changeRate(Number(event.target.value))} className="min-h-11 rounded-sm border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {rates.available.map(rate => <option key={rate} value={rate}>{rate}×</option>)}
          </select>
        </label>}
        <Button asChild layout="contextual" variant="link"><a href={watchUrl(playlistId ?? videoId, !!playlistId, startAt)} target="_blank" rel="noopener noreferrer">
          {t('video.watchOnYoutube')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a></Button>
        {document.fullscreenEnabled && <Button type="button" onClick={toggleFullscreen} layout="contextual" variant="link">
          <Maximize className="h-4 w-4" aria-hidden="true" />{t('video.fullscreen')}
        </Button>}
        {playing && <Button type="button" onClick={reload}
          layout="contextual" variant="link" xstyle={actionStyles.reload}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />{t('video.reloadPlayer')}
        </Button>}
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
