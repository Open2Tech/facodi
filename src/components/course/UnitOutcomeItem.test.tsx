import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { UnitOutcomeItem } from './UnitOutcomeItem';

const metadata = {
  assessment_is_optional: true,
  official_learning_outcome: false,
  assessment_reference_title: 'Referência',
  assessment_reference_url: 'https://example.org/practice',
  assessment_activity_guidance_original: 'Resolve a atividade.',
  assessment_activity_guidance: 'Resolve a atividade. Autoavaliação: Critério A. Critério B. Critério C. Exemplo de controlo.',
  facodi_formative_review_v1: {
    scope: 'original_editorial_self_review',
    teacher_validated: false,
    official_item_solution: false,
    automated_grade: false,
    criteria: ['Critério A', 'Critério B', 'Critério C'],
    worked_check: 'Exemplo de controlo.',
  },
};
const outcome = { id: 'outcome-1', statement: 'Objetivo de estudo sugerido', position: 1, metadata };

beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('UnitOutcomeItem formative review', () => {
  it('keeps the original guidance and hides the worked example in a separate disclosure', () => {
    renderWithProviders(<ul><UnitOutcomeItem outcome={outcome} index={0} /></ul>);
    expect(screen.getByText('Resolve a atividade.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Referência' })).toHaveAttribute('href', 'https://example.org/practice');
    expect(screen.queryByText(metadata.assessment_activity_guidance)).not.toBeInTheDocument();
    const summary = screen.getByText('Como rever o teu trabalho');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(summary.closest('details')).toHaveAttribute('open');
    expect(screen.getByText('Ver exemplo de verificação').closest('details')).not.toHaveAttribute('open');
    fireEvent.click(screen.getByText('Ver exemplo de verificação'));
    expect(screen.getByText('Ver exemplo de verificação').closest('details')).toHaveAttribute('open');
    expect(screen.getByText('Exemplo de controlo.')).toBeInTheDocument();
  });

  it('counts checked criteria independently for each objective and allows unchecking', () => {
    renderWithProviders(<ul>
      <UnitOutcomeItem outcome={outcome} index={0} />
      <UnitOutcomeItem outcome={{ ...outcome, id: 'outcome-2' }} index={1} />
    </ul>);
    const [first, second] = screen.getAllByRole('listitem');
    fireEvent.click(within(first).getByText('Como rever o teu trabalho'));
    fireEvent.click(within(second).getByText('Como rever o teu trabalho'));
    const criterion = within(first).getByRole('checkbox', { name: 'Critério A' });
    expect(criterion).not.toBeChecked();
    fireEvent.click(criterion);
    expect(criterion).toBeChecked();
    expect(within(first).getByRole('status')).toHaveTextContent('1 de 3 critérios assinalados');
    expect(within(second).getByRole('status')).toHaveTextContent('0 de 3 critérios assinalados');
    fireEvent.click(criterion);
    expect(within(first).getByRole('status')).toHaveTextContent('0 de 3 critérios assinalados');
  });

  it('keeps legacy and malformed practice guidance visible', () => {
    renderWithProviders(<ul><UnitOutcomeItem outcome={{ ...outcome, metadata: { ...metadata, facodi_formative_review_v1: null } }} index={0} /></ul>);
    expect(screen.getByText(metadata.assessment_activity_guidance)).toBeInTheDocument();
    expect(screen.queryByText('Como rever o teu trabalho')).not.toBeInTheDocument();
  });
});
