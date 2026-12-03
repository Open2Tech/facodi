import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BookOpen } from 'lucide-react';
import { LearningDetailHeader, LearningSectionHeading } from './LearningDetailHeader';
import { LearningFacts } from './LearningFacts';

describe('LearningDetailHeader', () => {
  it.each(['course', 'unit', 'sequence', 'module', 'resource'] as const)('renders one primary heading for %s', kind => {
    render(<LearningDetailHeader kind={kind} title="Learning title" beforeTitle={<p>Category</p>}
      aside={<section aria-label="Progress">Progress information</section>}>
      <button type="button">Start learning</button>
    </LearningDetailHeader>);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Learning title', level: 1 })).toBeVisible();
    expect(screen.getByText('Category')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Start learning' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Progress' })).toBeVisible();
  });
  it('does not require a supplementary panel', () => {
    render(<LearningDetailHeader kind="course" title="Course title" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Course title' })).toBeVisible();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});

describe('LearningSectionHeading', () => {
  it('keeps section landmarks addressable and programmatically focusable', () => {
    render(<section aria-labelledby="materials"><LearningSectionHeading id="materials">Materials</LearningSectionHeading></section>);
    const heading = screen.getByRole('heading', { level: 2, name: 'Materials' });
    expect(screen.getByRole('region', { name: 'Materials' })).toBeVisible();
    expect(heading).toHaveAttribute('id', 'materials');
    expect(heading).toHaveAttribute('tabindex', '-1');
    heading.focus();
    expect(heading).toHaveFocus();
  });

  it('preserves the section hierarchy for a large study plan heading', () => {
    render(<LearningSectionHeading id="units" size="large">Study plan</LearningSectionHeading>);
    expect(screen.getByRole('heading', { level: 2, name: 'Study plan' })).toHaveClass('text-3xl');
  });
});

describe('LearningFacts', () => {
  it.each(['panel', 'grid'] as const)('preserves labelled facts, zero and source links in %s layout', layout => {
    const { container } = render(<LearningFacts layout={layout} facts={[
      { key: 'name', label: 'Institution', value: 'A university', icon: BookOpen },
      { key: 'count', label: 'Units', value: 0 },
      { key: 'source', label: 'Source', value: <a href="/resources/example">Read more</a> },
    ]} />);
    expect(container.querySelectorAll('dt')).toHaveLength(3);
    expect(container.querySelectorAll('dd')).toHaveLength(3);
    expect(screen.getByText('A university')).toBeVisible();
    expect(screen.getByText('0')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Read more' })).toHaveAttribute('href', '/resources/example');
  });
  it('renders no empty definition list', () => {
    const { container } = render(<LearningFacts facts={[]} />);
    expect(container.querySelector('dl')).toBeNull();
  });
});
