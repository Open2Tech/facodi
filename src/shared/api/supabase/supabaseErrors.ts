export interface SupabaseErrorLike {
  message?: string | null;
  details?: string | null;
  hint?: string | null;
  code?: string | null;
}

export function getSupabaseErrorMessage(error: SupabaseErrorLike | null | undefined): string {
  if (!error) return '';
  return error.message || error.details || error.hint || error.code || 'Unknown error';
}

// Keep stable database and HTTP codes at expensive read boundaries; the UI still receives an Error.
export function toSupabaseReadError(error: SupabaseErrorLike, status: number, signal?: AbortSignal) {
  return Object.assign(new Error(getSupabaseErrorMessage(error)), {
    code: error.code, status, ...(signal?.aborted ? { name: 'AbortError' } : {}),
  });
}

// Some timeouts, pool waits and dropped connections are transient.
const TRANSIENT_ERROR = /statement timeout|timed out|failed to fetch|load failed|networkerror/i;

export function isTransientSupabaseError(error: unknown): boolean {
  return error instanceof Error && error.name !== 'AbortError' && TRANSIENT_ERROR.test(error.message);
}

/** Reads retry transient failures a few times with backoff; other errors once, as before. */
export function retryRead(failureCount: number, error: unknown): boolean {
  if (error instanceof Error && error.name === 'AbortError') return false;
  return failureCount < (isTransientSupabaseError(error) ? 3 : 1);
}

/** Expensive course reads own their retry budget in TanStack Query, not in both SDK and Query.
 * PostgreSQL cancellation/timeouts are not network failures. Recover manually instead of replaying
 * the same costly plan. Allow only one retry for a dropped connection or transient gateway. */
export function retryExpensiveRead(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1 || !(error instanceof Error) || error.name === 'AbortError') return false;
  if (('code' in error && error.code === '57014') || /statement timeout|timed out/i.test(error.message)) return false;
  return ('status' in error && (error.status === 0 || error.status === 503 || error.status === 520))
    || /failed to fetch|load failed|networkerror/i.test(error.message);
}
