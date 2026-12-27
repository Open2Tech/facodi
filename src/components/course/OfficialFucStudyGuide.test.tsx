import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { OfficialFucStudyGuide } from './OfficialFucStudyGuide';

const url = 'https://academico.ualg.pt/netpa/doc?_event=publicacaoFUC&anoLectivo=202627&codeDiscip=14561505';
const metadata = {
  official_fuc_checked: true,
  official_fuc_verified_year: '2026/27',
  official_fuc_url: url,
  official_fuc_program_topics: ['Composição visual'],
};
const props = { courseSlug: 'course-a', unitSlug: 'unit-a', unitCode: '14561505' };
beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('OfficialFucStudyGuide', () => {
  it('shows verified topics and source without inventing editorial steps', () => {
    renderWithProviders(<OfficialFucStudyGuide {...props} metadata={metadata} />);
    expect(screen.getByRole('region')).toHaveAttribute('id', 'official-fuc');
    expect(screen.getByText('Composição visual')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Consultar FUC oficial' })).toHaveAttribute('href', url);
    expect(screen.queryByRole('heading', { name: 'Roteiro de estudo FACODI' })).not.toBeInTheDocument();
    expect(screen.getByText(i18n.t('officialFuc.topicsOnlyDescription'))).toBeVisible();
  });

  it('shows an authored study guide as separate editorial support', () => {
    renderWithProviders(<OfficialFucStudyGuide {...props} metadata={{ ...metadata,
      facodi_editorial_study_guide: { steps: [{ label: 'Prática', activity: 'Criar uma composição.' }] },
    }} />);
    expect(screen.getByRole('heading', { name: 'Roteiro de estudo FACODI' })).toBeVisible();
    expect(screen.getByText('Criar uma composição.')).toBeVisible();
  });

  it('renders historical institutional topics as a reference, not the current FUC', () => {
    const historical = 'https://academico.ualg.pt/netpa/doc?anoLectivo=202526&codeDiscip=14561505';
    renderWithProviders(<OfficialFucStudyGuide {...props} metadata={{ curricular_programme_evidence: {
      source_url: historical, source_version: '2025/26', verification_scope: 'historical PDF',
      topics_are_editorial_summary: true, academic_endorsement: false, topics: ['Composição visual'],
    } }} />);
    expect(screen.getByRole('heading', { name: i18n.t('officialFuc.referenceTitle') })).toBeVisible();
    expect(screen.getByText(i18n.t('officialFuc.referenceKicker', { year: '2025/26' }))).toBeVisible();
    expect(screen.getByText(i18n.t('officialFuc.referenceDescription'))).toBeVisible();
    expect(screen.getByRole('link', { name: i18n.t('officialFuc.referenceSource') })).toHaveAttribute('href', historical);
    expect(screen.queryByText(i18n.t('officialFuc.assessmentNotice'))).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: i18n.t('officialFuc.studySteps') })).not.toBeInTheDocument();
  });

  it('does not present a mismatched unit code as an official document', () => {
    renderWithProviders(<OfficialFucStudyGuide {...props} unitCode="14561501" metadata={metadata} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('does not present an unbound official document for a unit without a code', () => {
    renderWithProviders(<OfficialFucStudyGuide {...props} unitCode={null} metadata={metadata} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});
