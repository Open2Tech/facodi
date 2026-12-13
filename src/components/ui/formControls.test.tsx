import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { SectionLink } from '@/components/layout/SectionLink';
import { Button } from './button';
import { Input } from './input';
import { NativeSelect } from './native-select';
import { Textarea } from './textarea';
import { Select, SelectTrigger, SelectValue } from './select';

describe('shared form controls', () => {
  it('uses 44px defaults and bounded widths without removing explicit size overrides', () => {
    render(<><Input aria-label="Input" disabled /><Textarea aria-label="Notes" /><Select><SelectTrigger aria-label="Choice"><SelectValue /></SelectTrigger></Select><Button>Save</Button><Button size="icon" aria-label="Move" /><Button className="h-9">Compact</Button></>);
    for (const control of [screen.getByRole('textbox', { name: 'Notes' }), screen.getByRole('combobox', { name: 'Choice' })]) {
      expect(control).toHaveClass('min-w-0', 'max-w-full', 'focus-visible:ring-2', 'disabled:opacity-50');
    }
    expect(screen.getByRole('textbox', { name: 'Input' })).toBeDisabled();
    expect(screen.getByRole('combobox')).toHaveClass('h-11');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Move' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Compact' })).toHaveClass('h-9');
  });
  it('keeps native select semantics, refs and disabled state', () => {
    const ref = createRef<HTMLSelectElement>();
    render(<NativeSelect ref={ref} aria-label="Language" defaultValue="en" disabled>
      <option value="pt">Português</option><option value="en">English</option>
    </NativeSelect>);
    const select = screen.getByRole('combobox', { name: 'Language' });
    expect(ref.current).toBe(select);
    expect(select).toHaveValue('en');
    expect(select).toBeDisabled();
  });
  it('keeps native link semantics and caller classes through Radix Slot', () => {
    render(<Button asChild variant="outline" className="h-auto"><a href="/about">About</a></Button>);
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('link', { name: 'About' })).toHaveClass('h-auto');
  });
  it('preserves the current route and search for contextual section links', () => {
    renderWithProviders(
      <Button asChild layout="contextual"><SectionLink hash="#unit-study-path">Start learning</SectionLink></Button>,
      { route: '/courses/a/units/b?v=lesson' },
    );
    expect(screen.getByRole('link', { name: 'Start learning' })).toHaveAttribute('href', '/courses/a/units/b?v=lesson#unit-study-path');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
