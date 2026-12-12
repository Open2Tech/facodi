import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';

const auth = vi.hoisted(() => ({ user: null as { id: string } | null, role: 'user', loading: false, signOut: vi.fn() }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => auth }));

beforeEach(async () => {
  auth.user = null;
  auth.role = 'user';
  auth.signOut.mockReset().mockResolvedValue(undefined);
  await i18n.changeLanguage('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SiteHeader', () => {
  it('identifies the public beta without changing the home link or adding a navigation stop', () => {
    renderWithProviders(<SiteHeader />);
    const brand = screen.getByRole('link', { name: 'FACODI — home' });
    expect(brand).toHaveAttribute('href', '/');
    expect(within(brand).getByText('Beta')).toBeVisible();
    expect(brand).toHaveAccessibleDescription('FACODI is in public beta. Some features may change or experience occasional instability.');
    expect(within(brand).queryByRole('button')).not.toBeInTheDocument();
  });

  it.each(['user', 'editor', 'admin'])('keeps %s account actions labelled and respects editorial permissions', async role => {
    auth.user = { id: 'learner' };
    auth.role = role;
    renderWithProviders(<SiteHeader />, { route: '/my/profile' });
    const main = screen.getByRole('navigation', { name: 'Main navigation' });
    const personal = within(main).getAllByRole('link')[0];
    expect(personal).toHaveAccessibleName('My FACODI');
    expect(personal).toHaveAttribute('href', '/my');
    expect(personal).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Account' }));
    const menu = screen.getByRole('menu');
    for (const title of ['Contribute', 'Sign out']) {
      expect(within(menu).getByRole('menuitem', { name: title })).toBeVisible();
    }
    expect(within(menu).queryByRole('menuitem', { name: 'Editorial workspace' }) !== null).toBe(role !== 'user');
    expect(within(menu).queryByRole('menuitem', { name: 'Administration' }) !== null).toBe(role === 'admin');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Account' })).toHaveFocus());

    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    const panel = screen.getByRole('dialog', { name: 'Main navigation' });
    expect(within(panel).getAllByRole('link', { name: 'Suggest a resource' })).toHaveLength(1);
    // The mobile tab bar owns the primary areas, so the menu does not repeat them.
    expect(within(panel).queryByRole('link', { name: 'My FACODI' })).not.toBeInTheDocument();
  });

  it('shows icons and the suggestion link in the public navigation', async () => {
    renderWithProviders(<SiteHeader />, { route: '/suggest' });
    const navigation = screen.getByRole('navigation', { name: 'Main navigation', hidden: true });
    for (const title of ['Explore courses', 'Units', 'Resources', 'Sequences', 'About', 'Community', 'Suggest a resource']) {
      expect(within(navigation).getByRole('link', { name: title, hidden: true }).querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
    }
    expect(within(navigation).getByRole('link', { name: 'Suggest a resource', hidden: true })).toHaveAttribute('href', '/suggest');
    expect(within(navigation).getByRole('link', { name: 'Suggest a resource', hidden: true })).toHaveAttribute('aria-current', 'page');

    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    const panel = screen.getByRole('dialog', { name: 'Main navigation' });
    expect(within(panel).getByRole('link', { name: 'Suggest a resource' })).toHaveAttribute('href', '/suggest');
  });

  it('lets visitors sign in and dismisses the mobile menu even when selecting the current route', async () => {
    renderWithProviders(<SiteHeader />, { route: '/about' });
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Account' })).not.toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: 'Open menu' });
    await userEvent.click(trigger);
    const panel = screen.getByRole('dialog', { name: 'Main navigation' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(within(panel).getByRole('searchbox', { name: 'Search the library' })).toBeVisible();
    await userEvent.click(within(panel).getByRole('link', { name: 'About' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('moves focus to search when an open mobile menu closes at the desktop breakpoint', async () => {
    const desktop = Object.assign(new EventTarget(), { matches: false });
    vi.stubGlobal('matchMedia', vi.fn(() => desktop));
    renderWithProviders(<SiteHeader />);
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(screen.getByRole('dialog', { name: 'Main navigation' })).toBeVisible();

    act(() => {
      desktop.matches = true;
      desktop.dispatchEvent(new Event('change'));
    });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Search the library' })).toHaveFocus());
  });

  it('opens search inline with the brand row, closes with Escape, and restores focus to its trigger', async () => {
    renderWithProviders(<SiteHeader />);
    const brand = screen.getByRole('link', { name: 'FACODI — home' });
    const trigger = screen.getByRole('button', { name: 'Search the library' });
    await userEvent.click(trigger);
    const searchbox = screen.getByRole('searchbox', { name: 'Search the library' });
    expect(searchbox).toHaveFocus();
    expect(brand.parentElement).toContainElement(searchbox);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('does not steal slash from custom text editors or IME composition', async () => {
    renderWithProviders(<><SiteHeader /><div role="textbox" aria-label="Custom editor" tabIndex={0}><span>Editing</span></div></>);
    fireEvent.keyDown(screen.getByText('Editing'), { key: '/' });
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: '/', isComposing: true });
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: '/' });
    expect(screen.getByRole('searchbox')).toBeVisible();
  });

  it('signs out from the account menu', async () => {
    auth.user = { id: 'learner' };
    renderWithProviders(<SiteHeader />);
    await userEvent.click(screen.getByRole('button', { name: 'Account' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(auth.signOut).toHaveBeenCalledOnce();
  });
});
