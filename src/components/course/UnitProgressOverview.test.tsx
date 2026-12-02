import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { UnitProgressOverview } from './UnitProgressOverview';
import type { SequenceSummary, SequenceProgressSummary } from '@/entities/sequence/sequence';

const mock = vi.hoisted(() => ({ overview: vi.fn() }));
vi.mock('@/features/sequences/useSequences', () => ({ useMySequences: mock.overview }));

const seq = (slug: string, itemCount = 5): SequenceSummary => ({
  id: slug, slug, itemCount, title: slug, description: '', language: null, unitCodes: [], cover: null,
});
const row = (slug: string, completed: number): SequenceProgressSummary => ({
  slug, title: slug, total: 5, started: 5, completed, updatedAt: '2026-11-30T00:00:00Z',
});
beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('UnitProgressOverview', () => {
  it('only shows a percentage when every linked sequence has confirmed progress', () => {
    mock.overview.mockReturnValue({ isSuccess: true, data: { items: [row('a', 5), row('b', 2)] } });
    renderWithProviders(<UnitProgressOverview sequences={[seq('a'), seq('b'), seq('a'), seq('empty', 0)]} />);
    const progress = screen.getByRole('progressbar');
    expect(progress).toHaveAttribute('aria-valuenow', '1');
    expect(progress).toHaveAttribute('aria-valuemax', '2');
    expect(screen.getByText('50%')).toBeVisible();
    expect(mock.overview).toHaveBeenCalledWith(100);
  });

  it('shows confirmed counts without presenting unknown rows as zero progress', () => {
    mock.overview.mockReturnValue({ isSuccess: true, data: { items: [row('a', 5), row('other', 5)] } });
    renderWithProviders(<UnitProgressOverview sequences={[seq('a'), seq('b')]} />);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByText(i18n.t('unitProgress.confirmed', { completed: 1, total: 2 }))).toBeVisible();
    expect(screen.getByText(i18n.t('unitProgress.partial', { known: 1, total: 2 }))).toBeVisible();
  });

  it('does not imply zero progress when the overview is unavailable', () => {
    mock.overview.mockReturnValue({ isSuccess: false });
    renderWithProviders(<UnitProgressOverview sequences={[seq('a')]} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('does not count a stale sequence total as confirmed coverage', () => {
    mock.overview.mockReturnValue({ isSuccess: true, data: { items: [row('a', 5)] } });
    renderWithProviders(<UnitProgressOverview sequences={[seq('a', 6)]} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});

describe('optional review suggestion', () => {
  const reviewHref = '/modules/language-study?course=course&unit=unit#module-practice';
  it('suggests optional review only after all published sequences are confirmed complete', () => {
    mock.overview.mockReturnValue({ isSuccess: true, data: { items: [row('a', 5), row('b', 5)] } });
    renderWithProviders(<UnitProgressOverview sequences={[seq('a'), seq('b')]} reviewHref={reviewHref} />);
    expect(screen.getByText(i18n.t('unitProgress.reviewSuggestion'))).toBeVisible();
    expect(screen.getByRole('link', { name: i18n.t('studyModules.guidedAssessment') })).toHaveAttribute('href', reviewHref);
  });
  it('does not recommend review when progress is incomplete', () => {
    mock.overview.mockReturnValue({ isSuccess: true, data: { items: [row('a', 4), row('b', 5)] } });
    renderWithProviders(<UnitProgressOverview sequences={[seq('a'), seq('b')]} reviewHref={reviewHref} />);
    expect(screen.queryByRole('link', { name: i18n.t('studyModules.guidedAssessment') })).not.toBeInTheDocument();
  });
  it('does not mistake missing progress for completion', () => {
    mock.overview.mockReturnValue({ isSuccess: true, data: { items: [row('a', 5)] } });
    renderWithProviders(<UnitProgressOverview sequences={[seq('a'), seq('b')]} reviewHref={reviewHref} />);
    expect(screen.queryByRole('link', { name: i18n.t('studyModules.guidedAssessment') })).not.toBeInTheDocument();
  });
  it('preserves the old presentation when there is no linked review', () => {
    mock.overview.mockReturnValue({ isSuccess: true, data: { items: [row('a', 5)] } });
    renderWithProviders(<UnitProgressOverview sequences={[seq('a')]} />);
    expect(screen.queryByRole('link', { name: i18n.t('studyModules.guidedAssessment') })).not.toBeInTheDocument();
  });
});
