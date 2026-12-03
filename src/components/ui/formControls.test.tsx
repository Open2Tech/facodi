import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button, buttonVariants } from './button';
import { Input } from './input';
import { Textarea } from './textarea';
import { Select, SelectTrigger, SelectValue } from './select';

describe('shared form controls', () => {
  it('uses 44px defaults and bounded widths without removing explicit size overrides', () => {
    render(<><Input aria-label="Input" disabled /><Textarea aria-label="Notes" /><Select><SelectTrigger aria-label="Choice"><SelectValue /></SelectTrigger></Select><Button>Save</Button><Button size="icon" aria-label="Move" /><Button className="h-9">Compact</Button></>);
    for (const control of [screen.getByRole('textbox', { name: 'Input' }), screen.getByRole('textbox', { name: 'Notes' }), screen.getByRole('combobox', { name: 'Choice' })]) {
      expect(control).toHaveClass('min-w-0', 'max-w-full', 'focus-visible:ring-2', 'disabled:opacity-50');
    }
    expect(screen.getByRole('textbox', { name: 'Input' })).toHaveClass('h-11');
    expect(screen.getByRole('textbox', { name: 'Input' })).toBeDisabled();
    expect(screen.getByRole('combobox')).toHaveClass('h-11');
    expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('h-11');
    expect(screen.getByRole('button', { name: 'Move' })).toHaveClass('h-11', 'w-11');
    expect(screen.getByRole('button', { name: 'Compact' })).toHaveClass('h-9');
    expect(screen.getByRole('button', { name: 'Compact' })).not.toHaveClass('h-11');
  });
  it('uses the theme foreground instead of marker yellow for link actions', () => {
    const classes = buttonVariants({ variant: 'link' }).split(' ');
    expect(classes).toContain('text-foreground');
    expect(classes).not.toContain('text-primary');
    expect(classes).toContain('focus-visible:ring-2');
  });
});
