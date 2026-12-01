import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { ModuleCurricularProgress } from './ModuleCurricularProgress';

const mocks = vi.hoisted(() => ({ user: null as { id: string; is_anonymous?: boolean } | null, read: vi.fn(), write: vi.fn() }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock('@/entities/course/curricularProgress.api', () => ({ listCurricularProgress: mocks.read, setCurricularProgress: mocks.write }));

const module = { id: '925da83b-efc8-4ae3-907c-f6a58ccf81c0', slug: 'guide', title: 'Guia' };
const metadata = { presentation: { curricular_progress: true } };
const a = { slug: 'unit-a', title: 'UC A', courses: { slug: 'course-a' }, metadata };
const b = { slug: 'unit-b', title: 'UC B', courses: { slug: 'course-b' }, metadata };
const row = { module_id: module.id, module_slug: module.slug, unit_slug: a.slug, school_year: null, status: null, completed_at: null };

beforeEach(async () => {
  mocks.user = null;
  mocks.read.mockReset();
  mocks.write.mockReset();
  await i18n.changeLanguage('pt');
});

describe('module curricular progress', () => {
  it('does not request private progress for guests, anonymous sessions or unconfigured units', () => {
    const guest = renderWithProviders(<ModuleCurricularProgress module={module} units={[a]} />);
    expect(mocks.read).not.toHaveBeenCalled();
    guest.unmount();
    mocks.user = { id: 'anonymous', is_anonymous: true };
    const anonymous = renderWithProviders(<ModuleCurricularProgress module={module} units={[a]} />);
    expect(mocks.read).not.toHaveBeenCalled();
    anonymous.unmount();
    mocks.user = { id: 'student' };
    renderWithProviders(<ModuleCurricularProgress module={module} units={[{ ...a, metadata: {} }]} />);
    expect(mocks.read).not.toHaveBeenCalled();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('requires an explicit choice when linked to multiple opted-in units', async () => {
    mocks.user = { id: 'student' };
    mocks.read.mockResolvedValue([row]);
    renderWithProviders(<ModuleCurricularProgress module={module} units={[a,b]} />, { route: '/modules/guide' });
    expect(mocks.read).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'UC A' })).toHaveAttribute('href', '/modules/guide?course=course-a&unit=unit-a');
    await userEvent.setup().click(screen.getByRole('link', { name: 'UC A' }));
    expect(await screen.findByRole('button', { name: /Guia · Assinalar como concluído/ })).toBeVisible();
    expect(mocks.read).toHaveBeenCalledWith('course-a');
  });
  it('uses the same server-confirmed completion action and refreshes the query', async () => {
    mocks.user = { id: 'student' };
    mocks.read.mockResolvedValue([row]);
    mocks.write.mockImplementation(async () => { mocks.read.mockResolvedValue([{ ...row, status: 'completed' }]); });
    renderWithProviders(<ModuleCurricularProgress module={module} units={[a]} />);
    await userEvent.setup().click(await screen.findByRole('button', { name: /Guia · Assinalar como concluído/ }));
    await waitFor(() => expect(mocks.write).toHaveBeenCalledWith('course-a', module.id, true));
    expect(await screen.findByRole('button', { name: /Guia · Voltar a estudar/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: 'UC A' })).toHaveAttribute('href','/courses/course-a/units/unit-a');
  });
  it('never queries a course supplied only by the URL', () => {
    mocks.user = { id: 'student' };
    renderWithProviders(<ModuleCurricularProgress module={module} units={[a]} />, { route: '/modules/guide?course=unknown&unit=unit-a' });
    expect(mocks.read).not.toHaveBeenCalled();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
