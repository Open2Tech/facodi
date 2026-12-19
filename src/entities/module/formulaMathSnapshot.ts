export async function getFormulaMathSnapshot(signal?: AbortSignal): Promise<Map<string, string>> {
  const response = await fetch('/lab-formulas-mathml.json', { signal, cache: 'no-cache' });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    return new Map();
  }
  const value: unknown = await response.json();
  if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1
      || !('entries' in value) || !Array.isArray(value.entries)) return new Map();
  const entries = new Map<string, string>();
  for (const item of value.entries) {
    if (item && typeof item.latex === 'string' && typeof item.mathml === 'string'
        && item.latex.length <= 2000 && item.mathml.length <= 100000) {
      entries.set(item.latex, item.mathml);
    }
  }
  return entries;
}
