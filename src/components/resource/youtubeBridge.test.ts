import { describe, expect, it } from 'vitest';
import { embedUrl, isYouTubeOrigin, readCurrentTime, readPlaybackError, watchUrl } from './youtubeBridge';

describe('YouTube bridge', () => {
  it('reads the playback position only from infoDelivery payloads', () => {
    expect(readCurrentTime(JSON.stringify({ event: 'infoDelivery', info: { currentTime: 12.5 } }))).toBe(12.5);
    expect(readCurrentTime(JSON.stringify({ event: 'infoDelivery', info: { volume: 100 } }))).toBeNull();
    expect(readCurrentTime(JSON.stringify({ event: 'infoDelivery', info: { currentTime: -1 } }))).toBeNull();
    expect(readCurrentTime({ info: { currentTime: 3 } })).toBeNull();
    expect(readCurrentTime('not json')).toBeNull();
  });

  it('accepts messages only from YouTube origins', () => {
    expect(isYouTubeOrigin('https://www.youtube-nocookie.com')).toBe(true);
    expect(isYouTubeOrigin('https://evil.example')).toBe(false);
  });

  it('recognizes explicit playback errors and ignores malformed or unrelated messages', () => {
    expect(readPlaybackError(JSON.stringify({ event: 'onError', info: 150 }))).toBe(true);
    expect(readPlaybackError(JSON.stringify({ event: 'infoDelivery', info: 150 }))).toBe(false);
    expect(readPlaybackError(JSON.stringify({ event: 'onError', info: '150' }))).toBe(false);
    expect(readPlaybackError('not json')).toBe(false);
  });

  it('links to the original source without allowing arbitrary URL origins', () => {
    expect(watchUrl('abc', false, 90.5)).toBe('https://www.youtube.com/watch?v=abc&t=90');
    expect(watchUrl('PLabc', true, 90)).toBe('https://www.youtube.com/playlist?list=PLabc');
    expect(watchUrl('abc&evil=x')).toBe('https://www.youtube.com/watch?v=abc%26evil%3Dx');
    expect(watchUrl('abc', false, NaN)).toBe('https://www.youtube.com/watch?v=abc');
  });

  it('builds the privacy-enhanced embed with the JS API and optional start', () => {
    expect(embedUrl('abc', 'https://app.test', 90)).toBe('https://www.youtube-nocookie.com/embed/abc?autoplay=1&rel=0&enablejsapi=1&origin=https%3A%2F%2Fapp.test&playsinline=1&start=90');
    expect(embedUrl('abc', 'https://app.test', null)).not.toContain('start=');
  });
});
