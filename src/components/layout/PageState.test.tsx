import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { PageState } from './PageState';

describe('PageState', () => {
  it.each([false, true])('exposes an accessible loading status (compact=%s)', compact => {
    renderWithProviders(<PageState loading compact={compact} />);
    expect(screen.getByRole('status', { name: i18n.t('common.loading') })).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('announces an error and invokes retry without submitting a form', () => {
    const retry = vi.fn();
    renderWithProviders(<PageState compact title="Error" description="Please try again" retry={retry} level="h3" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Please try again');
    expect(screen.getByRole('heading', { level: 3, name: 'Error' })).toBeVisible();
    const button = screen.getByRole('button', { name: i18n.t('common.retry') });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('min-h-11', 'whitespace-normal', 'focus-visible:ring-2');
    fireEvent.click(button);
    expect(retry).toHaveBeenCalledTimes(1);
  });
  it('preserves empty-state navigation without inventing a heading or error', () => {
    renderWithProviders(<PageState compact description="No notes" action={<a href="/resources">Explore resources</a>} />);
    expect(screen.getByRole('status')).toHaveTextContent('No notes');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore resources' })).toHaveAttribute('href', '/resources');
  });
});
