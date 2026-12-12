import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { YouTubePlayer } from './YouTubePlayer';
import { YOUTUBE_EMBED_ORIGIN } from './youtubeBridge';
import { PLAYBACK_RATE_KEY } from './playbackPreference';

beforeEach(() => localStorage.removeItem(PLAYBACK_RATE_KEY));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('YouTubePlayer recovery', () => {
  it('keeps the original source accessible without loading the embed until play', () => {
    const onPlay = vi.fn();
    const { container } = render(<YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} start={30} onPlay={onPlay} />);
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('group', { name: 'video.keyboardPlayer' })).toHaveClass('aspect-video', 'min-h-[200px]');
    expect(screen.getByRole('link', { name: 'video.watchOnYoutube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=abcdefghijk&t=30');
    expect(screen.queryByRole('button', { name: 'video.reloadPlayer' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'video.play' }));
    expect(container.querySelector('iframe')).toHaveAttribute('src', expect.stringContaining('start=30'));
    expect(screen.getByRole('group', { name: 'video.keyboardPlayer' })).toHaveClass('min-h-[200px]');
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('ignores foreign error messages and reloads a video at its last observed position', () => {
    const onPlay = vi.fn();
    const { container } = render(<YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} onPlay={onPlay} />);
    fireEvent.click(screen.getByRole('button', { name: 'video.play' }));
    const frame = container.querySelector('iframe')!;
    const message = (origin: string, data: object) => fireEvent(window, new MessageEvent('message', {
      source: frame.contentWindow, origin, data: JSON.stringify(data),
    }));
    message('https://other.example', { event: 'onError', info: 150 });
    expect(screen.queryByRole('alert')).toBeNull();
    message(YOUTUBE_EMBED_ORIGIN, { event: 'infoDelivery', info: { currentTime: 45.9 } });
    message(YOUTUBE_EMBED_ORIGIN, { event: 'onError', info: 150 });
    expect(screen.getByRole('alert')).toHaveTextContent('video.playbackUnavailable');
    fireEvent.click(screen.getByRole('button', { name: 'video.reloadPlayer' }));
    expect(container.querySelector('iframe')).not.toBe(frame);
    expect(container.querySelector('iframe')).toHaveAttribute('src', expect.stringContaining('start=45'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onPlay).toHaveBeenCalledTimes(1);
  });
});

describe('focused keyboard controls', () => {
  it('starts on K only on the focused player and preserves native button handling', () => {
    const onPlay = vi.fn();
    const { container } = render(<><input aria-label="Search lessons" /><YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} onPlay={onPlay} /></>);
    const surface = screen.getByRole('group', { name: 'video.keyboardPlayer' });
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'k' });
    fireEvent.keyDown(surface, { key: 'k', ctrlKey: true });
    fireEvent.keyDown(screen.getByRole('button', { name: 'video.play' }), { key: 'k' });
    expect(container.querySelector('iframe')).toBeNull();
    surface.focus();
    fireEvent.keyDown(surface, { key: 'k' });
    expect(container.querySelector('iframe')).not.toBeNull();
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('focuses an explicitly selected lesson and restores focus after play or reload', () => {
    const { container } = render(<YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} focusOnMount />);
    const surface = screen.getByRole('group', { name: 'video.keyboardPlayer' });
    expect(surface).toHaveFocus();
    const play = screen.getByRole('button', { name: 'video.play' });
    play.focus();
    fireEvent.click(play, { detail: 1 });
    expect(surface).toHaveFocus();
    expect(container.querySelector('iframe')).not.toBeNull();
    const reload = screen.getByRole('button', { name: 'video.reloadPlayer' });
    reload.focus();
    fireEvent.click(reload);
    expect(surface).toHaveFocus();
  });

  it('supports fullscreen before playback without loading the third-party iframe', () => {
    const { container } = render(<YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} />);
    const surface = screen.getByRole('group', { name: 'video.keyboardPlayer' });
    const request = vi.fn().mockResolvedValue(undefined);
    const original = Object.getOwnPropertyDescriptor(document, 'fullscreenEnabled');
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    Object.defineProperty(surface, 'requestFullscreen', { configurable: true, value: request });
    try {
      surface.focus();
      fireEvent.keyDown(surface, { key: 'f' });
      fireEvent.keyDown(surface, { key: 'f', repeat: true });
      expect(request).toHaveBeenCalledTimes(1);
      expect(container.querySelector('iframe')).toBeNull();
    } finally {
      if (original) Object.defineProperty(document, 'fullscreenEnabled', original);
      else Reflect.deleteProperty(document, 'fullscreenEnabled');
    }
  });

  it('sends bounded keyboard commands only to the current trusted iframe', () => {
    const { container } = render(<YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} autoPlay />);
    const frame = container.querySelector('iframe')!;
    const surface = screen.getByRole('group', { name: 'video.keyboardPlayer' });
    fireEvent.load(frame);
    const post = vi.spyOn(frame.contentWindow!, 'postMessage');
    const info = (origin: string) => fireEvent(window, new MessageEvent('message', {
      source: frame.contentWindow, origin, data: JSON.stringify({ event: 'infoDelivery', info: { currentTime: 50, duration: 100, playerState: 1, volume: 95, muted: false } }),
    }));
    surface.focus();
    info('https://other.example');
    fireEvent.keyDown(surface, { key: 'j' });
    expect(post).not.toHaveBeenCalled();
    info(YOUTUBE_EMBED_ORIGIN);
    const key = (key: string) => fireEvent.keyDown(surface, { key });
    key('k'); key('j'); key('ArrowRight'); key('9'); key('ArrowUp'); key('m');
    const sent = post.mock.calls.map(([message, origin]) => ({ command: JSON.parse(message as string).func, args: JSON.parse(message as string).args, origin }));
    expect(sent).toEqual([
      { command: 'pauseVideo', args: [], origin: YOUTUBE_EMBED_ORIGIN },
      { command: 'seekTo', args: [40, true], origin: YOUTUBE_EMBED_ORIGIN },
      { command: 'seekTo', args: [45, true], origin: YOUTUBE_EMBED_ORIGIN },
      { command: 'seekTo', args: [90, true], origin: YOUTUBE_EMBED_ORIGIN },
      { command: 'setVolume', args: [100], origin: YOUTUBE_EMBED_ORIGIN },
      { command: 'mute', args: [], origin: YOUTUBE_EMBED_ORIGIN },
    ]);
  });
});

