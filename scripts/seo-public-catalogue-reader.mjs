import { setTimeout as delay } from 'node:timers/promises';
import {
  fetchSnapshotResources, fetchSnapshotRelations, fetchSnapshotRows, snapshotRelationParents,
  shouldRetrySnapshotTimeout, snapshotGatewayRetryDelay, createSnapshotReadBudget,
} from './seo-catalog-pagination.mjs';
import { assertCompleteSequenceSnapshot, exactSnapshotCount } from '../src/shared/seo/snapshots.ts';

/** Per-run public-reader state. No shared mutable budgets across export jobs.
 * The existing count checks detect some drift, not a transactional revision.
 */
export function createPublicCatalogueReader(env = process.env) {
  const { VITE_SUPABASE_URL: envUrl, VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey } = env;
  if (!envUrl || !publishableKey) {
    throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are required for SEO snapshots.');
  }
  let projectUrl;
  try {
    projectUrl = new URL(envUrl);
  } catch {
    throw new Error('VITE_SUPABASE_URL must be a valid HTTP(S) URL for SEO snapshots.');
  }
  if (!['http:', 'https:'].includes(projectUrl.protocol)) {
    throw new Error('VITE_SUPABASE_URL must be a valid HTTP(S) URL for SEO snapshots.');
  }

  const isBuildPlaceholder = projectUrl.hostname.endsWith('.invalid');
  // A provider outage must not turn every page into a retry storm.
  let gatewayRetriesRemaining = 4;
  const readBudget = createSnapshotReadBudget();

  async function request(pathname, { method = 'GET', query = {}, body, count = false, retryStatementTimeout = false, timeoutAttempt = 0, gatewayAttempt = 0 } = {}) {
    const url = new URL(`/rest/v1/${pathname}`, projectUrl);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    const headers = {
      apikey: publishableKey,
      authorization: `Bearer ${publishableKey}`,
      'X-Client-Info': 'facodi-seo-catalogue/1',
      'Accept-Profile': 'facodi',
    };
    if (method !== 'GET') {
      headers['Content-Profile'] = 'facodi';
      headers['Content-Type'] = 'application/json';
    }
    if (count) headers.Prefer = 'count=exact';
    readBudget.request(count);
    const response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!response.ok) {
      const detail = await response.text();
      let code;
      try { code = JSON.parse(detail)?.code; } catch { /* Preserve the original response error. */ }
      if (response.status === 500 && code === '57014') readBudget.statementTimeout();
      if (shouldRetrySnapshotTimeout(pathname, method, query, retryStatementTimeout) && response.status === 500 && timeoutAttempt < 2) {
        if (code === '57014') {
          console.warn(`SEO snapshot read timed out: ${pathname}; retrying (${timeoutAttempt + 1}/2).`);
          await delay(750 * (timeoutAttempt + 1));
          return request(pathname, { method, query, body, count, retryStatementTimeout, timeoutAttempt: timeoutAttempt + 1, gatewayAttempt });
        }
      }
      const gatewayDelay = snapshotGatewayRetryDelay({
        pathname, method, status: response.status, code, attempt: gatewayAttempt,
        remaining: gatewayRetriesRemaining, retryStatementTimeout,
      });
      if (gatewayDelay !== null) {
        gatewayRetriesRemaining--;
        readBudget.gatewayRetry();
        console.warn(`SEO snapshot gateway error ${response.status}: ${pathname}; retrying in ${gatewayDelay / 1000}s (${gatewayRetriesRemaining} build retries remaining).`);
        await delay(gatewayDelay);
        return request(pathname, { method, query, body, count, retryStatementTimeout, timeoutAttempt, gatewayAttempt: gatewayAttempt + 1 });
      }
      const error = new Error(`SEO snapshot request ${method} ${url.pathname} failed (${response.status}): ${detail.slice(0, 500)}`);
      if (response.status === 500 && code === '57014') error.code = code;
      else if ([502, 503, 504].includes(response.status) && code !== '57014') error.code = 'SEO_CATALOG_UNAVAILABLE';
      throw error;
    }
    return { data: await response.json(), contentRange: response.headers.get('content-range') };
  }

  // Catalog writes may overlap a live SEO build. Retry only explicit count drift,
  // never publish a partial scan or silently suppress transport/permission failures.
  async function retryCatalogScan(label, scan) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await scan();
      } catch (error) {
        if (!(error instanceof Error) ||
            error.message !== `Public ${label} changed during snapshot generation; retry the build.` ||
            attempt >= 3) throw error;
        console.warn(`Public ${label} changed during snapshot generation; restarting scan (${attempt}/2).`);
        await delay(750 * attempt);
      }
    }
  }

  async function fetchRows(table, filters) {
    return retryCatalogScan(table, () => fetchSnapshotRows(request, exactSnapshotCount, table, filters));
  }


  async function readPublicCatalogue() {
    // The full public sequence RPC and exact relation counts are expensive.
    // Avoid competing catalogue scans during live Workers builds; preserve all
    // completeness checks and retry semantics, rather than publishing partial SEO.
    const courses = await fetchRows('courses', {
      select: 'slug,title,summary,description_html,code,language,institution,ects_total,learning_object_id',
      published: 'eq.true', status: 'eq.active', order: 'slug.asc',
    });
    const units = await fetchRows('curricular_units', {
      select: 'slug,title,summary,description_html,code,language,ects,learning_object_id,courses!inner(slug,title,institution,published,status)',
      slug: 'not.is.null', status: 'eq.active', 'courses.published': 'eq.true', 'courses.status': 'eq.active', order: 'slug.asc',
    });
    const sequenceResponse = await request('rpc/list_public_editorial_sequences_v1', { method: 'POST', body: {}, count: true, retryStatementTimeout: true });
    const resources = await retryCatalogScan('learning_objects', () => fetchSnapshotResources(request, exactSnapshotCount));
    const { data: sequences, contentRange } = sequenceResponse;
    assertCompleteSequenceSnapshot(sequences, contentRange);
    // Only unit trails, module materials and public sequence lessons are consumed below.
    // Read these same public relations under anon RLS in bounded parent-index batches.
    const parentIds = snapshotRelationParents(units, resources, sequences);
    const relations = await retryCatalogScan('learning_object_relations', () => fetchSnapshotRelations(request, exactSnapshotCount, 500, parentIds));
    if (!courses.length && !units.length && !resources.length && !sequences.length) {
      throw new Error('Supabase returned no public catalogue rows; refusing to publish a static-only sitemap for a configured project.');
    }

    const videos = await fetchRows('youtube_videos', {
      select: 'id,learning_object_id,youtube_video_id',
      status: 'eq.published', order: 'id.asc',
    });
    return { courses, units, sequences, resources, relations, videos };
  }
  return { isBuildPlaceholder, readPublicCatalogue, summary: () => readBudget.summary() };
}
