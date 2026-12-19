import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Outlet, useSearchParams } from 'react-router-dom';
import { AppRoutes } from '@/App';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import i18n from '@/i18n/config';

const auth = vi.hoisted(() => ({ user: { id: 'editor', user_metadata: {} } as { id: string; user_metadata: Record<string, unknown> } | null, role: 'editor' as 'editor' | 'user', loading: false }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/components/layout/FacodiLayout', () => ({ default: () => <Outlet /> }));
vi.mock('@/pages/Home', () => ({ default: () => <h1>Public home</h1> }));
vi.mock('@/pages/Notebook', () => ({ default: () => <h1>Notebook</h1> }));
vi.mock('@/pages/Login', () => ({ default: function LoginProbe() {
  const [params] = useSearchParams();
  return <p>{params.get('next')}</p>;
} }));
vi.mock('@/pages/Editor', () => ({ default: () => <h1>Editorial workspace</h1> }));

beforeEach(async () => {
  auth.role = 'editor';
  auth.user = { id: 'editor', user_metadata: {} };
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
    server.use(http.post(`${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/kf_refresh_curricular_depth_snapshot_v1`, () =>
      HttpResponse.json('2026-12-04T00:00:00Z')));
    server.use(http.post(`${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/kf_educational_coverage_summary_v1`, () =>
      HttpResponse.json({ contract: 'kf_educational_coverage.v1', generated_at: '2026-12-04T00:00:00Z', courses: [], units: [], inventory: [] })));
    renderWithProviders(<AppRoutes />, { route: '/dashboard?view=coverage' });
    expect(await screen.findByRole('heading', { name: i18n.t('coverage.scope') }, { timeout: 10_000 })).toBeVisible();
    expect(screen.queryByRole('link', { name: /control tower/i })).not.toBeInTheDocument();
  }, 15_000);

  it.each([
    ['refetches once when the background refresh measured newer depth', '2026-12-04T00:10:00Z', 2],
    ['keeps the summary when the snapshot was already fresh', '2026-12-04T00:00:00+00:00', 1],
  ])('%s', async (_name, refreshedAt, summaryCalls) => {
    let calls = 0;
    server.use(http.post(`${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/kf_refresh_curricular_depth_snapshot_v1`, () =>
      HttpResponse.json(refreshedAt)));
    server.use(http.post(`${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/kf_educational_coverage_summary_v1`, () => {
      calls += 1;
      return HttpResponse.json({ contract: 'kf_educational_coverage.v1', generated_at: '2026-12-04T00:20:00Z',
        depth_measured_at: calls === 1 ? '2026-12-04T00:00:00Z' : refreshedAt, courses: [], units: [], inventory: [] });
    }));
    renderWithProviders(<AppRoutes />, { route: '/dashboard?view=coverage' });
    expect(await screen.findByRole('heading', { name: i18n.t('coverage.scope') }, { timeout: 10_000 })).toBeVisible();
    await waitFor(() => expect(calls).toBe(summaryCalls));
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(calls).toBe(summaryCalls);
  }, 15_000);
});

describe('personal navigation', () => {
  it('redirects an authenticated root visit to the personal overview', async () => {
    auth.user = { id: 'editor', user_metadata: {} };
    renderWithProviders(<AppRoutes />, { route: '/' });
    expect(await screen.findByRole('heading', { name: 'A minha FACODI', level: 1 })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Visão geral' })).toHaveAttribute('aria-current', 'page');
  });

  it('keeps the home and local notebook available to visitors', async () => {
    auth.user = null;
    const home = renderWithProviders(<AppRoutes />, { route: '/' });
    expect(await screen.findByRole('heading', { name: 'Public home' })).toBeVisible();
    home.unmount();
    renderWithProviders(<AppRoutes />, { route: '/notes' });
    expect(await screen.findByRole('heading', { name: 'Notebook' })).toBeVisible();
  });

  it('preserves filters and anchors while canonicalizing a legacy link before login', async () => {
    auth.user = null;
    renderWithProviders(<AppRoutes />, { route: '/barbarizador?course=lesti&unit=19411008#plan' });
    expect(await screen.findByText('/my/barbarizadores?course=lesti&unit=19411008#plan')).toBeVisible();
  });
});
