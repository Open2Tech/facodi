// SEO-only keyset scans; public UI pagination is unchanged.
import { setTimeout as delay } from 'node:timers/promises';

/** Same canonical playlist scope as the public sequence directory's candidates. */
export function snapshotSequenceObjects(resources) {
  return resources.filter(row => row.object_type === 'playlist' && row.status === 'active' &&
    row.metadata?.playlist_type === 'facodi_owned_editorial_sequence' &&
    (row.metadata?.canonical_playlist_slug == null || row.metadata.canonical_playlist_slug === ''));
}

/** Scan bounded sequence pages and match every ID against the independently
 * read public learning-object snapshot. No client-side collation assumptions.
 * This detects missing/extra/duplicate rows, not a transactional revision. */
export async function fetchSnapshotSequences(request, resources, pause = delay) {
  const expected = new Map(snapshotSequenceObjects(resources).map(row => [row.id, row]));
  // Each row costs 0.1–0.7 s under anon RLS, so 10 rows stay well below the
  // 3 s anon timeout; dense regions step down and recover after a success.
  const pageSizes = [10, 5, 2, 1];
  let level = 0;
  let floorTimeouts = 0;
  const rows = [];
  const seen = new Set();
  let cursor;
  // Every successful non-final page adds a row; failed pages are bounded by the
  // shared timeout budget and the single retry at the one-row floor.
  const maxPages = expected.size + pageSizes.length * 2 + 2;
  for (let i = 0; i < maxPages; i++) {
    const pageSize = pageSizes[level];
    let page;
    try {
      ({ data: page } = await request('rpc/list_public_editorial_sequence_page_v1', {
        method: 'POST', retryStatementTimeout: false,
        body: { p_limit: pageSize, ...(cursor ? { p_after_title: cursor.playlist_title, p_after_id: cursor.playlist_id } : {}) },
      }));
    } catch (error) {
      // Only a proven SQL timeout permits changing the page size; the last
      // successful cursor is preserved. One retry at the floor absorbs a cold backend.
      if (error?.code !== '57014') throw error;
      // Timeouts cluster during short database stalls; let one pass first.
      await pause(1000);
      if (level === pageSizes.length - 1) {
        if (++floorTimeouts > 1) throw error;
        console.warn('SEO sequence page timed out at the minimum page size; retrying once.');
        continue;
      }
      level++;
      console.warn('SEO sequence page timed out; reducing page size to ' + pageSizes[level] + '.');
      continue;
    }
    floorTimeouts = 0;
    if (!Array.isArray(page) || page.length > pageSize) throw new Error('Unexpected public sequence page.');
    for (const sequence of page) {
      const object = expected.get(sequence?.playlist_id);
      if (!object || seen.has(sequence.playlist_id) || typeof sequence.playlist_title !== 'string' ||
          sequence.playlist_slug !== object.slug || sequence.playlist_title !== object.title ||
          !Number.isSafeInteger(sequence.item_count) || sequence.item_count < 0) {
        throw new Error('Public editorial sequences changed during snapshot generation; retry the build.');
      }
      seen.add(sequence.playlist_id);
      rows.push(sequence);
    }
    if (page.length < pageSize) {
      if (seen.size !== expected.size) throw new Error('Public editorial sequences changed during snapshot generation; retry the build.');
      return rows;
    }
    cursor = page.at(-1);
    if (level > 0) level--;
  }
  throw new Error('Public editorial sequences changed during snapshot generation; retry the build.');
}

const filters = {
  published: 'eq.true',
  status: 'in.(active,published)',
};
const projection = 'id,slug,title,description,object_type,status,language,tags,metadata,source_url';
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Walk the primary key, not a growing OFFSET. Recheck the unfiltered public
 * count at the end; a changed catalogue or an incomplete response fails closed.
 * Like the previous multi-request scan, this is not a transactional snapshot.
 */