describe('speed and editorial navigation', () => {
  it('only displays confirmed speed and sends supported rate commands', () => {
    const { container } = render(<YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} autoPlay />);
    const frame = container.querySelector('iframe')!;
    fireEvent.load(frame);
    const post = vi.spyOn(frame.contentWindow!, 'postMessage');
    const info = (data: object) => fireEvent(window, new MessageEvent('message', { source: frame.contentWindow, origin: YOUTUBE_EMBED_ORIGIN, data: JSON.stringify(data) }));
    expect(screen.queryByRole('combobox')).toBeNull();
    info({ event: 'infoDelivery', info: { playbackRate: 1, availablePlaybackRates: [0.5, 1, 1.5, 2] } });
    const speed = screen.getByRole('combobox');
    expect(speed).toHaveValue('1');
    fireEvent.change(speed, { target: { value: '1.5' } });
    expect(post).toHaveBeenLastCalledWith(expect.stringContaining('"func":"setPlaybackRate","args":[1.5]'), YOUTUBE_EMBED_ORIGIN);
    expect(speed).toHaveValue('1');
    expect(localStorage.getItem(PLAYBACK_RATE_KEY)).toBeNull();
    info({ event: 'onPlaybackRateChange', info: 1.5 });
    expect(speed).toHaveValue('1.5');
    expect(localStorage.getItem(PLAYBACK_RATE_KEY)).toBe('1.5');
    fireEvent.keyDown(screen.getByRole('group', {name:'video.keyboardPlayer'}), {key:'>',shiftKey:true});
    expect(post).toHaveBeenLastCalledWith(expect.stringContaining('"func":"setPlaybackRate","args":[2]'), YOUTUBE_EMBED_ORIGIN);
  });
  it('navigates editorial lessons without loading a video before consent', () => {
    const next = vi.fn(), previous = vi.fn();
    const { container } = render(<YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} onNextLesson={next} onPreviousLesson={previous} />);
    const surface = screen.getByRole('group', {name:'video.keyboardPlayer'});
    fireEvent.keyDown(surface, {key:'N',shiftKey:true});
    fireEvent.keyDown(surface, {key:'P',shiftKey:true});
    expect(next).toHaveBeenCalledTimes(1);
    expect(previous).toHaveBeenCalledTimes(1);
    expect(container.querySelector('iframe')).toBeNull();
  });
});

describe('remembered playback speed', () => {
  it.each([true, false])('restores a preference only when supported (%s)', supported => {
    localStorage.setItem(PLAYBACK_RATE_KEY, '1.5');
    const { container } = render(<YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} />);
    expect(container.querySelector('iframe')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'video.play' }));
    const frame = container.querySelector('iframe')!;
    fireEvent.load(frame);
    const post = vi.spyOn(frame.contentWindow!, 'postMessage');
    const info = () => fireEvent(window, new MessageEvent('message', { source: frame.contentWindow, origin: YOUTUBE_EMBED_ORIGIN, data: JSON.stringify({ event: 'infoDelivery', info: { playbackRate: 1, availablePlaybackRates: supported ? [1, 1.5, 2] : [1, 2] } }) }));
    info();
    info();
    expect(post).toHaveBeenCalledTimes(supported ? 1 : 0);
    if (supported) expect(post).toHaveBeenCalledWith(expect.stringContaining('"func":"setPlaybackRate","args":[1.5]'), YOUTUBE_EMBED_ORIGIN);
    expect(screen.getByRole('combobox')).toHaveValue('1');
    expect(localStorage.getItem(PLAYBACK_RATE_KEY)).toBe('1.5');
  });
});
