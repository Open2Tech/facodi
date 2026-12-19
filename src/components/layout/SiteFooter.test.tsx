import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { SiteFooter } from './SiteFooter';

describe('SiteFooter', () => {
  it('links signed-in learners to their personal notebook', async () => {
    await i18n.changeLanguage('en');
    renderWithProviders(<SiteFooter hasAccount />);
    expect(screen.getByRole('link', { name: 'Notebook' })).toHaveAttribute('href', '/my/notes');
    expect(screen.getByRole('link', { name: 'Marcelo Santos' })).toHaveAttribute('href', '/people/marcelo-santos');
  });
});
