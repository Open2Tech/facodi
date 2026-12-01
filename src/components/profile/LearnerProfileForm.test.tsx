import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LearnerProfileForm } from './LearnerProfileForm';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), query: vi.fn(), save: vi.fn(), remove: vi.fn(), withdraw: vi.fn(),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: mocks.auth }));
vi.mock('@/features/profile/useLearnerProfile', () => ({
  useLearnerProfile: mocks.query,
  useLearnerProfileMutations: () => ({
    save: { mutateAsync: mocks.save, isPending: false },
    remove: { mutateAsync: mocks.remove, isPending: false },
    withdraw: { mutateAsync: mocks.withdraw, isPending: false },
  }),
}));
vi.mock('@/shared/api/supabase/supabaseClient', () => ({ supabase: { from: vi.fn() } }));

const row = {
  user_id: 'fixture-user', learning_context: 'professional', primary_goal: 'digital_skills', institution_type: 'company',
  impact_opt_in: true, impact_notice_version: 'facodi-impact-v1', adult_attested: true,
  age_band: '25_44', region_group: 'faro', education_level: 'secondary', employment_status: 'employed',
  digital_confidence: 3, updated_at: '2026-01-01T00:00:00Z',
};

function setup(data: typeof row | null = null) {
  mocks.query.mockReturnValue({ data, isSuccess: true, isPending: false, isError: false });
  return render(<MemoryRouter><LearnerProfileForm /></MemoryRouter>);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockReturnValue({ user: { id: 'fixture-user', is_anonymous: false } });
});

describe('paused learner profile UI', () => {
  it('does not show a new profile form or save action', () => {
    setup();
    expect(screen.getByText(/learnerProfile\.collectionPaused/)).toBeVisible();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'common.save' })).not.toBeInTheDocument();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it('does not query private profiles for an anonymous session', () => {
    mocks.auth.mockReturnValue({ user: { id: 'fixture-user', is_anonymous: true } });
    setup();
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('keeps existing fields read-only and allows withdrawing impact consent', async () => {
    const cleared = { ...row, impact_opt_in: false, impact_notice_version: null, adult_attested: false, age_band: null, region_group: null, education_level: null, employment_status: null, digital_confidence: null };
    mocks.withdraw.mockResolvedValue(cleared);
    setup(row);
    expect(screen.getAllByRole('combobox').every(element => element.closest('fieldset')?.disabled)).toBe(true);
    expect(screen.queryByRole('button', { name: 'common.save' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'learnerProfile.withdrawAction' }));
    expect(await screen.findByText('learnerProfile.withdrawn')).toBeVisible();
    expect(mocks.withdraw).toHaveBeenCalledOnce();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it('requires explicit deletion confirmation and allows cancellation', async () => {
    mocks.remove.mockResolvedValue(undefined);
    setup(row);
    fireEvent.click(screen.getByRole('button', { name: 'learnerProfile.delete' }));
    const group = screen.getByRole('group', { name: 'learnerProfile.deleteConfirm' });
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.click(within(group).getByRole('button', { name: 'common.cancel' }));
    expect(screen.queryByRole('group', { name: 'learnerProfile.deleteConfirm' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'learnerProfile.delete' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'learnerProfile.deleteConfirm' })).getByRole('button', { name: 'learnerProfile.delete' }));
    expect(await screen.findByText('learnerProfile.deleted')).toBeVisible();
    expect(mocks.remove).toHaveBeenCalledOnce();
  });
});
