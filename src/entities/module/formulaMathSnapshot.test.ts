import { afterEach, describe, expect, it, vi } from 'vitest';
import { getFormulaMathSnapshot } from './formulaMathSnapshot';

afterEach(() => vi.unstubAllGlobals());

describe('formula rendering asset', () => {
  it('keys MathML by the exact source expression', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({version: 1, entries: [{latex: 'x^2', mathml: '<math/>'}]}), {headers: {'content-type': 'application/json'}})));
    const snapshot = await getFormulaMathSnapshot();
    expect(snapshot.get('x^2')).toBe('<math/>');
    expect(snapshot.get('x^3')).toBeUndefined();
  });
  it('does not interpret an SPA fallback as a snapshot', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html/>', {headers: {'content-type': 'text/html'}})));
    expect((await getFormulaMathSnapshot()).size).toBe(0);
  });
});
