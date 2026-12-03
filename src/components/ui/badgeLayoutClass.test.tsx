import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { TypeBadge } from '@/components/catalog/TypeBadge';
import { StatusBadge } from '@/components/editorial/StatusBadge';
import { RecommendationBadge } from '@/components/suggestion/RecommendationBadge';
import { Badge } from './badge';

describe('shared badge layout', () => {
  it('keeps content and editorial labels readable, with decorative icons and bounded widths', () => {
    const { container } = renderWithProviders(<><TypeBadge type="video" label="Long video label"/><StatusBadge status="pending" label="Awaiting review"/><RecommendationBadge recommendation="review"/><Badge>Generic state</Badge></>);
    const content = screen.getByText('Long video label').parentElement!;
    expect(content).toHaveClass('text-brand-ink','bg-brand-pink','max-w-full','whitespace-normal');
    expect(content.querySelector('svg')).toHaveAttribute('aria-hidden','true');
    const status = screen.getByText('Awaiting review').parentElement!;
    expect(status).toHaveClass('max-w-full','whitespace-normal');
    expect(status.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
    expect(container.querySelectorAll('.text-brand-ink')).toHaveLength(2);
    expect(screen.getByText('Generic state')).toHaveClass('text-xs','max-w-full');
  });
});
