import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { IfesProgressOverview } from './IfesProgressOverview';

const mocks = vi.hoisted(() => ({ read: vi.fn(), user: { value: null as { id: string; is_anonymous?: boolean } | null } }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: mocks.user.value }) }));
vi.mock('@/features/courses/queries/useCourses', () => ({
  usePublicCourses: () => ({ data: [
    { id: 'a', code: 'COURSE-A', slug: 'course-a', title: 'Course A', institution: 'Campus A', metadata: { presentation: { sections: ['year_journey'] } } },
    { id: 'b', code: 'COURSE-B', slug: 'course-b', title: 'Course B', metadata: { presentation: { sections: ['year_journey'] } } },
    { id: 'c', code: 'COURSE-C', slug: 'course-c', title: 'Course C', metadata: {} },
  ] }),
}));
vi.mock('@/entities/course/publicLearning.api', () => ({ publicLearningRows: mocks.read }));

beforeEach(async () => {
  mocks.read.mockReset();
  mocks.user.value = null;
  await i18n.changeLanguage('pt');
});

describe('catalogue guide progress', () => {
  it('does not request private progress for guests or anonymous sessions', () => {
    const { unmount } = renderWithProviders(<IfesProgressOverview />);
    expect(mocks.read).not.toHaveBeenCalled();
    unmount();
    mocks.user.value = { id: 'anonymous', is_anonymous: true };
    renderWithProviders(<IfesProgressOverview />);
    expect(mocks.read).not.toHaveBeenCalled();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('shows only configured courses with existing tracked guides and uses their own links', async () => {
    mocks.user.value = { id: 'student' };
    mocks.read.mockImplementation((_name: string, args: { p_course_code: string }) => Promise.resolve([
      { module_slug: 'guide', unit_slug: 'unit', school_year: 1, status: args.p_course_code === 'COURSE-A' ? 'completed' : null, completed_at: null },
    ]));
    renderWithProviders(<IfesProgressOverview />);
    expect(await screen.findByRole('region', { name: 'Course A' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Continuar a estudar' })).toHaveAttribute('href', '/courses/course-a');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    await waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(2));
    expect(mocks.read).toHaveBeenCalledWith('get_my_course_study_modules_v1', { p_course_code: 'COURSE-A' }, expect.anything(), expect.any(AbortSignal));
    expect(mocks.read).toHaveBeenCalledWith('get_my_course_study_modules_v1', { p_course_code: 'COURSE-B' }, expect.anything(), expect.any(AbortSignal));
    expect(screen.queryByRole('region', { name: 'Course B' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Course C' })).not.toBeInTheDocument();
  });
});
