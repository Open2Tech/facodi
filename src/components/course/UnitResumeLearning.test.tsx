import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { findUnitResume, UnitResumeLearning } from './UnitResumeLearning';
import { sequenceInUnitPath } from '@/entities/course/course.paths';
import type { SequenceProgressSummary } from '@/entities/sequence/sequence';

const mock = vi.hoisted(() => ({ overview: vi.fn() }));
vi.mock('@/features/sequences/useSequences', () => ({ useMySequences: mock.overview }));

const item = (slug: string, completed: number, started = 2): SequenceProgressSummary => ({
  slug, title: slug, total: 3, completed, started, updatedAt: '2026-11-30T00:00:00Z',
});

describe('UC resume learning', () => {
  it('chooses the most recent unfinished started sequence in the current unit', () => {
    const rows = [item('other-unit', 1), item('finished', 3), item('first', 1), item('second', 0)];
    expect(findUnitResume(rows, ['finished', 'first', 'second'])?.slug).toBe('first');
    expect(findUnitResume(rows, ['finished'])).toBeNull();
    expect(findUnitResume([item('unstarted', 0, 0)], ['unstarted'])).toBeNull();
    expect(findUnitResume([], ['missing'])).toBeNull();
  });

  it('keeps the unit context and displays only confirmed progress', () => {
    mock.overview.mockReturnValue({ isSuccess: true, data: { items: [item('sequence-a', 1)], total: 1 } });
    renderWithProviders(<UnitResumeLearning slugs={['sequence-a']} courseSlug="course-a" unitSlug="unit-a" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByRole('link')).toHaveAttribute('href', sequenceInUnitPath('sequence-a', 'course-a', 'unit-a'));
    expect(mock.overview).toHaveBeenCalledWith(100);
  });

  it('does not show misleading zero progress or a resume action when unavailable', () => {
    mock.overview.mockReturnValue({ isSuccess: false, data: { items: [item('sequence-a', 1)] } });
    renderWithProviders(<UnitResumeLearning slugs={['sequence-a']} />);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
