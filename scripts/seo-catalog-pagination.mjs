// SEO-only keyset scans; public UI pagination is unchanged.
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
async function fetchById(request, exactSnapshotCount, table, filters, projection, validateRow, pageSize) {
  const rows = [];
  let cursor;
  let expectedTotal;
  do {
    const { data: page, contentRange } = await request(table, {
      query: { ...filters, select: projection, order: 'id.asc', limit: String(pageSize),
        ...(cursor ? { id: `gt.${cursor}` } : {}) },
      count: expectedTotal === undefined,
    });
    if (!Array.isArray(page) || page.length > pageSize) {
      throw new Error(`Unexpected response while reading public ${table}.`);
    }
    if (expectedTotal === undefined) expectedTotal = exactSnapshotCount(contentRange, `public ${table}`);
    if (rows.length + page.length > expectedTotal || (!page.length && rows.length < expectedTotal)) {
      throw new Error(`Incomplete response while reading public ${table}.`);
    }
    for (const row of page) {
      if (!uuidPattern.test(row?.id ?? '') || !validateRow(row) || (cursor && row.id <= cursor)) {
        throw new Error(`Invalid or repeated cursor while reading public ${table}.`);
      }
      cursor = row.id;
      rows.push(row);
    }
  } while (rows.length < expectedTotal);

  const { contentRange } = await request(table, {
    query: { ...filters, select: 'id', limit: '1' },
    count: true,
  });
  if (exactSnapshotCount(contentRange, `public ${table}`) !== expectedTotal) {
    throw new Error(`Public ${table} changed during snapshot generation; retry the build.`);
  }
  return rows;
}

export async function fetchSnapshotResources(request, exactSnapshotCount, pageSize = 500) {
  const rows = await fetchById(request, exactSnapshotCount, 'learning_objects', filters, projection,
    row => typeof row.slug === 'string', pageSize);
  return rows.sort((a, b) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : a.id.localeCompare(b.id));
}

export async function fetchSnapshotRelations(request, exactSnapshotCount, pageSize = 500) {
  const rows = await fetchById(request, exactSnapshotCount, 'learning_object_relations',
    { relation_type: 'eq.contains' }, 'id,parent_object_id,child_object_id,position,review_status:metadata->>review_status',
    row => typeof row.parent_object_id === 'string' && typeof row.child_object_id === 'string' &&
      (row.position === null || Number.isInteger(row.position)), pageSize);
  // Preserve the previous database order including NULLS LAST; relation IDs are
  // only a pagination cursor, not an editorial ordering key.
  return rows.sort((a, b) => a.parent_object_id.localeCompare(b.parent_object_id) ||
    ((a.position ?? Infinity) - (b.position ?? Infinity)) || a.child_object_id.localeCompare(b.child_object_id));
}