async function fetchById(request, exactSnapshotCount, table, filters, projection, validateRow, pageSize, { verifyAfter = true, verificationProjection = 'id' } = {}) {
  const rows = [];
  let cursor;
  let expectedTotal;
  let pageCount = 0;
  const verifyCount = async () => {
    const { contentRange } = await request(table, {
      query: { ...filters, select: verificationProjection, limit: '1' },
      count: true,
    });
    if (exactSnapshotCount(contentRange, `public ${table}`) !== expectedTotal) {
      throw new Error(`Public ${table} changed during snapshot generation; retry the build.`);
    }
  };
  do {
    const { data: page, contentRange } = await request(table, {
      query: { ...filters, select: projection, order: 'id.asc', limit: String(pageSize),
        ...(cursor ? { id: `gt.${cursor}` } : {}) },
      count: expectedTotal === undefined,
    });
    pageCount++;
    if (!Array.isArray(page) || page.length > pageSize) {
      throw new Error(`Unexpected response while reading public ${table}.`);
    }
    if (expectedTotal === undefined) expectedTotal = exactSnapshotCount(contentRange, `public ${table}`);
    const incomplete = rows.length + page.length > expectedTotal || (!page.length && rows.length < expectedTotal);
    for (const row of page) {
      if (!uuidPattern.test(row?.id ?? '') || !validateRow(row) || (cursor && row.id <= cursor)) {
        throw new Error(`Invalid or repeated cursor while reading public ${table}.`);
      }
      cursor = row.id;
      rows.push(row);
    }
    if (incomplete) {
      // A publication or withdrawal can invalidate the first exact count
      // before the last page. Recount using the original scope, not the cursor.
      // Only proven drift gets the caller's bounded full-scan retry.
      await verifyCount();
      throw new Error(`Incomplete response while reading public ${table}.`);
    }
  } while (rows.length < expectedTotal);

  if (verifyAfter === true || (verifyAfter === 'multiPage' && pageCount > 1)) await verifyCount();
  return rows;
}

export async function fetchSnapshotResourcesRpc(request, pageSize = 50, pause = delay) {
  const pageSizes = [...new Set([pageSize, 50, 25, 10, 5, 2, 1]
    .filter(value => Number.isSafeInteger(value) && value > 0 && value <= pageSize))]
    .sort((a, b) => b - a);
  let lastTimeout;
  for (const size of pageSizes) {
    try {
      const rows = [];
      const seen = new Set();
      let expectedTotal;
      let page = 1;
      while (true) {
        const { data } = await request('rpc/search_public_resources_v4', {
          method: 'POST',
          body: { p_search: '', p_page: page, p_page_size: size },
        });
        if (!data || !Array.isArray(data.items) || !Number.isSafeInteger(data.total) || data.total < 0) {
          throw new Error('Unexpected public resource RPC response.');
        }
        if (expectedTotal === undefined) expectedTotal = data.total;
        if (data.total !== expectedTotal) throw new Error('Public learning_objects changed during snapshot generation; retry the build.');
        for (const row of data.items) {
          if (!uuidPattern.test(row?.id ?? '') || typeof row.slug !== 'string' || seen.has(row.id)) {
            throw new Error('Invalid or repeated public resource while reading snapshot.');
          }
          seen.add(row.id);
          rows.push(row);
        }
        if (rows.length >= expectedTotal) break;
        if (data.items.length === 0 || page >= 1000) {
          throw new Error('Incomplete response while reading public learning_objects.');
        }
        page++;
      }
      const { data: verification } = await request('rpc/search_public_resources_v4', {
        method: 'POST',
        body: { p_search: '', p_page: 1, p_page_size: size },
      });
      if (!verification || !Number.isSafeInteger(verification.total) || verification.total !== expectedTotal) {
        throw new Error('Public learning_objects changed during snapshot generation; retry the build.');
      }
      return rows.sort((a, b) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : a.id.localeCompare(b.id));
    } catch (error) {
      if (error?.code !== '57014') throw error;
      lastTimeout = error;
      await pause(750);
      console.warn(`SEO learning-object RPC timed out at page size ${size}; reducing page size.`);
    }
  }
  throw lastTimeout;
}

