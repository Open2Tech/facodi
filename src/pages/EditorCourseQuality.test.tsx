import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import EditorCourseQuality from './EditorCourseQuality';

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'editor', is_anonymous: false }, role: 'editor', loading: false }),
}));

const rest = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
const objectId = '11111111-1111-4111-8111-111111111111';

describe('editor course quality', () => {
  it('renders the review queue in the active locale and records a decision', async () => {
    await i18n.changeLanguage('en');
    let recorded: unknown;
    server.use(
      http.post(`${rest}/rpc/list_editor_course_review_queue_v1`, () => HttpResponse.json([{
        issue_key: 'k1', issue_kind: 'study_module', priority: 1, target_object_id: objectId,
        item_title: 'Accounting basics', school_year: 2, verification_scope: null, description: null,
        latest_editorial_decision: null, latest_editorial_note: null, last_reviewed_at: null, teacher_approved: false,
      }])),
      http.post(`${rest}/rpc/get_editor_ifes_course_quality_v1`, () => HttpResponse.json([{
        course_code: 'IFES-CAR-ADM-INT-2026', curriculum_units: 10, editorial_reviews_pending: 1,
        recorded_editorial_decisions: 0, source_pages_recheck: 0, curricular_discrepancies_open: 0,
      }])),
      http.get(`${rest}/learning_objects`, () => HttpResponse.json([])),
      http.post(`${rest}/rpc/record_editor_course_review_v1`, async ({ request }) => {
        recorded = await request.json();
        return HttpResponse.json('22222222-2222-4222-8222-222222222222');
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<EditorCourseQuality />);

    expect(await screen.findByText('Accounting basics')).toBeInTheDocument();
    expect(screen.getByText(/Practical guide · Year 2 · Pending/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: i18n.t('ifesQuality.title') })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: i18n.t('ifesQuality.review') }));
    const dialog = await screen.findByRole('alertdialog');
    await user.type(within(dialog).getByRole('textbox'), 'Checked the official syllabus.');
    await user.click(within(dialog).getByRole('button', { name: i18n.t('ifesQuality.dialog.confirm') }));

    await vi.waitFor(() => expect(recorded).toMatchObject({ p_issue_key: 'k1', p_decision: 'revision_required' }));
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});
