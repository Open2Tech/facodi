// Only the SEO resource scan uses this cursor; public UI pagination is unchanged.
const filters = {
  published: 'eq.true',
  status: 'in.(active,published)',
};
const projection = 'id,slug,title,description,object_type,language,tags,metadata,source_url';
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Walk the primary key, not a growing OFFSET. Recheck the unfiltered public
 * count at the end; a changed catalogue or an incomplete response fails closed.
 * Like the previous multi-request scan, this is not a transactional snapshot.
 */
export async function fetchSnapshotResources(request, exactSnapshotCount, pageSize = 500) {
  const rows = [];
  let cursor;
  let expectedTotal;
  do {
    const { data: page, contentRange } = await request('learning_objects', {
      query: { ...filters, select: projection, order: 'id.asc', limit: String(pageSize),
        ...(cursor ? { id: `gt.${cursor}` } : {}) },
      count: expectedTotal === undefined,
    });
    if (!Array.isArray(page) || page.length > pageSize) {
      throw new Error('Unexpected response while reading public learning_objects.');
    }
    if (expectedTotal === undefined) expectedTotal = exactSnapshotCount(contentRange, 'public learning_objects');
    if (rows.length + page.length > expectedTotal || (!page.length && rows.length < expectedTotal)) {
      throw new Error('Incomplete response while reading public learning_objects.');
    }
    for (const row of page) {
      if (!uuidPattern.test(row?.id ?? '') || typeof row.slug !== 'string' || (cursor && row.id <= cursor)) {
        throw new Error('Invalid or repeated cursor while reading public learning_objects.');
      }
      cursor = row.id;
      rows.push(row);
    }
  } while (rows.length < expectedTotal);

  const { contentRange } = await request('learning_objects', {
    query: { ...filters, select: 'id', limit: '1' },
    count: true,
  });
  if (exactSnapshotCount(contentRange, 'public learning_objects') !== expectedTotal) {
    throw new Error('Public learning_objects changed during snapshot generation; retry the build.');
  }
  // Keep the generated resource traversal ordered by slug, with a stable tie-breaker.
  return rows.sort((a, b) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : a.id.localeCompare(b.id));
}
