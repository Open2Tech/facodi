import { describe, expect, it } from 'vitest';
import { isTransientSupabaseError, retryRead, retryExpensiveRead, toSupabaseReadError } from '@/shared/api/supabase/supabaseErrors';

describe('retryRead', () => {
  it('retries statement timeouts and dropped connections up to three times', () => {
    for (const message of ['canceling statement due to statement timeout', 'TypeError: Failed to fetch', 'Load failed']) {
      const error = new Error(message);
      expect(isTransientSupabaseError(error)).toBe(true);
      expect(retryRead(2, error)).toBe(true);
      expect(retryRead(3, error)).toBe(false);
    }
  });

  it('retries other errors once and never retries cancellations', () => {
    const denied = new Error('permission denied for table learning_objects');
    expect(retryRead(0, denied)).toBe(true);
    expect(retryRead(1, denied)).toBe(false);
    const aborted = Object.assign(new Error('signal timed out'), { name: 'AbortError' });
    expect(isTransientSupabaseError(aborted)).toBe(false);
    expect(retryRead(0, aborted)).toBe(false);
  });
});


describe('retryExpensiveRead', () => {
  it('preserves SQLSTATE and never repeats a canceled or timed-out statement', () => {
    const timeout = toSupabaseReadError({ code: '57014', message: 'Coverage unavailable' }, 500);
    expect(timeout).toMatchObject({ code: '57014', status: 500, message: 'Coverage unavailable' });
    expect(retryExpensiveRead(0, timeout)).toBe(false);
    expect(retryExpensiveRead(0, new Error('canceling statement due to statement timeout'))).toBe(false);
    expect(retryExpensiveRead(0, toSupabaseReadError({ code: '42501', message: 'Forbidden' }, 403))).toBe(false);
    const controller = new AbortController();
    controller.abort();
    const aborted = toSupabaseReadError({ message: 'Failed to fetch' }, 0, controller.signal);
    expect(retryExpensiveRead(0, aborted)).toBe(false);
  });

  it('allows one retry for a network or transient gateway failure only', () => {
    for (const error of [
      toSupabaseReadError({ message: 'Service unavailable' }, 503),
      toSupabaseReadError({ message: 'Unknown error' }, 520),
      toSupabaseReadError({ message: 'Failed to fetch' }, 0),
    ]) {
      expect(retryExpensiveRead(0, error)).toBe(true);
      expect(retryExpensiveRead(1, error)).toBe(false);
    }
  });
});
