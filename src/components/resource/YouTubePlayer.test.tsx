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
