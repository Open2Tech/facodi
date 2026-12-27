import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Courses from './Courses';

const publicCourses = vi.fn();
const communityCourses = vi.fn();
const schoolRecommendations = vi.fn();

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/shared/hooks/useCatalogParams', () => ({
  useCatalogParams: () => ({ page: 1, search: '', language: '', institution: '', degree: '', filter: vi.fn(), reset: vi.fn() }),
}));
vi.mock('@/shared/hooks/useCatalogContinuity', () => ({
  useCatalogContinuity: () => vi.fn(),
}));
vi.mock('@/features/courses/queries/useCourses', () => ({
  usePublicCourses: () => publicCourses(),
  useCommunityCourses: (enabled: boolean) => communityCourses(enabled),
}));
vi.mock('@/features/sequences/useSequences', () => ({
  useSchoolStarterRecommendations: (enabled: boolean) => schoolRecommendations(enabled),
}));
vi.mock('@/components/layout/StaticPageSeo', () => ({
  StaticPageSeo: () => null,
}));
vi.mock('@/components/course/CommunityPathways', () => ({
  CommunityPathways: () => null,
}));
vi.mock('@/components/course/SchoolPathways', () => ({
  SchoolPathways: () => null,
}));
vi.mock('@/components/learning/LearningPathGuide', () => ({
  LearningContext: () => null,
}));
vi.mock('@/components/catalog/CatalogToolbar', () => ({
  CatalogHeader: () => null,
  CatalogToolbar: () => null,
}));
vi.mock('@/components/catalog/ActiveFilters', () => ({
  ActiveFilters: () => null,
}));
vi.mock('@/components/catalog/FacetFilters', () => ({
  FacetGroup: () => null,
}));
vi.mock('@/components/catalog/useCatalogFilterChips', () => ({
  useCatalogFilterChips: () => [],
}));
vi.mock('@/components/course/CourseList', () => ({
  CourseList: () => null,
}));
vi.mock('@/components/course/Pagination', () => ({
  Pagination: () => null,
}));
vi.mock('@/components/layout/PageState', () => ({
  PageState: () => null,
}));

describe('courses primary query ordering', () => {
  beforeEach(() => {
    publicCourses.mockReset();
    communityCourses.mockReset();
    schoolRecommendations.mockReset();
  });

  it('does not start secondary course queries while the primary catalogue is pending', () => {
    publicCourses.mockReturnValue({ data: undefined, isPending: true, isSuccess: false, isError: false });
    communityCourses.mockReturnValue({ data: [] });
    schoolRecommendations.mockReturnValue({ data: [], isSuccess: false, isError: false });

    const { rerender } = render(<MemoryRouter><Courses /></MemoryRouter>);
    expect(communityCourses).toHaveBeenCalledWith(false);
    expect(schoolRecommendations).toHaveBeenCalledWith(false);

    publicCourses.mockReturnValue({ data: [], isPending: false, isSuccess: true, isError: false });
    rerender(<MemoryRouter><Courses /></MemoryRouter>);
    expect(communityCourses).toHaveBeenCalledWith(true);
    expect(schoolRecommendations).toHaveBeenCalledWith(true);
  });
});
