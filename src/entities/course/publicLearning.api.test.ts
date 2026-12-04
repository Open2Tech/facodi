import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { publicLearningRows } from './publicLearning.api';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/get_public_course_creator_video_study_v1`;

describe('typed learning RPC reads', () => {
  it('validates educational rows and forwards cancellation to the actual request', async () => {
    const controller = new AbortController();
    let requested: () => void;
    const started = new Promise<void>(resolve => { requested = resolve; });
    let release: () => void;
    const blocked = new Promise<void>(resolve => { release = resolve; });
    server.use(http.post(endpoint, async ({ request }) => {
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      expect(await request.json()).toEqual({ p_youtube_id: 'abcdefghijk' });
      requested();
      await blocked;
      return HttpResponse.json([{ video_id: 'abcdefghijk' }]);
    }));
    const pending = publicLearningRows('get_public_course_creator_video_study_v1',
      { p_youtube_id: 'abcdefghijk' }, z.object({ video_id: z.string() }), controller.signal);
    await started;
    controller.abort();
    await expect(pending).rejects.toThrow();
    release();
    server.use(http.post(endpoint, () => HttpResponse.json([{ video_id: 123 }])));
    await expect(publicLearningRows('get_public_course_creator_video_study_v1',
      { p_youtube_id: 'abcdefghijk' }, z.object({ video_id: z.string() }))).rejects.toThrow();
  });
});
