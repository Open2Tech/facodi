import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useUnit } from '@/features/courses/queries/useCourses';
import { useUnitSequences } from '@/features/sequences/useSequences';
import { getEnv } from '@/shared/config/env';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { server } from '@/shared/test/mswServer';

const base = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
const sequence = {
  playlist_id: 'p1', playlist_slug: 'a', playlist_title: 'Sequence A', playlist_description: '',
  language: 'pt', item_count: 1, unit_codes: [], cover_youtube_id: null,
};
const unitResponse = {
  id: 'c1', slug: 'course', title: 'Course',
  outline: [{ id: 'u1', slug: 'unit' }],
  selected: [{ id: 'u1', slug: 'unit', learning_objects: null }],
};

function UnitQueries() {
  const unit = useUnit('course', 'unit');
  const sequences = useUnitSequences('course', 'unit');
  return <>
    {unit.isPending && <p>Unit loading</p>}
    {sequences.isError && <p>Sequence error</p>}
    {sequences.data?.map(item => <p key={item.id}>{item.title}</p>)}
  </>;
}

describe('unit sequence loading', () => {
  it('shares the in-flight unit request and loads sequences directly by its public ID', async () => {
    let unitRequests = 0;
    let sequenceRequests = 0;
    let releaseUnit!: () => void;
    const unitGate = new Promise<void>(resolve => { releaseUnit = resolve; });
    server.use(
      http.get(`${base}/courses`, async () => { unitRequests++; await unitGate; return HttpResponse.json(unitResponse); }),
      http.post(`${base}/rpc/list_public_editorial_sequences_v2`, async ({ request }) => {
        sequenceRequests++;
        expect(await request.json()).toEqual({ p_unit_id: 'u1' });
        return HttpResponse.json([sequence]);
      }),
      http.post(`${base}/rpc/list_public_editorial_sequences_for_unit_path_v1`, () => { throw new Error('Path wrapper must not run'); }),
    );
    const { unmount } = renderWithProviders(<UnitQueries />);
    try {
      expect(screen.getByText('Unit loading')).toBeVisible();
      expect(sequenceRequests).toBe(0);
      releaseUnit();
      expect(await screen.findByText('Sequence A')).toBeVisible();
      expect(unitRequests).toBe(1);
      expect(sequenceRequests).toBe(1);
    } finally {
      releaseUnit();
      unmount();
    }
  });

  it('does not read sequence data for an unknown or inaccessible unit', async () => {
    let sequenceRequests = 0;
    server.use(
      http.get(`${base}/courses`, () => HttpResponse.json(null)),
      http.post(`${base}/rpc/list_public_editorial_sequences_v2`, () => {
        sequenceRequests++;
        return HttpResponse.json([]);
      }),
    );
    renderWithProviders(<UnitQueries />);
    await waitFor(() => expect(screen.queryByText('Unit loading')).not.toBeInTheDocument());
    expect(sequenceRequests).toBe(0);
  });

  it('surfaces permission failures instead of falling back', async () => {
    let pathRequests = 0;
    server.use(
      http.get(`${base}/courses`, () => HttpResponse.json(unitResponse)),
      http.post(`${base}/rpc/list_public_editorial_sequences_v2`, () =>
        HttpResponse.json({ code: '42501', message: 'Permission denied' }, { status: 403 })),
      http.post(`${base}/rpc/list_public_editorial_sequences_for_unit_path_v1`, () => {
        pathRequests++;
        return HttpResponse.json([]);
      }),
    );
    renderWithProviders(<UnitQueries />);
    expect(await screen.findByText('Sequence error')).toBeVisible();
    expect(pathRequests).toBe(0);
  });
});
