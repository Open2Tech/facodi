import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { ProfileSection } from './ProfileSection';

describe('ProfileSection', () => {
  it('preserves the section anchor, accessible label and content', () => {
    renderWithProviders(<ProfileSection id="security" title="Security" description="Manage your sessions" accent="border-t-brand-coral">
      <button type="button">Sign out</button>
    </ProfileSection>);
    const region = screen.getByRole('region', { name: 'Security' });
    expect(region).toHaveAttribute('id', 'security');
    expect(region).toHaveAttribute('tabindex', '-1');
    expect(screen.getByText('Manage your sessions')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeVisible();
  });
});
