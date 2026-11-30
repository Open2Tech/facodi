import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { CourseCurriculumRow } from './CourseCurriculumRow';
import { CourseSectionNavigation } from './CourseSectionNavigation';

const unit = { slug: 'unit-a', title: 'Disciplina A', code: '123' };
beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('shared course page template', () => {
  it('preserves the canonical curricular link, credits and confirmed resource indicators', () => {
    renderWithProviders(<ol><CourseCurriculumRow courseSlug="course-a" unit={unit}
      coverage={{ video_count: 3, reading_count: 0, playlist_count: 2, guide_count: 1 }}
      coverageReady explored={false} credits="6 ECTS" /></ol>);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/courses/course-a/units/unit-a');
    expect(screen.getByText('6 ECTS')).toBeVisible();
    expect(screen.getByText(i18n.t('course.playlistChip', { count: 2 }))).toBeVisible();
    expect(screen.getByText(i18n.t('course.guideChip', { count: 1 }))).toBeVisible();
  });

  it('does not advertise coverage before the source has settled', () => {
    renderWithProviders(<ol><CourseCurriculumRow courseSlug="course-a" unit={unit}
      coverage={{ video_count: 3, reading_count: 0 }} coverageReady={false} explored={false} /></ol>);
    expect(screen.queryByText(i18n.t('unit.videoChip', { count: 3 }))).not.toBeInTheDocument();
    expect(screen.getByRole('link')).toBeVisible();
  });

  it('links only to available sections while keeping existing search context', () => {
    renderWithProviders(<CourseSectionNavigation studyPlanLabel="Plano de estudos" hasMaterials hasNotes
      hasVideos={false} hasCollections={false} />, { route: '/courses/course-a?materialsUnit=unit-a' });
    expect(screen.getByRole('link', { name: 'Plano de estudos' })).toHaveAttribute('href', '/courses/course-a?materialsUnit=unit-a#units');
    expect(screen.getByRole('link', { name: i18n.t('courseMaterials.title') })).toHaveAttribute('href', '/courses/course-a?materialsUnit=unit-a#course-materials');
    expect(screen.getByRole('link', { name: i18n.t('unitNavigation.notes') })).toBeVisible();
    expect(screen.queryByRole('link', { name: i18n.t('course.videosTitle') })).not.toBeInTheDocument();
  });
});
