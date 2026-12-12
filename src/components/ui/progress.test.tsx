import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Progress } from './progress';
import { CountProgressTrack, normalizeCounts } from './CountProgressTrack';

describe('shared progress indicators', () => {
  it('uses the supplied maximum for both accessible value and visual width', () => {
    render(<Progress aria-label="Processing" value={5} max={20} />);
    const bar = screen.getByRole('progressbar', { name: 'Processing' });
    expect(bar).toHaveAttribute('aria-valuenow', '5');
    expect(bar).toHaveAttribute('aria-valuemax', '20');
    expect(bar.firstElementChild).toHaveStyle({ width: '25%' });
  });
  it('bounds invalid values and preserves an indeterminate state', () => {
    const { rerender } = render(<Progress aria-label="Processing" value={150} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    rerender(<Progress aria-label="Processing" value={null} />);
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
    rerender(<Progress aria-label="Processing" value={2} max={0} />);
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
  });
  it('does not expose an invented count range for empty collections', () => {
    const { rerender } = render(<CountProgressTrack label="Lessons" completed={2} total={0} />);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    rerender(<CountProgressTrack label="Lessons" completed={2} total={4} valueText="2 of 4" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuetext', '2 of 4');
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '4');
  });
  it('normalizes non-finite and out-of-range counts', () => {
    expect(normalizeCounts(Infinity, 4)).toEqual({ completed: 0, total: 4, percent: 0 });
    expect(normalizeCounts(8, 4)).toEqual({ completed: 4, total: 4, percent: 100 });
    expect(normalizeCounts(2, NaN)).toEqual({ completed: 0, total: 0, percent: 0 });
  });
});
