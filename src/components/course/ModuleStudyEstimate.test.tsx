import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { ModuleStudyEstimate } from './ModuleStudyEstimate';

beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('ModuleStudyEstimate', () => {
  it('shows localized suggestions and the editorial notice', () => {
    renderWithProviders(<ModuleStudyEstimate metadata={{ source_first_assessment: { study_estimate: { not_official: true, minutes: 45, difficulty: 'intermediate' } } }} />);
    expect(screen.getByText('Duração sugerida')).toBeInTheDocument();
    expect(screen.getByText('45 min')).toBeInTheDocument();
    expect(screen.getByText('Intermédia')).toBeInTheDocument();
    expect(screen.getByText('Estimativas editoriais, não oficiais. Estuda ao teu ritmo.')).toBeInTheDocument();
  });
  it('shows a partial estimate without a placeholder difficulty', () => {
    renderWithProviders(<ModuleStudyEstimate metadata={{ source_first_assessment: { study_estimate: { not_official: true, minutes: 60 } } }} />);
    expect(screen.getByText('60 min')).toBeInTheDocument();
    expect(screen.queryByText('Dificuldade sugerida')).not.toBeInTheDocument();
  });
  it('does not present malformed metadata as an estimate', () => {
    renderWithProviders(<ModuleStudyEstimate metadata={{ source_first_assessment: { study_estimate: { minutes: -1, difficulty: 'secondary' } } }} />);
    expect(screen.queryByText('Duração sugerida')).not.toBeInTheDocument();
    expect(screen.queryByText('Dificuldade sugerida')).not.toBeInTheDocument();
  });
});
