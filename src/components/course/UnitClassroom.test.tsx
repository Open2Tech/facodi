import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { UnitClassroom, UnitClassroomChapter } from './UnitClassroom';
import { UnitMaterialCard, UnitSection } from './UnitSection';

describe('shared curricular unit presentation', () => {
  it('preserves the study-path anchor and loading semantics', () => {
    renderWithProviders(<UnitClassroom title="Study path" busy><p role="status">Loading</p></UnitClassroom>);
    const section = screen.getByRole('region', { name: 'Study path' });
    expect(section).toHaveAttribute('id', 'unit-study-path');
    expect(section).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('uses the same chapter presentation for individual lessons and collections', () => {
    renderWithProviders(<UnitClassroom title="Study path"><ol>
      <UnitClassroomChapter number={1} title="Data" detail="1 lesson"><a href="/sequences/data?v=lesson">Lesson</a></UnitClassroomChapter>
      <UnitClassroomChapter number={2} title="Analysis" detail="1 sequence" initiallyOpen={false}><a href="/sequences/analysis">Collection</a></UnitClassroomChapter>
    </ol></UnitClassroom>);
    const lesson = screen.getByText('Lesson');
    const collection = screen.getByText('Collection');
    expect(lesson.closest('details')).toHaveAttribute('open');
    expect(collection.closest('details')).not.toHaveAttribute('open');
    expect(screen.getByRole('heading', { name: 'Analysis' })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Analysis').closest('summary')!);
    expect(collection).toHaveAttribute('href', '/sequences/analysis');
  });

  it('keeps the existing section and material URLs regardless of card type', () => {
    renderWithProviders(<UnitSection id="unit-modules" title="Materials"><ul>
      <UnitMaterialCard kind="module" title="Guide" to="/modules/guide" action="Open" />
      <UnitMaterialCard kind="reading" title="Reading" to="/resources/reading" action="Read" />
      <UnitMaterialCard kind="playlist" title="Sequence" to="/sequences/example?unit=123" action="Watch" />
    </ul></UnitSection>);
    expect(screen.getByRole('heading', { name: 'Materials' })).toHaveAttribute('id', 'unit-modules');
    expect(screen.getByRole('link', { name: 'Guide Open' })).toHaveAttribute('href', '/modules/guide');
    expect(screen.getByRole('link', { name: 'Reading Read' })).toHaveAttribute('href', '/resources/reading');
    expect(screen.getByRole('link', { name: 'Sequence Watch' })).toHaveAttribute('href', '/sequences/example?unit=123');
  });
});
