import { afterEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { SequenceCompanionGuide } from './SequenceCompanionGuide';

describe('SequenceCompanionGuide', () => {
  afterEach(() => i18n.changeLanguage('pt'));

  it('localizes interface labels while retaining the published guide text', async () => {
    await i18n.changeLanguage('en');
    renderWithProviders(<SequenceCompanionGuide guide={{
      slug: 'field-guide', title: 'Guide de terrain', learningGoal: null, guidingQuestions: ['Pourquoi ?'],
      activity: 'Dessinez la carte.', deliverable: null, teacherApproved: false,
    }} />);
    expect(screen.getByRole('region', { name: 'Learning pathway' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Guiding questions' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Guide de terrain' })).toBeVisible();
    expect(screen.getByText('Pourquoi ?')).toBeVisible();
    expect(screen.getByText(/not yet validated by teachers/)).toBeVisible();
  });

  it('renders an explicit guide error rather than a blank section', async () => {
    await i18n.changeLanguage('en');
    renderWithProviders(<SequenceCompanionGuide guide="invalid" />);
    expect(screen.getByRole('alert')).toHaveTextContent('The video sequence is still accessible.');
    expect(screen.queryByText('Original study guide')).not.toBeInTheDocument();
  });
});
