import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { UnitCurricularProgress } from './UnitCurricularProgress';

const mocks = vi.hoisted(() => ({ user: null as { id: string; is_anonymous?: boolean } | null, read: vi.fn(), write: vi.fn() }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock('@/entities/course/curricularProgress.api', () => ({ listCurricularProgress: mocks.read, setCurricularProgress: mocks.write }));
const module = { id: '925da83b-efc8-4ae3-907c-f6a58ccf81c0', slug: 'guide', title: 'Guia' };
const row = { module_id: module.id, module_slug: module.slug, unit_slug: 'unit', school_year: null, status: null, completed_at: null };
const panel = () => <UnitCurricularProgress courseSlug="course" unitSlug="unit" modules={[module]} />;

beforeEach(async () => {
  mocks.user = null;
  mocks.read.mockReset();
  mocks.write.mockReset();
  await i18n.changeLanguage('pt');
});

describe('private curricular module progress', () => {
  it('makes no private requests for guests or anonymous sessions', () => {
    const { unmount } = renderWithProviders(panel());
    expect(mocks.read).not.toHaveBeenCalled();
    unmount();
    mocks.user = { id: 'anonymous', is_anonymous: true };
    renderWithProviders(panel());
    expect(mocks.read).not.toHaveBeenCalled();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });
  it('only shows confirmed modules and refreshes the server result after completion', async () => {
    mocks.user = { id: 'student' };
    mocks.read.mockResolvedValue([row]);
    mocks.write.mockImplementation(async () => { mocks.read.mockResolvedValue([{ ...row, status: 'completed' }]); });
    renderWithProviders(panel());
    expect(await screen.findByRole('button', { name: /Guia · Assinalar como concluído/ })).toBeVisible();
    expect(mocks.read).toHaveBeenCalledWith('course');
    await userEvent.setup().click(screen.getByRole('button', { name: /Guia · Assinalar como concluído/ }));
    await waitFor(() => expect(mocks.write).toHaveBeenCalledWith('course', module.id, true));
    expect(await screen.findByRole('button', { name: /Guia · Voltar a estudar/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });
  it('does not present a completion button for unrelated API rows', async () => {
    mocks.user = { id: 'student' };
    mocks.read.mockResolvedValue([{ ...row, unit_slug: 'different' }]);
    renderWithProviders(panel());
    await waitFor(() => expect(mocks.read).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(mocks.write).not.toHaveBeenCalled();
  });
});
