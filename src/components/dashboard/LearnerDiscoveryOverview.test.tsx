import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LearnerDiscoveryOverview, LearnerDiscoveryView } from './LearnerDiscoveryOverview';
import { learnerDiscoveryShortcuts } from '@/entities/learner/learnerDiscovery';

const mocks = vi.hoisted(() => ({ profile: vi.fn() }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'fixture', is_anonymous: false } }) }));
vi.mock('@/features/profile/useLearnerProfile', () => ({ useLearnerProfile: mocks.profile }));

describe('learner discovery overview', () => {
  it('does not query private preferences while collection is paused', () => {
    render(<MemoryRouter><LearnerDiscoveryOverview /></MemoryRouter>);
    expect(mocks.profile).not.toHaveBeenCalled();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
  it('renders nothing when no explicit preference maps to a route', () => {
    render(<MemoryRouter><LearnerDiscoveryView shortcuts={[]} /></MemoryRouter>);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
  it('shows only existing navigation destinations and a way to edit preferences', () => {
    const shortcuts = learnerDiscoveryShortcuts({ learning_context: 'secondary_student', primary_goal: 'digital_skills' });
    render(<MemoryRouter><LearnerDiscoveryView shortcuts={shortcuts} /></MemoryRouter>);
    expect(screen.getByRole('region', { name: 'learnerDiscovery.title' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'learnerDiscovery.destinations.school' })).toHaveAttribute('href', '/courses#facodi-escola');
    expect(screen.getByRole('link', { name: 'learnerDiscovery.destinations.technology' })).toHaveAttribute('href', '/resources?area=technology');
    expect(screen.getByRole('link', { name: 'learnerDiscovery.edit' })).toHaveAttribute('href', '/my/profile#learning');
  });
});
