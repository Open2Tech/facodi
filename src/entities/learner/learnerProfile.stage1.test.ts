import { beforeEach, describe, expect, it, vi } from 'vitest';
import { blankLearnerProfile } from './learnerProfile';
import { saveLearnerProfile } from './learnerProfile.api';

const db = vi.hoisted(() => ({
  from: vi.fn(), update: vi.fn(), insert: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn(), maybeSingle: vi.fn(),
}));
vi.mock('./learnerProfile', async importOriginal => ({
  ...await importOriginal<typeof import('./learnerProfile')>(),
  LEARNER_PROFILE_COLLECTION_ENABLED: true,
  LEARNER_IMPACT_COLLECTION_ENABLED: false,
  assertLearnerProfileCollectionEnabled: () => undefined,
}));
vi.mock('@/shared/api/supabase/supabaseClient', () => ({ supabase: { from: db.from } }));

const core = { learning_context: 'professional', primary_goal: 'digital_skills', institution_type: 'company' } as const;
const answers = { ...blankLearnerProfile, ...core, impact_opt_in: true, adult_attested: true, age_band: '25_44' as const };

beforeEach(() => {
  vi.resetAllMocks();
  for (const mock of [db.from, db.update, db.insert, db.eq, db.select]) mock.mockReturnValue(db);
});

describe('simulated educational-only release', () => {
  it('updates only the three educational fields even with stale impact answers', async () => {
    const row = { ...core, user_id: 'fixture', impact_opt_in: true, age_band: '25_44' };
    db.maybeSingle.mockResolvedValue({ data: row, error: null });
    await expect(saveLearnerProfile('fixture', answers)).resolves.toEqual(row);
    expect(db.update).toHaveBeenCalledWith(core);
    expect(db.eq).toHaveBeenCalledWith('user_id', 'fixture');
    expect(db.insert).not.toHaveBeenCalled();
  });
  it('inserts only educational fields when no own profile exists', async () => {
    db.maybeSingle.mockResolvedValue({ data: null, error: null });
    const row = { ...core, user_id: 'fixture', impact_opt_in: false };
    db.single.mockResolvedValue({ data: row, error: null });
    await expect(saveLearnerProfile('fixture', answers)).resolves.toEqual(row);
    expect(db.insert).toHaveBeenCalledWith({ ...core, user_id: 'fixture' });
  });
  it('does not fall back to insert when the server pause rejects the update', async () => {
    db.maybeSingle.mockResolvedValue({ data: null, error: { message: 'FACODI learner profile collection is paused' } });
    await expect(saveLearnerProfile('fixture', answers)).rejects.toThrow('FACODI learner profile collection is paused');
    expect(db.insert).not.toHaveBeenCalled();
  });
});
