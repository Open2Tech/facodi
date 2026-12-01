import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { ListVideo, NotebookPen, FlaskConical } from 'lucide-react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { StudySectionIndex } from './StudySectionIndex';

describe('StudySectionIndex', () => {
  it('keeps lesson, course and unit parameters in section links', () => {
    renderWithProviders(<StudySectionIndex label="Study sections" sections={[
      { hash: '#sequence-lessons', label: 'Lessons', icon: ListVideo, count: 8 },
      { hash: '#sequence-notes', label: 'Notebook', icon: NotebookPen },
      { hash: '#sequence-labs', label: 'Labs', icon: FlaskConical, visible: false },
    ]} />, { route: '/sequences/a?course=c&unit=u&v=lesson' });
    expect(screen.getByRole('navigation', { name: 'Study sections' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Lessons 8' })).toHaveAttribute('href', '/sequences/a?course=c&unit=u&v=lesson#sequence-lessons');
    expect(screen.getByRole('link', { name: 'Notebook' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Labs' })).not.toBeInTheDocument();
  });

  it('does not render a navigation region with no available sections', () => {
    renderWithProviders(<StudySectionIndex label="Study sections" sections={[
      { hash: '#sequence-labs', label: 'Labs', icon: FlaskConical, visible: false },
    ]} />);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});

describe('section navigation accessibility', () => {
  it('identifies only the current URL fragment', () => {
    renderWithProviders(<StudySectionIndex label="Study sections" sections={[
      { hash: '#lessons', label: 'Lessons', icon: ListVideo },
      { hash: '#notes', label: 'Notebook', icon: NotebookPen },
    ]} />, { route: '/sequences/a?course=c#notes' });
    expect(screen.getByRole('link', { name: 'Notebook' })).toHaveAttribute('aria-current', 'location');
    expect(screen.getByRole('link', { name: 'Lessons' })).not.toHaveAttribute('aria-current');
  });

  it('moves focus to a plain heading without adding it to the tab order', () => {
    renderWithProviders(<><StudySectionIndex label="Study sections" sections={[
      { hash: '#lessons', label: 'Lessons', icon: ListVideo },
    ]} /><h2 id="lessons">Video lessons</h2></>);
    const heading = screen.getByRole('heading', { name: 'Video lessons' });
    fireEvent.click(screen.getByRole('link', { name: 'Lessons' }));
    expect(heading).toHaveFocus();
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('link', { name: 'Lessons' })).toHaveAttribute('aria-current', 'location');
  });

  it('does not move focus when a modified click opens another tab', () => {
    renderWithProviders(<><StudySectionIndex label="Study sections" sections={[
      { hash: '#lessons', label: 'Lessons', icon: ListVideo },
    ]} /><h2 id="lessons">Video lessons</h2></>);
    const heading = screen.getByRole('heading', { name: 'Video lessons' });
    fireEvent.click(screen.getByRole('link', { name: 'Lessons' }), { ctrlKey: true });
    expect(heading).not.toHaveFocus();
    expect(heading).not.toHaveAttribute('tabindex');
  });
});
