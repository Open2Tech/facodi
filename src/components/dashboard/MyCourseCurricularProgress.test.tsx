import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { MyCourse } from './MyCourse';

const mocks = vi.hoisted(() => ({
  user: null as { id: string; is_anonymous?: boolean; user_metadata: Record<string, unknown> } | null,
  units: [] as Array<{ id: string; slug: string; title: string; semester: number; ects: number; metadata: unknown; courses: { slug: string } }>,
  placeholder: false, read: vi.fn(),
}));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock('@/features/courses/queries/useCourses', () => ({
  usePublicCourses: () => ({ data: [] }),
  useUnits: () => ({ isSuccess: true, isPending: false, isPlaceholderData: mocks.placeholder, data: { items: mocks.units, total: mocks.units.length } }),
}));
vi.mock('@/entities/course/curricularProgress.api', () => ({ listCurricularProgress: mocks.read, setCurricularProgress: vi.fn() }));

const enabled = { presentation: { curricular_progress: true } };
const unit = { id: 'unit-a', slug: 'unit-a', title: 'UC A', semester: 1, ects: 6, metadata: enabled, courses: { slug: 'course-a' } };
const row = { module_id: '925da83b-efc8-4ae3-907c-f6a58ccf81c0', module_slug: 'guide', unit_slug: 'unit-a', school_year: null, status: 'completed', completed_at: null };

beforeEach(async () => {
  mocks.user = { id: 'student', user_metadata: { study_course: 'course-a' } };
  mocks.units = [unit];
  mocks.placeholder = false;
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
  });

  it('does not request private data for a different course or unconfigured unit', () => {
    mocks.units = [{ ...unit, courses: { slug: 'other' } }, { ...unit, id: 'unit-b', metadata: {} }];
    renderWithProviders(<MyCourse />);
    expect(mocks.read).not.toHaveBeenCalled();
  });
});
