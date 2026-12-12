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

// Statement timeouts, pool waits and dropped connections clear once the database is warm again.
const TRANSIENT_ERROR = /statement timeout|timed out|failed to fetch|load failed|networkerror/i;

export function isTransientSupabaseError(error: unknown): boolean {
  return error instanceof Error && error.name !== 'AbortError' && TRANSIENT_ERROR.test(error.message);
}

/** Reads retry transient failures a few times with backoff; other errors once, as before. */
export function retryRead(failureCount: number, error: unknown): boolean {
  return failureCount < (isTransientSupabaseError(error) ? 3 : 1);
}
