/** Read a complete visible relation snapshot with stable UUID keyset paging.
 * Only the first and final reads request an exact count; each page retains caller RLS.
 * Count checks cannot detect every concurrent same-count replacement (as with offset paging). */
export async function readRelationPages(request, exactCount, pageSize = 500) {
  const rows = [];
  let cursor;
  let total;
  const query = {
    select: 'id,parent_object_id,child_object_id,position,review_status:metadata->>review_status',
    relation_type: 'eq.contains',
    order: 'id.asc',
  };
  for (;;) {
    const first = total === undefined;
    const { data, contentRange } = await request('learning_object_relations', {
      query: { ...query, limit: String(pageSize), ...(cursor ? { id: 'gt.' + cursor } : {}) },
      count: first,
      retryStatementTimeout: true,
    });
    if (!Array.isArray(data)) throw new Error('Invalid public relation page.');
    if (first) total = exactCount(contentRange, 'public learning_object_relations');
    for (const row of data) {
      if (typeof row.id !== 'string' || !/^[0-9a-f-]{36}$/.test(row.id) || (cursor && row.id <= cursor)) {
        throw new Error('Non-increasing public relation cursor; retry the build.');
      }
      cursor = row.id;
      rows.push(row);
    }
    if (rows.length > total || (!data.length && rows.length < total)) {
      throw new Error('Incomplete or changed public relation snapshot; retry the build.');
    }
    if (rows.length === total) break;
  }
  const last = await request('learning_object_relations', {
    query: { ...query, select: 'id', limit: '1' },
    count: true,
    retryStatementTimeout: true,
  });
  if (exactCount(last.contentRange, 'public learning_object_relations') !== total) {
    throw new Error('Public relations changed during snapshot generation; retry the build.');
  }
  return rows;
}
