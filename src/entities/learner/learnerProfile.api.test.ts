import { beforeEach, describe, expect, it, vi } from 'vitest';
import { blankLearnerProfile } from './learnerProfile';
import { deleteLearnerProfile, saveLearnerProfile, withdrawLearnerImpact } from './learnerProfile.api';

const db = vi.hoisted(() => ({
  from: vi.fn(), update: vi.fn(), insert: vi.fn(), delete: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn(),
}));
vi.mock('@/shared/api/supabase/supabaseClient', () => ({ supabase: { from: db.from } }));

beforeEach(() => {
  vi.resetAllMocks();
  db.from.mockReturnValue(db);
  db.update.mockReturnValue(db);
  db.insert.mockReturnValue(db);
  db.delete.mockReturnValue(db);
  db.eq.mockReturnValue(db);
  db.select.mockReturnValue(db);
});

describe('learner profile API while collection is paused', () => {
  it('rejects new collection before sending any database request', async () => {
    await expect(saveLearnerProfile('fixture-user', { ...blankLearnerProfile, learning_context: 'professional' })).rejects.toThrow('Learner profile collection is not enabled');
    expect(db.from).not.toHaveBeenCalled();
  });

  it('withdraws only the impact choice, scoped to the current account, without inserting', async () => {
    const row = { user_id: 'fixture-user', impact_opt_in: false, age_band: null };
    db.single.mockResolvedValue({ data: row, error: null });
    await expect(withdrawLearnerImpact('fixture-user')).resolves.toEqual(row);
    expect(db.from).toHaveBeenCalledWith('learner_profiles');
    expect(db.update).toHaveBeenCalledWith({ impact_opt_in: false });
    expect(db.eq).toHaveBeenCalledWith('user_id', 'fixture-user');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('does not report successful withdrawal if the database rejects it', async () => {
    db.single.mockResolvedValue({ data: null, error: { message: 'permission denied' } });
    await expect(withdrawLearnerImpact('fixture-user')).rejects.toThrow('permission denied');
  });

  it('deletes only the optional learner profile, scoped to the account', async () => {
    db.eq.mockResolvedValue({ error: null });
    await expect(deleteLearnerProfile('fixture-user')).resolves.toBeUndefined();
    expect(db.from).toHaveBeenCalledWith('learner_profiles');
    expect(db.delete).toHaveBeenCalledOnce();
    expect(db.eq).toHaveBeenCalledWith('user_id', 'fixture-user');
  });

  it('surfaces deletion failures', async () => {
    db.eq.mockResolvedValue({ error: { message: 'delete denied' } });
    await expect(deleteLearnerProfile('fixture-user')).rejects.toThrow('delete denied');
  });
});
