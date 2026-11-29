import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { videoInfo } from '@/entities/course/video';
import { VideoThumbnail } from './VideoCard';

const video = (id: string) => videoInfo(null, `https://www.youtube.com/watch?v=${id}`);

describe('VideoThumbnail', () => {
  it('offers responsive YouTube variants only when sizes are specified', () => {
    const info = video('abcdefghijk');
    const { container, rerender } = render(<VideoThumbnail info={info} sizes="96px" />);
    const img = () => container.querySelector('img');
    expect(img()).toHaveAttribute('srcset', 'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg 320w, https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg 480w');
    expect(img()).toHaveAttribute('sizes', '96px');
    expect(img()).toHaveAttribute('loading', 'lazy');
    expect(img()).toHaveAttribute('decoding', 'async');
    rerender(<VideoThumbnail info={info} />);
    expect(img()).not.toHaveAttribute('srcset');
  });

  it('retries the original image, then uses the icon, and resets for a different video', () => {
    const { container, rerender } = render(<VideoThumbnail info={video('abcdefghijk')} sizes="96px" />);
    const img = () => container.querySelector('img');
    fireEvent.error(img()!);
    expect(img()).toHaveAttribute('src', 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg');
    expect(img()).not.toHaveAttribute('srcset');
    fireEvent.error(img()!);
    expect(img()).toBeNull();
    rerender(<VideoThumbnail info={video('ABCDEFGHIJK')} sizes="96px" />);
    expect(img()).toHaveAttribute('srcset', expect.stringContaining('ABCDEFGHIJK/mqdefault.jpg'));
  });

  it('never derives variants for noncanonical image URLs', () => {
    const info = { ...video('abcdefghijk'), thumbnail: 'https://example.com/image.jpg' };
    const { container } = render(<VideoThumbnail info={info} sizes="96px" />);
    expect(container.querySelector('img')).not.toHaveAttribute('srcset');
  });
});
