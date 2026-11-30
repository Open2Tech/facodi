import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DigitalConfidencePreview } from './DigitalConfidencePreview';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, options?: { answered?: number; total?: number }) =>
    key === 'impactAssessment.answered' ? `${options?.answered}/${options?.total}` : key,
    i18n: { resolvedLanguage: 'en' } }),
}));

describe('DigitalConfidencePreview', () => {
  it('accepts optional answers, keeps them when navigating, and shows a partial result', () => {
    render(<DigitalConfidencePreview />);
    expect(screen.getByText('0/8')).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    fireEvent.click(screen.getByRole('radio', { name: '2 impactAssessment.scale.2' }));
    expect(screen.getByText('1/8')).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '12.5');
    fireEvent.click(screen.getByRole('button', { name: 'impactAssessment.next' }));
    fireEvent.click(screen.getByRole('button', { name: 'impactAssessment.back' }));
    expect(screen.getByRole('radio', { name: '2 impactAssessment.scale.2' })).toBeChecked();
    for (let i = 0; i < 7; i++) fireEvent.click(screen.getByRole('button', { name: 'impactAssessment.next' }));
    fireEvent.click(screen.getByRole('button', { name: 'impactAssessment.finish' }));
    expect(screen.getByText('2 / 5')).toBeVisible();
    expect(screen.getByText('impactAssessment.partial')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'impactAssessment.reset' }));
    expect(screen.getByText('0/8')).toBeVisible();
  });
  it('clears answers when the assessment phase changes', () => {
    const { rerender } = render(<DigitalConfidencePreview phase="entry" />);
    const section = screen.getByRole('region', { name: 'impactAssessment.title' });
    fireEvent.click(within(section).getByRole('radio', { name: '5 impactAssessment.scale.5' }));
    expect(screen.getByText('1/8')).toBeVisible();
    rerender(<DigitalConfidencePreview phase="exit" />);
    expect(screen.getByText('0/8')).toBeVisible();
    expect(screen.getByText('impactAssessment.phases.exit')).toBeVisible();
    expect(screen.getByRole('radio', { name: '5 impactAssessment.scale.5' })).not.toBeChecked();
  });
});
