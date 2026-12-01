import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { YouTubePlayer } from './YouTubePlayer';
import { YOUTUBE_EMBED_ORIGIN } from './youtubeBridge';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('YouTubePlayer recovery', () => {
  it('keeps the original source accessible without loading the embed until play', () => {
    const onPlay = vi.fn();
    const { container } = render(<YouTubePlayer videoId="abcdefghijk" title="Study lesson" thumbnail={null} start={30} onPlay={onPlay} />);
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('link', { name: 'video.watchOnYoutube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=abcdefghijk&t=30');
    expect(screen.queryByRole('button', { name: 'video.reloadPlayer' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'video.play' }));
    expect(container.querySelector('iframe')).toHaveAttribute('src', expect.stringContaining('start=30'));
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
