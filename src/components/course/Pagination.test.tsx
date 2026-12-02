import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { Pagination } from './Pagination';

describe('catalogue pagination', () => {
  it('identifies the current page and never submits a surrounding form', () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn(event => event.preventDefault());
    renderWithProviders(<form onSubmit={onSubmit}><Pagination page={2} total={100} onChange={onChange} /></form>);
    expect(screen.getByRole('button', { name: i18n.t('catalog.goToPage', { page: 2 }) })).toHaveAttribute('aria-current', 'page');
    const next = screen.getByRole('button', { name: i18n.t('catalog.next') });
    expect(next).toHaveAttribute('type', 'button');
    fireEvent.click(next);
    expect(onChange).toHaveBeenCalledWith(3);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('offers a direct recovery action for an out-of-range catalogue URL', () => {
    const onChange = vi.fn();
    renderWithProviders(<Pagination page={100} total={24} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('catalog.goToPage', { page: 2 }) }));
    expect(onChange).toHaveBeenCalledWith(2);
    expect(screen.queryByRole('button', { name: i18n.t('catalog.previous') })).not.toBeInTheDocument();
  });

  it('recovers stale URLs even when the catalogue is empty', () => {
    const onChange = vi.fn();
    renderWithProviders(<Pagination page={5} total={0} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('catalog.goToPage', { page: 1 }) }));
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('does not show pagination for an empty first page', () => {
    renderWithProviders(<Pagination page={1} total={0} onChange={vi.fn()} />);
    expect(screen.queryByRole('navigation', { name: i18n.t('catalog.pagination') })).not.toBeInTheDocument();
  });

  it('disables previous and next at the correct boundaries', () => {
    const first = renderWithProviders(<Pagination page={1} total={24} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: i18n.t('catalog.previous') })).toBeDisabled();
    first.unmount();
    renderWithProviders(<Pagination page={2} total={24} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: i18n.t('catalog.next') })).toBeDisabled();
  });
});
