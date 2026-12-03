import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { SequenceProgress } from './SequenceProgress';

describe('SequenceProgress', () => {
  it('does not expose an invalid ARIA range when there are no lessons', () => {
    renderWithProviders(<SequenceProgress completed={0} total={0} label="Study progress" />);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByText('0%')).toBeVisible();
  });

  it.each([[3, 5, 3, '60%'], [8, 5, 5, '100%'], [-2, 5, 0, '0%']] as const)(
    'presents a bounded range for %s of %s lessons', (completed, total, expected, percent) => {
      renderWithProviders(<SequenceProgress completed={completed} total={total} label="Study progress" />);
      const bar = screen.getByRole('progressbar', { name: 'Study progress' });
      expect(bar).toHaveAttribute('aria-valuemin', '0');
      expect(bar).toHaveAttribute('aria-valuemax', String(total));
      expect(bar).toHaveAttribute('aria-valuenow', String(expected));
      expect(screen.getByText(percent)).toBeVisible();
    },
  );
});