export async function fetchSnapshotResources(request, exactSnapshotCount, pageSize = 500, pause = delay) {
  const pageSizes = [...new Set([pageSize, 250, 100, 50, 25, 10, 5, 2, 1].filter(value => Number.isSafeInteger(value) && value > 0 && value <= pageSize))]
    .sort((a, b) => b - a);
  let lastTimeout;
  for (const size of pageSizes) {
    try {
      const rows = await fetchById(request, exactSnapshotCount, 'learning_objects', filters, projection,
        row => typeof row.slug === 'string', size);
      return rows.sort((a, b) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : a.id.localeCompare(b.id));
    } catch (error) {
      if (error?.code !== '57014') throw error;
      lastTimeout = error;
      await pause(750);
      console.warn(`SEO learning-object scan timed out at page size ${size}; reducing page size.`);
    }
  }
  throw lastTimeout;
}

/** Other public SEO tables use the same stable UUID cursor. A one-page
 * response includes its exact count in the same SQL statement; multi-page
 * scans verify the original scope at the end. Sort only after all pages pass.
 */
export async function fetchSnapshotRows(request, exactSnapshotCount, table, filters, pageSize = 500) {
  const { select, order, ...scope } = filters;
  if (!['courses', 'curricular_units', 'learning_objects', 'youtube_videos'].includes(table)
      || !['slug.asc', 'id.asc'].includes(order) || typeof select !== 'string') {
    throw new Error('Unsupported public SEO row scan.');
  }
  const fields = select.split(',');
  const projection = fields.includes('id') ? select : 'id,' + select;
  const pageSizes = [...new Set([pageSize, 250, 100, 50, 25, 10, 5, 2, 1].filter(value => Number.isSafeInteger(value) && value > 0 && value <= pageSize))]
    .sort((a, b) => b - a);
  let rows;
  let lastTimeout;
  for (const size of pageSizes) {
    try {
      rows = await fetchById(request, exactSnapshotCount, table, scope, projection,
        row => order !== 'slug.asc' || typeof row.slug === 'string', size, {
          verifyAfter: 'multiPage',
          verificationProjection: table === 'curricular_units' ? 'id,courses!inner(id)' : 'id',
        });
      break;
    } catch (error) {
      if (error?.code !== '57014') throw error;
      lastTimeout = error;
      await delay(750);
      console.warn(`SEO ${table} scan timed out at page size ${size}; reducing page size.`);
    }
  }
  if (!rows) throw lastTimeout;
  if (order === 'slug.asc') rows.sort((a, b) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : a.id.localeCompare(b.id));
  return rows;
}

/** Parent batches already have an adaptive split on SQLSTATE 57014. Retrying
 * the same large request twice before splitting amplifies database overload.
 * Retain existing retry behavior for singleton scopes and other reads. */
export function shouldRetrySnapshotTimeout(pathname, method, query = {}, retryStatementTimeout = false) {
  if (method !== 'GET') return retryStatementTimeout;
  if (['learning_objects', 'courses', 'curricular_units', 'youtube_videos'].includes(pathname)) return false;
  if (pathname !== 'learning_object_relations') return true;
  return /^in\.\([^,()]+\)$/.test(query.parent_object_id ?? '');
}

export function isSnapshotGatewayFailure(status) {
  return [502, 503, 504, 520].includes(status);
}

/** Gateway errors are not SQLSTATE 57014 and must not trigger parent-batch
 * splitting. Retry only safe reads with both per-request and per-build limits.
 * Do not retry permission, throttling or arbitrary server errors. */
export function snapshotGatewayRetryDelay({ pathname, method, status, code, attempt, remaining, retryStatementTimeout = false }) {
  const safeRead = method === 'GET' || (method === 'POST' && (pathname === 'rpc/list_public_editorial_sequence_page_v1' || (retryStatementTimeout && pathname === 'rpc/list_public_editorial_sequences_v1')));
  if (!safeRead || code === '57014' || !isSnapshotGatewayFailure(status) || attempt >= 2 || remaining <= 0) return null;
  return 3000 * (2 ** attempt);
}

/** Bound timeout amplification across every page, retry and recursive split.
 * Exhaustion is deliberately not SQLSTATE 57014: callers must stop, not split.
 * Counters are aggregate only; no URLs, credentials or catalogue rows in logs.
 */
