import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { describe, expect, it, vi } from 'vitest';
import { CourseReview } from './CourseReview';
import { courseReviewQuestions } from '@/entities/course/lessonReader';
import type { LinkedCatalogAsset } from '@/features/courses/queries/useLinkedCatalogAssets';

const checkpoint = (question: string) => ({ question, choices: [
  { label: 'Correct option', correct: true, explanation: 'Correct reasoning.' },
  { label: 'Wrong option', correct: false, explanation: 'Review this topic.' },
] });
const module = (id: string, title: string, metadata: LinkedCatalogAsset['metadata']): LinkedCatalogAsset => ({
  id, slug: id, title, description: '', sourceUrl: null, metadata,
});
const modules = [
  module('one', '01 · Opening', { checkpoint: checkpoint('First question') }),
  module('skip', '02 · No checkpoint', { visual_checkpoint: checkpoint('Visual only') }),
  module('three', '03 · Closing', { checkpoint: checkpoint('Last question') }),
];
describe('course review', () => {
  it('uses valid ordinary checkpoints in lesson order and keeps real lesson numbers', () => {
    expect(courseReviewQuestions(modules).map(q => [q.id, q.lesson])).toEqual([['one', 1], ['three', 3]]);
  });
  it('tracks first attempts, supports retry, links missed lessons and resets on restart', () => {
    const onFinished = vi.fn();
    renderWithProviders(<CourseReview modules={modules} courseSlug="example" language="en" onFinished={onFinished} />);
    const region = screen.getByRole('region', { name: 'Review your knowledge' });
    const view = within(region);
    expect(view.queryByText('First question')).not.toBeInTheDocument();
    fireEvent.click(view.getByRole('button', { name: 'Start review' }));
    expect(view.getByRole('button', { name: 'Next question' })).toBeDisabled();
    fireEvent.click(view.getByLabelText('Wrong option'));
    fireEvent.click(view.getByRole('button', { name: 'Check answer' }));
    expect(view.getByText('Review this topic.')).toBeVisible();
    fireEvent.click(view.getByLabelText('Correct option'));
    fireEvent.click(view.getByRole('button', { name: 'Check answer' }));
    fireEvent.click(view.getByRole('button', { name: 'Hide review' }));
    expect(view.queryByRole('button', { name: 'Next question' })).not.toBeInTheDocument();
    fireEvent.click(view.getByRole('button', { name: 'Resume review' }));
    fireEvent.click(view.getByRole('button', { name: 'Next question' }));
    expect(view.getByText('Last question')).toBeVisible();
    expect(view.getByRole('link', { name: 'Revisit lesson' })).toHaveAttribute('href', '/resources/example?lesson=3');
    fireEvent.click(view.getByLabelText('Correct option'));
    fireEvent.click(view.getByRole('button', { name: 'Check answer' }));
    fireEvent.click(view.getByRole('button', { name: 'View results' }));
    expect(view.getByText('1/2')).toBeVisible();
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith({ question_count: 2, correct_count: 1, missed_module_ids: ['one'] });
    expect(view.getByRole('link', { name: 'Opening' })).toHaveAttribute('href', '/resources/example?lesson=1');
    fireEvent.click(view.getByRole('button', { name: 'Restart review' }));
    expect(view.getByText('First question')).toBeVisible();
    expect(view.getByRole('button', { name: 'Next question' })).toBeDisabled();
  });
  it('does not render an empty review panel', () => {
    renderWithProviders(<CourseReview modules={[modules[1]]} courseSlug="example" language="en" />);
    expect(screen.queryByRole('region', { name: 'Review your knowledge' })).not.toBeInTheDocument();
  });
});
