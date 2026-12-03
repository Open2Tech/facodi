import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { managementHeading, managementTableRegion } from './managementLayout';

describe('management table regions', () => {
  it('exposes a named keyboard-focusable scrolling region without changing table semantics', () => {
    render(<><h2 id="coverage" className={managementHeading}>Coverage</h2><Table containerProps={managementTableRegion('coverage')}><TableBody><TableRow><TableCell>42</TableCell></TableRow></TableBody></Table></>);
    const region = screen.getByRole('region', { name: 'Coverage' });
    expect(region).toHaveAttribute('tabindex', '0');
    region.focus();
    expect(region).toHaveFocus();
    expect(region).toHaveClass('overflow-auto', 'focus-visible:ring-2');
    expect(screen.getByRole('table')).toBeVisible();
    expect(screen.getByRole('cell', { name: '42' })).toBeVisible();
  });
});
