import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { CulturePathReview } from './CulturePathReview';

const mocks = vi.hoisted(() => ({ list: vi.fn(), decide: vi.fn() }));
vi.mock('@/entities/course/culturePath.api', async importOriginal => ({
  ...await importOriginal<typeof import('@/entities/course/culturePath.api')>(),
  listCulturalPathReview: mocks.list, decideCulturalPath: mocks.decide,
}));
const path = {
  id: 'path-a', slug: 'cultura-percurso-test', title: 'Synthetic path',
  description: 'Synthetic description', objectives: ['Observe the composition.'], design: null,
  status: 'draft', published: false, eligible: true, updated_at: '2026-01-01T00:00:00.123456Z',
  members: [{ relation_id: 'rel-a', position: 1, title: 'Synthetic film', source_url: null, activity: 'Observe.', ready: true }],
  snapshot: { id: 'path-a', updated_at: '2026-01-01T00:00:00.123456Z', member_revisions: ['exact'] },
};
const label = (key: string) => i18n.t(key);
beforeEach(async () => { vi.resetAllMocks(); await i18n.changeLanguage('pt'); });
describe('cultural path review', () => {
  it('does not offer publication when a member is not ready', async () => {
    mocks.list.mockResolvedValue([{ ...path, eligible: false, members: [{ ...path.members[0], ready: false }] }]);
    renderWithProviders(<CulturePathReview reviewerId="editor-a" />);
    await screen.findByText(label('culture.pathReview.blocked'));
    expect(screen.queryByRole('button', { name: label('culture.pathReview.publish') })).not.toBeInTheDocument();
    expect(mocks.decide).not.toHaveBeenCalled();
  });
  it('requires explicit checks and submits the exact unmodified snapshot', async () => {
    mocks.list.mockResolvedValueOnce([path]).mockResolvedValue([{ ...path, eligible:false, published:true, status:'active' }]);
    mocks.decide.mockResolvedValue('receipt');
    renderWithProviders(<CulturePathReview reviewerId="editor-a" />);
    fireEvent.click(await screen.findByRole('button', { name: label('culture.pathReview.publish') }));
    const form = screen.getByRole('form');
    expect(within(form).getByRole('button', { name: label('culture.pathReview.publish') })).toBeDisabled();
    for (const checkbox of within(form).getAllByRole('checkbox')) fireEvent.click(checkbox);
    fireEvent.change(within(form).getByRole('textbox'), { target: { value: 'Synthetic independent editorial decision.' } });
    fireEvent.submit(form);
    await waitFor(() => expect(mocks.decide).toHaveBeenCalledTimes(1));
    expect(mocks.decide).toHaveBeenCalledWith({ pathId:path.id, snapshot:path.snapshot, action:'publish',
      note:'Synthetic independent editorial decision.', review: {order_checked:true,activities_checked:true,scope_checked:true,independent_review_attested:true} });
    await screen.findByText(label('culture.pathReview.completed'));
    expect(mocks.list.mock.calls.length).toBeGreaterThan(1);
  });
  it('requires explicit confirmation and a reason before withdrawal', async () => {
    mocks.list.mockResolvedValueOnce([{...path,eligible:false,published:true,status:'active'}]).mockResolvedValue([{...path,eligible:false,published:false,status:'archived'}]);
    mocks.decide.mockResolvedValue('withdrawal-receipt');
    renderWithProviders(<CulturePathReview reviewerId="editor-a" />);
    fireEvent.click(await screen.findByRole('button', {name:label('culture.pathReview.withdraw')}));
    const form = screen.getByRole('form');
    fireEvent.change(within(form).getByRole('textbox'),{target:{value:'Synthetic independent withdrawal reason.'}});
    expect(within(form).getByRole('button',{name:label('culture.pathReview.withdraw')})).toBeDisabled();
    fireEvent.click(within(form).getByRole('checkbox')); fireEvent.submit(form);
    await waitFor(()=>expect(mocks.decide).toHaveBeenCalledTimes(1));
    expect(mocks.decide).toHaveBeenCalledWith({pathId:path.id,snapshot:path.snapshot,action:'withdraw',confirm:true,note:'Synthetic independent withdrawal reason.'});
  });
});