export function createSnapshotReadBudget(maxTimeouts = 12) {
  if (!Number.isSafeInteger(maxTimeouts) || maxTimeouts < 1) throw new Error('Invalid SEO timeout budget.');
  const counts = { requests: 0, exactCounts: 0, statementTimeouts: 0, gatewayRetries: 0 };
  return {
    request(count) {
      counts.requests++;
      if (count) counts.exactCounts++;
    },
    statementTimeout() {
      counts.statementTimeouts++;
      if (counts.statementTimeouts >= maxTimeouts) {
        throw Object.assign(new Error('SEO snapshot SQL timeout budget exhausted; aborting catalogue scan without publishing partial catalogue.'), { code: 'SEO_CATALOG_UNAVAILABLE' });
      }
    },
    gatewayRetry() { counts.gatewayRetries++; },
    summary() { return { ...counts }; },
  };
}

/** Only parent types consumed by the SEO graph. All IDs come from public reads. */
export function snapshotRelationParents(units, resources, sequences) {
  return [...new Set([
    ...units.map(unit => unit.learning_object_id).filter(Boolean),
    ...resources.filter(resource => resource.object_type === 'module').map(resource => resource.id),
    ...sequences.map(sequence => sequence.playlist_id),
  ])].sort();
}

/** Scope each exact count to indexed parent IDs rather than counting all relation
 * types under public RLS. Keep bounded, disjoint batches and recheck all counts
 * after the scan so a withdrawal cannot silently produce incomplete pages. */
async function fetchRelationsForParents(request, exactSnapshotCount, table, baseFilters, select, valid, pageSize, parentIds) {
  if (!Array.isArray(parentIds) || !parentIds.every(id => typeof id === 'string' && uuidPattern.test(id))) {
    throw new Error('Invalid public relation parent scope.');
  }
  const parents = [...new Set(parentIds.map(id => id.toLowerCase()))].sort();
  const rows = [];
  const partitions = [];
  const batchSize = 64;
  const scopedFilters = ids => ({ ...baseFilters, parent_object_id: 'in.(' + ids.join(',') + ')' });
  const drift = () => new Error('Public ' + table + ' changed during snapshot generation; retry the build.');
  // A busy public database may handle smaller indexed parent scopes even when
  // a 64-parent count/page repeatedly times out. Split only on SQLSTATE 57014,
  // discard the failed attempt, and retain every successful disjoint leaf.
  async function scan(ids) {
    const allowed = new Set(ids);
    try {
      const part = await fetchById(request, exactSnapshotCount, table, scopedFilters(ids), select,
        row => valid(row) && allowed.has(row.parent_object_id), Math.min(pageSize, 250), { verifyAfter: false });
      const counts = new Map(ids.map(id => [id, 0]));
      for (const row of part) counts.set(row.parent_object_id, counts.get(row.parent_object_id) + 1);
      rows.push(...part);
      partitions.push({ ids, counts });
    } catch (error) {
      if (error?.code !== '57014' || ids.length === 1) throw error;
      const middle = Math.ceil(ids.length / 2);
      console.warn('Public ' + table + ' parent batch timed out (' + ids.length + ' parents); splitting into smaller scopes.');
      await scan(ids.slice(0, middle));
      await scan(ids.slice(middle));
    }
  }
  async function verify(ids, counts) {
    try {
      const { contentRange } = await request(table, {
        query: { ...scopedFilters(ids), select: 'id', limit: '1' }, count: true,
      });
      const expected = ids.reduce((total, id) => total + counts.get(id), 0);
      if (exactSnapshotCount(contentRange, 'public ' + table) !== expected) throw drift();
    } catch (error) {
      if (error?.code !== '57014' || ids.length === 1) throw error;
      const middle = Math.ceil(ids.length / 2);
      console.warn('Public ' + table + ' verification timed out (' + ids.length + ' parents); verifying smaller scopes.');
      await verify(ids.slice(0, middle), counts);
      await verify(ids.slice(middle), counts);
    }
  }
  for (let offset = 0; offset < parents.length; offset += batchSize) {
    await scan(parents.slice(offset, offset + batchSize));
  }
  // One final exact count per leaf is sufficient: the first page supplied the
  // initial count and fetchById still verifies immediately on incomplete data.
  // Avoid a redundant mid-scan count before this final integrity check.
  for (const { ids, counts } of partitions) await verify(ids, counts);
  return rows;
}

