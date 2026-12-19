import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { MyCourse } from './MyCourse';

const mocks = vi.hoisted(() => ({
  user: null as { id: string; is_anonymous?: boolean; user_metadata: Record<string, unknown> } | null,
  units: [] as Array<{ id: string; slug: string; title: string; semester: number; ects: number; metadata: unknown; courses: { slug: string } }>,
  placeholder: false, unitsError: false, retryUnits: vi.fn(), read: vi.fn(), resource: vi.fn(),
}));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock('@/features/courses/queries/useCourses', () => ({
  usePublicCourses: () => ({ data: [] }),
  useUnits: () => ({ isSuccess: !mocks.unitsError, isError: mocks.unitsError, refetch: mocks.retryUnits, isPending: false, isPlaceholderData: mocks.placeholder, data: { items: mocks.units, total: mocks.units.length } }),
}));
vi.mock('@/features/library/useLibrary', () => ({
  useResource: (slug: string, enabled: boolean) => mocks.resource(slug, enabled),
}));
vi.mock('@/entities/course/curricularProgress.api', () => ({ listCurricularProgress: mocks.read, setCurricularProgress: vi.fn() }));

const enabled = { presentation: { curricular_progress: true } };
const unit = { id: 'unit-a', slug: 'unit-a', title: 'UC A', semester: 1, ects: 6, metadata: enabled, courses: { slug: 'course-a' } };
const row = { module_id: '925da83b-efc8-4ae3-907c-f6a58ccf81c0', module_slug: 'guide', unit_slug: 'unit-a', school_year: null, status: 'completed', completed_at: null };

beforeEach(async () => {
  mocks.user = { id: 'student', user_metadata: { study_course: 'course-a' } };
  mocks.units = [unit];
  mocks.placeholder = false;
  mocks.unitsError = false;
  mocks.retryUnits.mockReset();
  mocks.resource.mockReset();
  mocks.resource.mockReturnValue({ isSuccess: false });
  mocks.read.mockReset();
  mocks.read.mockResolvedValue([row, row]);
  await i18n.changeLanguage('pt');
});

describe('dashboard curricular progress', () => {
  it('uses the confirmed count only for an opted-in unit', async () => {
    mocks.units = [unit, { ...unit, id: 'unit-b', slug: 'unit-b', title: 'UC B', metadata: {} }];
    renderWithProviders(<MyCourse />);
    const bar = await screen.findByRole('progressbar', { name: /UC A/ });
    expect(bar).toHaveAttribute('aria-valuenow', '1');
    expect(bar).toHaveAttribute('aria-valuemax', '1');
    expect(screen.queryByRole('progressbar', { name: /UC B/ })).not.toBeInTheDocument();
    expect(mocks.read).toHaveBeenCalledWith('course-a');
  });

  it('does not request private data for an anonymous session', () => {
    mocks.user = { ...mocks.user!, is_anonymous: true };
    renderWithProviders(<MyCourse />);
    expect(mocks.read).not.toHaveBeenCalled();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('does not request private data for a stale placeholder page', () => {
    mocks.placeholder = true;
    renderWithProviders(<MyCourse />);
    expect(mocks.read).not.toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: /UC A/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeVisible();
  });

  it('shows a retryable error instead of an empty or stale unit list', () => {
    mocks.unitsError = true;
    renderWithProviders(<MyCourse />);
    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.queryByRole('link', { name: /UC A/ })).not.toBeInTheDocument();
  });

  it('does not request private data for a different course or unconfigured unit', () => {
    mocks.units = [{ ...unit, courses: { slug: 'other' } }, { ...unit, id: 'unit-b', metadata: {} }];
    renderWithProviders(<MyCourse />);
    expect(mocks.read).not.toHaveBeenCalled();
  });
});

describe('curricular study suggestion', () => {
  it('links a confirmed unfinished module with its public title and curricular context', async () => {
    mocks.read.mockResolvedValue([{ ...row, status: 'in_progress' }]);
    mocks.resource.mockImplementation((slug, enabled) => enabled && slug === 'guide'
      ? { isSuccess: true, data: { id: row.module_id, object_type: 'module', status: 'active', published: true, title: 'Guia de estudo' } }
      : { isSuccess: false });
    renderWithProviders(<MyCourse />);
    expect(await screen.findByRole('link', { name: 'Guia de estudo' })).toHaveAttribute('href', '/modules/guide?course=course-a&unit=unit-a');
    expect(screen.getByText(/Já começaste este módulo/)).toBeVisible();
  });
  it('does not recommend a module whose public identity does not match', async () => {
    mocks.read.mockResolvedValue([{ ...row, status: null }]);
    mocks.resource.mockReturnValue({ isSuccess: true, data: { id: 'other', object_type: 'module', status: 'active', published: true, title: 'Wrong guide' } });
    renderWithProviders(<MyCourse />);
    await screen.findByRole('progressbar', { name: /UC A/ });
    expect(screen.queryByText('Sugestão de estudo')).not.toBeInTheDocument();
  });
});
