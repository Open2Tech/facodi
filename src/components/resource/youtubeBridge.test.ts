import { describe, expect, it } from 'vitest';
import { embedUrl, isYouTubeOrigin, readCurrentTime, readPlaybackError, watchUrl } from './youtubeBridge';
import { playbackShortcut, readPlaybackSnapshot, readPlaybackRates, adjacentPlaybackRate } from './youtubeBridge';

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

describe('keyboard shortcut state', () => {
  it('ignores malformed and out-of-range values without overwriting known state', () => {
    expect(readPlaybackSnapshot(JSON.stringify({ event: 'infoDelivery', info: { currentTime: -1, duration: '99', volume: 101, muted: 1, playerState: 99 } }))).toEqual({});
    expect(readPlaybackSnapshot(JSON.stringify({ event: 'onStateChange', info: 2 }))).toEqual({ state: 2 });
    expect(readPlaybackSnapshot(JSON.stringify({ event: 'initialDelivery', info: { currentTime: 0, duration: 60, volume: 0, muted: true, playerState: 1 } }))).toEqual({ time: 0, duration: 60, volume: 0, muted: true, state: 1 });
  });
  it('clamps seeking and volume, and leaves incomplete state untouched', () => {
    expect(playbackShortcut('j', {time: 3})).toMatchObject({ command:'seekTo', args:[0,true] });
    expect(playbackShortcut('l', {time: 58,duration:60})).toMatchObject({ command:'seekTo', args:[60,true] });
    expect(playbackShortcut('ArrowDown', {volume:2})).toMatchObject({ command:'setVolume', args:[0] });
    expect(playbackShortcut('0', {duration:60})).toMatchObject({ command:'seekTo', args:[0,true] });
    expect(playbackShortcut('9', {})).toBeNull();
    expect(playbackShortcut('k', {})).toBeNull();
    expect(playbackShortcut('m', {muted:true})).toMatchObject({command:'unMute'});
    expect(playbackShortcut('k', {state:2})).toMatchObject({command:'playVideo'});
    expect(playbackShortcut('Shift+N', {}, {index:0,total:2})).toMatchObject({command:'nextVideo'});
    expect(playbackShortcut('Shift+P', {}, {index:0,total:2})).toBeNull();
    expect(playbackShortcut('Shift+N', {}, {index:1,total:2})).toBeNull();
  });
});

it('uses only reported rates and stops at supported boundaries', () => {
  const rates = readPlaybackRates(JSON.stringify({event:'infoDelivery',info:{playbackRate:1,availablePlaybackRates:[2,1,0.5,1.5,1,-1,'3']}}));
  expect(rates).toEqual({rate:1,available:[0.5,1,1.5,2]});
  expect(adjacentPlaybackRate(rates,1)).toBe(1.5);
  expect(adjacentPlaybackRate(rates,-1)).toBe(0.5);
  expect(adjacentPlaybackRate({rate:2,available:[1,2]},1)).toBeUndefined();
  expect(adjacentPlaybackRate({rate:1},1)).toBeUndefined();
});
