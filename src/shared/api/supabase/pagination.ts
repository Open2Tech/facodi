import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

const PAGE_SIZE = 500;

/** Use a stable, unique ordering in every page query. Never return partial data after an error. */
export async function readAllPages<T>(read: (from: number, to: number) => PromiseLike<{
  data: T[] | null;
  error: { message: string } | null;
}>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await read(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(getSupabaseErrorMessage(error));
    if (!data) throw new Error('Missing paginated response');
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}
