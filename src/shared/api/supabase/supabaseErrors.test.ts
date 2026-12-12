import { describe, expect, it } from 'vitest';
import { isTransientSupabaseError, retryRead } from '@/shared/api/supabase/supabaseErrors';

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
  });
});
