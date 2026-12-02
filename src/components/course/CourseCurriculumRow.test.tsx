import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { CourseCurriculumRow } from '@/components/course/CourseCurriculumRow';

beforeEach(async () => { await i18n.changeLanguage('pt'); });

const props = { courseSlug: 'idiomas-frances', unit: { slug: 'frances-quotidiano', title: 'Francês quotidiano', code: null }, coverageReady: false, explored: false };

describe('curriculum row study target', () => {
  it('shows the editorial target without changing the existing unit link', () => {
    renderWithProviders(<ul><CourseCurriculumRow {...props} studyTarget="A1–A2" /></ul>);
    expect(screen.getByText('Objetivo de nível:')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveTextContent('A1–A2');
    expect(screen.getByRole('link')).toHaveAttribute('href', '/courses/idiomas-frances/units/frances-quotidiano');
  });
  it('keeps unclassified rows free of target labels', () => {
    renderWithProviders(<ul><CourseCurriculumRow {...props} /></ul>);
    expect(screen.queryByText('Objetivo de nível:')).not.toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveTextContent('Francês quotidiano');
  });
});
