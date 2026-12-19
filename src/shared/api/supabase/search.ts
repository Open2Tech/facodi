export function searchPattern(search: string) {
  return `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
}

/** PostgREST `or()` value: quoted so commas, dots or parentheses in user search stay literal. */
export function orIlike(columns: string[], search: string) {
  const value = searchPattern(search).replace(/["\\]/g, '\\$&');
  return columns.map(column => `${column}.ilike."${value}"`).join(',');
}
