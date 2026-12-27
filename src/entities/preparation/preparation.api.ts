import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import type { PreparationGoal, PreparationGoalInput } from './preparation';

const FIELDS = 'id,user_id,goal_type,target_slug,target_label,target_date,weekly_minutes,knowledge_level,priority_areas,status,updated_at';

function mapGoal(row: {
  id: string;
  user_id: string;
  goal_type: string;
  target_slug: string | null;
  target_label: string;
  target_date: string | null;
  weekly_minutes: number;
  knowledge_level: string;
  priority_areas: string[];
  status: string;
  updated_at: string;
}): PreparationGoal {
  return {
    id: row.id,
    userId: row.user_id,
    goalType: row.goal_type as PreparationGoal['goalType'],
    targetSlug: row.target_slug,
    targetLabel: row.target_label,
    targetDate: row.target_date,
    weeklyMinutes: row.weekly_minutes,
    knowledgeLevel: row.knowledge_level as PreparationGoal['knowledgeLevel'],
    priorityAreas: row.priority_areas,
    status: row.status as PreparationGoal['status'],
    updatedAt: row.updated_at,
  };
}

export async function getMyPreparationGoal(userId: string, signal?: AbortSignal): Promise<PreparationGoal | null> {
  const { data, error } = await supabase.from('preparation_goals')
    .select(FIELDS)
    .eq('user_id', userId)
    .eq('status', 'active')
    .abortSignal(signal)
    .maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ? mapGoal(data) : null;
}

export async function saveMyPreparationGoal(userId: string, input: PreparationGoalInput): Promise<PreparationGoal> {
  const patch = {
    goal_type: input.goalType,
    target_slug: input.targetSlug,
    target_label: input.targetLabel,
    target_date: input.targetDate,
    weekly_minutes: input.weeklyMinutes,
    knowledge_level: input.knowledgeLevel,
    priority_areas: input.priorityAreas,
    status: 'active',
  };
  const current = await supabase.from('preparation_goals')
    .select('id')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (current.error) throw new Error(getSupabaseErrorMessage(current.error));
  if (current.data) {
    const updated = await supabase.from('preparation_goals')
      .update(patch)
      .eq('id', current.data.id)
      .eq('user_id', userId)
      .select(FIELDS)
      .single();
    if (updated.error) throw new Error(getSupabaseErrorMessage(updated.error));
    return mapGoal(updated.data);
  }
  const inserted = await supabase.from('preparation_goals')
    .insert({ ...patch, user_id: userId })
    .select(FIELDS)
    .single();
  if (inserted.error) throw new Error(getSupabaseErrorMessage(inserted.error));
  return mapGoal(inserted.data);
}
