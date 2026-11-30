import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { SectionLink } from './SectionLink';
import { learningActionClass } from './learningActionClass';

describe('learningActionClass', () => {
  it.each(['primary', 'secondary', 'link'] as const)('supports wrapping and a consistent touch target for %s actions', kind => {
    const classes = learningActionClass(kind);
    expect(classes.split(' ')).toContain('min-h-11');
    expect(classes.split(' ')).toContain('whitespace-normal');
    expect(classes.split(' ')).toContain('normal-case');
    expect(classes.split(' ')).toContain('focus-visible:ring-2');
  });
  it('retains the existing button variants and readable inline links', () => {
    expect(learningActionClass('primary').split(' ')).toContain('bg-primary');
    expect(learningActionClass('secondary').split(' ')).toContain('border-foreground');
    expect(learningActionClass('link').split(' ')).toContain('text-foreground');
    expect(learningActionClass('link').split(' ')).toContain('underline');
    expect(learningActionClass('primary', 'bg-brand-cyan').split(' ')).toContain('bg-brand-cyan');
  });
  it('does not replace contextual navigation with a nested button', () => {
    renderWithProviders(<SectionLink hash="#unit-study-path" className={learningActionClass()}>
      Start learning
    </SectionLink>, { route: '/courses/a/units/b?v=lesson' });
    expect(screen.getByRole('link', { name: 'Start learning' })).toHaveAttribute('href', '/courses/a/units/b?v=lesson#unit-study-path');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
