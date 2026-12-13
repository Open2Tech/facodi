import { supabase } from '@/shared/api/supabase/supabaseClient';
import { readAllPages } from '@/shared/api/supabase/pagination';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { barbarizadorInput, type BarbarizadorInput } from './barbarizador';

const fields = 'id,unit_id,goal,start_date,target_date,sequence_ids,completed_steps,archived_at,updated_at,unit:curricular_units(id,slug,title,published,status,course:courses(slug,title,published,status))' as const;

async function readBarbarizadores(userId: string, signal?: AbortSignal) {
  return readAllPages((from, to) => supabase.from('barbarizadores').select(fields)
    .eq('owner_id', userId).order('updated_at', { ascending: false }).order('id').range(from, to).abortSignal(signal));
}

function normalizePlan({ unit, ...plan }: Awaited<ReturnType<typeof readBarbarizadores>>[number]) {
  return {
    ...plan,
    unit: unit?.published && unit.status === 'active' && unit.slug && unit.course?.published && unit.course.status === 'active'
      ? { title: unit.title, slug: unit.slug, courseSlug: unit.course.slug, courseTitle: unit.course.title } : null,
  };
}

export async function listBarbarizadores(userId: string, signal?: AbortSignal) {
  return (await readBarbarizadores(userId, signal)).map(normalizePlan);
}
export type Barbarizador = ReturnType<typeof normalizePlan>;

export async function createBarbarizador(input: BarbarizadorInput) {
  const { data, error } = await supabase.from('barbarizadores').insert(barbarizadorInput.parse(input)).select(fields).single();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return normalizePlan(data);
}

/** An updated_at precondition prevents overwriting progress modified in another session. */
export async function updateBarbarizador(userId: string, plan: Barbarizador, changes: { completed_steps?: string[]; archived_at?: string | null }) {
  const { data, error } = await supabase.from('barbarizadores').update(changes)
    .eq('id', plan.id).eq('owner_id', userId).eq('updated_at', plan.updated_at).select(fields).single();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return normalizePlan(data);
}
