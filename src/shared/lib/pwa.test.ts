import { describe, expect, it, vi } from 'vitest';
import { STALE_BUNDLE_RELOAD_KEY, recoverStaleBundle } from './pwa';

const memory = () => { const data = new Map<string, string>(); return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }; };

describe('recoverStaleBundle', () => {
  it('reloads once per minute so a missing chunk cannot loop', () => {
    const storage = memory(), reload = vi.fn();
    const event = new Event('vite:preloadError', { cancelable: true });
    expect(recoverStaleBundle(event, storage, reload, 100_000)).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    expect(storage.getItem(STALE_BUNDLE_RELOAD_KEY)).toBe('100000');
    expect(recoverStaleBundle(new Event('x'), storage, reload, 130_000)).toBe(false);
    expect(recoverStaleBundle(new Event('x'), storage, reload, 170_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('leaves the error visible when storage is unavailable', () => {
    const reload = vi.fn();
    const storage = { getItem: () => { throw new Error('blocked'); }, setItem: vi.fn() };
    expect(recoverStaleBundle(new Event('x', { cancelable: true }), storage, reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