export async function fetchSnapshotRelations(request, exactSnapshotCount, pageSize = 500, parentIds) {
  const table = 'learning_object_relations';
  const baseFilters = { relation_type: 'eq.contains' };
  const select = 'id,parent_object_id,child_object_id,position,review_status:metadata->>review_status,review_scope:metadata->>review_scope';
  const valid = row => typeof row.parent_object_id === 'string' && typeof row.child_object_id === 'string' &&
    (row.position === null || Number.isInteger(row.position));
  let rows;
  if (parentIds !== undefined) {
    rows = await fetchRelationsForParents(request, exactSnapshotCount, table, baseFilters, select, valid, pageSize, parentIds);
  } else try {
    rows = await fetchById(request, exactSnapshotCount, table, baseFilters, select, valid, pageSize);
  } catch (error) {
    // Only the explicit PostgreSQL statement timeout may trigger this fallback.
    // Permission errors, malformed rows and incomplete responses must fail closed.
    if (error?.code !== '57014') throw error;
    console.warn('Public learning_object_relations scan timed out; retrying in four disjoint UUID ranges.');
    rows = [];
    const ranges = ['0', '4', '8', 'c'].map(prefix => prefix + '0000000-0000-0000-0000-000000000000');
    const partitions = [];
    for (let index = 0; index < ranges.length; index++) {
      const lower = ranges[index];
      const upper = ranges[index + 1];
      const filters = { ...baseFilters, and: '(id.gte.' + lower + (upper ? ',id.lt.' + upper : '') + ')' };
      const part = await fetchById(request, exactSnapshotCount, table, filters, select,
        row => valid(row) && row.id >= lower && (!upper || row.id < upper), Math.min(pageSize, 250));
      rows.push(...part);
      partitions.push({ filters, count: part.length });
    }
    // A partition already scanned can change while a later one is read.
    // Recheck each range; never emit a partial catalogue or broaden public RLS.
    for (const partition of partitions) {
      const { contentRange } = await request(table, {
        query: { ...partition.filters, select: 'id', limit: '1' }, count: true,
      });
      if (exactSnapshotCount(contentRange, 'public ' + table) !== partition.count) {
        throw new Error('Public ' + table + ' changed during snapshot generation; retry the build.');
      }
    }
  }
  // Preserve the previous database order including NULLS LAST; relation IDs are
  // only a pagination cursor, not an editorial ordering key.
  return rows.sort((a, b) => a.parent_object_id.localeCompare(b.parent_object_id) ||
    ((a.position ?? Infinity) - (b.position ?? Infinity)) || a.child_object_id.localeCompare(b.child_object_id));
}

/** Reconstruct the SEO lesson subset from the same public rows and predicates
 * as the sequence RPC. Reject count or cover drift instead of emitting partial pages.
 */
export function assembleSnapshotSequenceItems(sequences, resources, relations, videos) {
  const publicVideos = new Map(resources.filter(row => row.object_type === 'video' && row.status === 'active').map(row => [row.id, row]));
  const youtubeByObject = new Map();
  for (const video of videos) {
    const list = youtubeByObject.get(video.learning_object_id) ?? [];
    list.push(video.youtube_video_id);
    youtubeByObject.set(video.learning_object_id, list);
  }
  const bySequence = new Map(sequences.map(sequence => [sequence.playlist_id, []]));
  for (const relation of relations) {
    const items = bySequence.get(relation.parent_object_id);
    const video = publicVideos.get(relation.child_object_id);
    if (!items || !video || relation.review_status !== 'approved' || relation.review_scope !== 'title_and_channel_only') continue;
    for (const youtube_id of youtubeByObject.get(video.id) ?? []) {
      items.push({ position: relation.position, video_id: video.id, title: video.title, youtube_id });
    }
  }
  return sequences.map(sequence => {
    const items = bySequence.get(sequence.playlist_id);
    items.sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER)
      || (a.youtube_id < b.youtube_id ? -1 : a.youtube_id > b.youtube_id ? 1 : 0));
    if (items.length !== sequence.item_count || (items[0]?.youtube_id ?? null) !== (sequence.cover_youtube_id ?? null)) {
      throw new Error(`Public sequence items changed during snapshot generation: ${sequence.playlist_slug}; retry the build.`);
    }
    // Preserve the original SEO generator's stable null-position fallback.
    return items.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  });
}
