import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Outlet } from 'react-router-dom';
import { AppRoutes } from '@/App';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import i18n from '@/i18n/config';

const auth = vi.hoisted(() => ({ user: { id: 'editor' }, role: 'editor' as 'editor' | 'user', loading: false }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/components/layout/FacodiLayout', () => ({ default: () => <Outlet /> }));
vi.mock('@/pages/Editor', () => ({ default: () => <h1>Editorial workspace</h1> }));

beforeEach(async () => {
  auth.role = 'editor';
  await i18n.changeLanguage('pt');
});

describe('retired editorial route', () => {
  it('redirects an editor to the current editorial workspace', async () => {
    renderWithProviders(<AppRoutes />, { route: '/editor/knowledge-factory' });
    expect(await screen.findByRole('heading', { name: 'Editorial workspace' })).toBeVisible();
  });

  it('does not bypass editor authorization', async () => {
    auth.role = 'user';
    renderWithProviders(<AppRoutes />, { route: '/editor/knowledge-factory' });
    expect(await screen.findByText('Não tens permissão para aceder a esta área.')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Editorial workspace' })).not.toBeInTheDocument();
  });

  it('keeps curricular coverage available without the retired factory link', async () => {
    server.use(http.post(`${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/kf_educational_coverage_summary_v1`, () =>
      HttpResponse.json({ contract: 'kf_educational_coverage.v1', generated_at: '2026-12-04T00:00:00Z', courses: [], units: [], inventory: [] })));
    renderWithProviders(<AppRoutes />, { route: '/dashboard?view=coverage' });
    expect(await screen.findByRole('heading', { name: i18n.t('coverage.scope') }, { timeout: 10_000 })).toBeVisible();
    expect(screen.queryByRole('link', { name: /control tower/i })).not.toBeInTheDocument();
  });
});
