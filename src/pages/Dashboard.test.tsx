import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMySequences } from '@/features/sequences/useSequences';
import i18n from '@/i18n/config';
import { getEnv } from '@/shared/config/env';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { server } from '@/shared/test/mswServer';
import Dashboard from './Dashboard';

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'learner', user_metadata: {} }, role: 'user', loading: false }),
}));
vi.mock('@/features/sequences/useSequences', async importOriginal => ({
  ...await importOriginal<typeof import('@/features/sequences/useSequences')>(),
  useMySequences: vi.fn(),
}));

const recent = vi.mocked(useMySequences);
function setRecentPending(pending: boolean) {
  recent.mockReturnValue({
    isPending: pending,
    data: pending ? undefined : { total: 0, items: [] },
  } as ReturnType<typeof useMySequences>);
}

describe('personal dashboard loading order', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    const api = getEnv().VITE_SUPABASE_URL;
    server.use(http.get(`${api}/rest/v1/*`, () => HttpResponse.json([])),
      http.post(`${api}/rest/v1/rpc/*`, () => HttpResponse.json([])));
    setRecentPending(true);
  });

  afterEach(() => vi.useRealTimers());

  it('keeps shortcuts usable and waits for recent study before mounting secondary views', () => {
    renderWithProviders(<Dashboard />, { route: '/my' });
    expect(screen.getByRole('heading', { name: 'My FACODI', level: 1 })).toBeVisible();
    expect(screen.getByRole('link', { name: /barbarizador/i })).toHaveAttribute('href', '/my/barbarizadores');
    expect(document.getElementById('dashboard-sequences')).toBeNull();
  });

  it('mounts secondary views immediately when recent study is cached', () => {
    setRecentPending(false);
    renderWithProviders(<Dashboard />, { route: '/my' });
    expect(document.getElementById('dashboard-sequences')).toBeVisible();
  });

  it('opens the secondary views after a bounded wait even if recent study is still pending', () => {
    vi.useFakeTimers();
    renderWithProviders(<Dashboard />, { route: '/my' });
    expect(document.getElementById('dashboard-sequences')).toBeNull();
    act(() => vi.advanceTimersByTime(800));
    expect(document.getElementById('dashboard-sequences')).toBeVisible();
  });

  it('renders the destination immediately when opening a section link', () => {
    renderWithProviders(<Dashboard />, { route: '/my#dashboard-sequences' });
    expect(document.getElementById('dashboard-sequences')).toBeVisible();
  });
});
