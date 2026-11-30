import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { NotebookPen } from 'lucide-react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { DashboardSectionHeading } from './DashboardSectionHeading';

describe('DashboardSectionHeading', () => {
  it('preserves the section label, focus target and optional information', () => {
    renderWithProviders(<section aria-labelledby="student-notebook"><DashboardSectionHeading
      id="student-notebook" title="Study notebook" icon={NotebookPen} accent="sun"
      aside={<p>Five notes</p>} /></section>);
    expect(screen.getByRole('region', { name: 'Study notebook' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Study notebook' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByText('Five notes')).toBeVisible();
  });
});
