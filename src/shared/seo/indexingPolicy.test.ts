import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { isPrivateRoute, isPreviewHost, NOINDEX, PRIVATE_ROUTE_PREFIXES } from './indexingPolicy';

describe('shared indexing policy', () => {
  it('keeps private route prefixes aligned with static asset headers', () => {
    const staticHeaders = readFileSync('public/_headers', 'utf8');
    const prefixes = [...staticHeaders.matchAll(/^(\/[^\s*]+)\*\r?\n\s+X-Robots-Tag: noindex, nofollow, noarchive\s*$/gm)]
      .map(match => match[1]).sort();
    expect(prefixes).toEqual([...PRIVATE_ROUTE_PREFIXES].sort());
    for (const prefix of PRIVATE_ROUTE_PREFIXES) {
      expect(isPrivateRoute(prefix)).toBe(true);
      expect(isPrivateRoute(prefix + '/example')).toBe(true);
    }
    expect(NOINDEX).toBe('noindex, nofollow, noarchive');
  });

  it('keeps public catalog routes indexable and treats private paths conservatively', () => {
    for (const path of ['/', '/courses', '/courses/example', '/units', '/resources/example', '/sequences/example', '/community']) {
      expect(isPrivateRoute(path), path).toBe(false);
    }
    expect(isPrivateRoute('/DASHBOARD')).toBe(true);
  });

  it('recognizes base and branch Workers previews without matching lookalike domains', () => {
    for (const host of ['facodi.marcelo-0d6.workers.dev', 'branch.facodi.marcelo-0d6.workers.dev', 'BRANCH.FACODI.WORKERS.DEV']) {
      expect(isPreviewHost(host), host).toBe(true);
    }
    for (const host of ['facodi.com', 'workers.dev.example.org', 'notworkers.dev', 'localhost']) {
      expect(isPreviewHost(host), host).toBe(false);
    }
  });
});
