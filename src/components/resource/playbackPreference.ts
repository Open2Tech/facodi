/** Non-sensitive browser preference shared across FACODI lesson players. */
export const PLAYBACK_RATE_KEY = 'facodi-playback-rate:v1';

export function readPreferredRate(): number | undefined {
  try {
    const raw = localStorage.getItem(PLAYBACK_RATE_KEY);
    if (!raw) return undefined;
    const rate = Number(raw);
    return Number.isFinite(rate) && rate > 0 && rate <= 16 ? rate : undefined;
  } catch { return undefined; }
}

export function savePreferredRate(rate: number) {
  if (!Number.isFinite(rate) || rate <= 0 || rate > 16) return;
  try { localStorage.setItem(PLAYBACK_RATE_KEY, String(rate)); } catch { /* Playback must remain usable. */ }
}
