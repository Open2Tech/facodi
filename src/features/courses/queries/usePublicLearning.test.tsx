import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { useCreatorLearning } from '@/features/courses/queries/usePublicLearning';

function Reflection({ kind, youtubeId }: { kind: string; youtubeId: string | null }) {
  const { video } = useCreatorLearning(kind, 'ordinary-resource', youtubeId);
  if (video.isError) return <p role="alert">Reflection unavailable</p>;
  return <p role="status">{video.data?.[0]?.guiding_question ?? 'No reflection'}</p>;
}

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/get_public_course_creator_video_study_v1`;
const reflection = {
  video_id: 'abcdefghijk', video_title: 'Example', study_topic_slug: 'example',
  guiding_question: 'What did you learn?', practice_activity: 'Try an example',
  syllabus_links: [], editorial_playlists: [], teacher_approved: false,
};

describe('creator learning query boundary', () => {
  it.each([
    ['video', null],
    ['document', 'abcdefghijk'],
  ])('does not read a video reflection for %s with identifier %s', async (kind, youtubeId) => {
    const request = vi.fn();
    server.use(http.post(endpoint, () => {
      request();
      return HttpResponse.json([reflection]);
    }));
    renderWithProviders(<Reflection kind={kind} youtubeId={youtubeId} />);
    expect(screen.getByRole('status')).toHaveTextContent('No reflection');
    expect(request).not.toHaveBeenCalled();
  });

  it('reads the required identifier and rejects malformed educational data', async () => {
    server.use(http.post(endpoint, async ({ request }) => {
      expect(request.headers.get('content-profile')).toBe('facodi');
      expect(await request.json()).toEqual({ p_youtube_id: 'abcdefghijk' });
      return HttpResponse.json([reflection]);
    }));
    const { unmount } = renderWithProviders(<Reflection kind="video" youtubeId="abcdefghijk" />);
    expect(await screen.findByText('What did you learn?')).toBeVisible();
    unmount();
    server.use(http.post(endpoint, () => HttpResponse.json([{ ...reflection, guiding_question: 42 }])));
    renderWithProviders(<Reflection kind="video" youtubeId="abcdefghijk" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Reflection unavailable');
    expect(screen.queryByText('What did you learn?')).not.toBeInTheDocument();
  });
});
