import { setTimeout as delay } from 'node:timers/promises';
import {
  fetchSnapshotRelations, fetchSnapshotRows, fetchSnapshotSequences, snapshotRelationParents,
  shouldRetrySnapshotTimeout, isSnapshotGatewayFailure, snapshotGatewayRetryDelay, createSnapshotReadBudget,
} from './seo-catalog-pagination.mjs';
import { exactSnapshotCount } from '../src/shared/seo/snapshots.ts';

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
      else if (isSnapshotGatewayFailure(response.status) && code !== '57014') error.code = 'SEO_CATALOG_UNAVAILABLE';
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


  async function readPublicPages() {
    const courses = await fetchRows('courses', {
      select: 'slug,title,summary,description_html,code,language,institution,ects_total,learning_object_id',
      published: 'eq.true', status: 'eq.active', order: 'slug.asc',
    });
    const units = await fetchRows('curricular_units', {
      select: 'slug,title,summary,description_html,code,language,ects,learning_object_id,courses!inner(slug,title,institution,published,status)',
      slug: 'not.is.null', published: 'eq.true', status: 'eq.active', 'courses.published': 'eq.true', 'courses.status': 'eq.active', order: 'slug.asc',
    });
    const resourceTypes = ['topic', 'collection', 'course', 'external_resource', 'video', 'module', 'curricular_unit', 'document', 'playlist'];
    const resources = [];
    for (const objectType of resourceTypes) {
      const typeRows = await retryCatalogScan(`learning_objects:${objectType}`, () => fetchSnapshotRows(request, exactSnapshotCount, 'learning_objects', {
        select: 'id,slug,title,description,object_type,status,language,tags,metadata,source_url',
        published: 'eq.true',
        status: 'in.(active,published)',
        object_type: `eq.${objectType}`,
        order: 'slug.asc',
      }));
      resources.push(...typeRows);
    }
    if (!courses.length && !units.length && !resources.length) {
      throw new Error('Supabase returned no public catalogue rows; refusing to publish a static-only sitemap for a configured project.');
    }

    return { courses, units, resources };
  }

  // Small editorial tables: one bounded read each, embedded credits avoid N+1 lookups.
  // RLS returns only published rows; embedded drafts come back null and are dropped.
  async function readPublications() {
    const { data: publications } = await request('publications', { query: {
      select: 'slug,category,tags,original_language,title,summary,published_on,date_precision,seo_title,seo_description,cover_image_url,cover_image_alt,updated_at,'
        + 'people:publication_people(role,sort_order,profile:project_profiles(slug,entity_kind,display_name,website_url))',
      publication_state: 'eq.published', order: 'published_on.desc,slug.asc', limit: '1000',
    } });
    const { data: people } = await request('project_profiles', { query: {
      select: 'slug,relationship_kind,display_name,role_label,headline,description,affiliation,photo_url,links',
      entity_kind: 'eq.person', publication_state: 'eq.published', verification_state: 'eq.verified_public',
      order: 'slug.asc', limit: '1000',
    } });
    return { publications, people };
  }

  // The independent staging export still verifies the full learning graph.
  // Public page discovery needs no relation scan or second video catalogue.
  async function readPublicCatalogue() {
    const { courses, units, resources } = await readPublicPages();
    const sequences = await fetchSnapshotSequences(request, resources);
    const parentIds = snapshotRelationParents(units, resources, sequences);
    const relations = await retryCatalogScan('learning_object_relations', () => fetchSnapshotRelations(request, exactSnapshotCount, 500, parentIds));
    const videos = await fetchRows('youtube_videos', {
      select: 'id,learning_object_id,youtube_video_id',
      status: 'eq.published', order: 'id.asc',
    });
    return { courses, units, sequences, resources, relations, videos };
  }
  return { isBuildPlaceholder, readPublicPages, readPublications, readPublicCatalogue, summary: () => readBudget.summary() };
}
