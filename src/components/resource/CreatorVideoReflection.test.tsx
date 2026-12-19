import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { CreatorVideoReflection } from '@/components/resource/CreatorVideoReflection';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';
import { renderWithProviders } from '@/shared/test/renderWithProviders';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/get_public_video_study_reflection_v1`;
const reflection = {
  guiding_question: 'What did you learn?', practice_activity: 'Try an example', editorial_playlists: [],
};

describe('video study reflection', () => {
  it('renders the standalone reflection without requiring an editorial sequence', async () => {
    server.use(http.post(endpoint, async ({ request }) => {
      expect(request.headers.get('content-profile')).toBe('facodi');
      expect(await request.json()).toEqual({ p_youtube_id: 'abcdefghijk' });
      return HttpResponse.json([reflection]);
    }));
    renderWithProviders(<CreatorVideoReflection youtubeId="abcdefghijk" />);
    expect(await screen.findByText('What did you learn?')).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('offers recovery when the reflection payload is invalid instead of treating it as absent', async () => {
    server.use(http.post(endpoint, () => HttpResponse.json([{ ...reflection, guiding_question: 42 }])));
    renderWithProviders(<CreatorVideoReflection youtubeId="abcdefghijk" />);
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.queryByText('What did you learn?')).not.toBeInTheDocument();

    server.use(http.post(endpoint, () => HttpResponse.json([{
      ...reflection, editorial_playlists: [{ playlist_slug: 'study-sequence', playlist_title: 'Study sequence' }],
    }])));
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByRole('link', { name: 'Study sequence' })).toHaveAttribute('href', '/sequences/study-sequence');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
