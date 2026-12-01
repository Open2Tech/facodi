import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

/**
 * "Desafio do mês": one published sequence in the spotlight each month, with a collective goal.
 * Editorial choice: add a line per month. Months without an entry show nothing.
 */
export const MONTHLY_CHALLENGES: readonly { month: string; slug: string; goal: number }[] = [
  { month: '2026-12', slug: 'facodi-gestao-sequencia-estatistica-i', goal: 300 },
  { month: '2027-01', slug: 'facodi-math-otimizacao-economia', goal: 300 },
];

export interface MonthlyChallenge { month: string; slug: string; goal: number; from: Date; to: Date }

const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

/** The challenge running on this date (local calendar month), or null. */
export function challengeFor(date: Date): MonthlyChallenge | null {
  const entry = MONTHLY_CHALLENGES.find(item => item.month === monthKey(date));
  if (!entry) return null;
  return { ...entry, from: new Date(Date.UTC(date.getFullYear(), date.getMonth(), 1)), to: new Date(Date.UTC(date.getFullYear(), date.getMonth() + 1, 1)) };
}

/** Share of the goal reached, 0–100. */
export function goalPercent(total: number | null, goal: number) {
  if (!total || goal <= 0) return 0;
  return Math.min(100, Math.round((total / goal) * 100));
}

/** Privacy-safe community total for the editorial calendar month; null until at least 10 distinct learners participated. */
export async function getCommunityCompletions(challenge: MonthlyChallenge, signal?: AbortSignal): Promise<number | null> {
  const { data, error } = await supabase.rpc('get_public_sequence_community_completions_v1', {
    p_slug: challenge.slug, p_from: challenge.from.toISOString(), p_to: challenge.to.toISOString(),
  }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return typeof data === 'number' ? data : null;
}
