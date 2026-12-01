import { describe, expect, it, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { ModuleSelfReview } from './ModuleSelfReview';

beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('ModuleSelfReview', () => {
  it('starts closed and supports the native disclosure', () => {
    renderWithProviders(<ModuleSelfReview criteria="Confirma as unidades." solution="Primeiro passo." />);
    const summary = screen.getByText('Como rever o teu trabalho');
    const details = summary.closest('details');
    expect(details).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(details).toHaveAttribute('open');
    expect(screen.getByText('Resolução comentada')).toBeInTheDocument();
    expect(screen.getByText('Primeiro passo.')).toBeInTheDocument();
    expect(screen.getByText('Confirma as unidades.')).toBeInTheDocument();
  });
  it('supports existing criteria-only modules', () => {
    renderWithProviders(<ModuleSelfReview criteria="Revê o gráfico." />);
    expect(screen.getByText('Revê o gráfico.')).toBeInTheDocument();
    expect(screen.queryByText('Resolução comentada')).not.toBeInTheDocument();
  });
  it('renders nothing when neither field exists', () => {
    renderWithProviders(<ModuleSelfReview />);
    expect(screen.queryByText('Como rever o teu trabalho')).not.toBeInTheDocument();
  });
});
