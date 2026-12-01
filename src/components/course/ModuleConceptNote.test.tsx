import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { ModuleConceptNote } from './ModuleConceptNote';

beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('ModuleConceptNote', () => {
  it('renders the explanation as text with an accessible section anchor', () => {
    renderWithProviders(<ModuleConceptNote note={'A energia flui.\nA matéria circula.'} />);
    expect(screen.getByRole('heading', { name: 'Antes de começar' })).toHaveAttribute('id', 'module-concept');
    expect(screen.getByText('A energia flui. A matéria circula.')).toBeInTheDocument();
  });
  it('omits empty explanations', () => {
    renderWithProviders(<ModuleConceptNote note="  " />);
    expect(screen.queryByRole('heading', { name: 'Antes de começar' })).not.toBeInTheDocument();
  });
});
