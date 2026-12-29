import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { getCourseLearningAssets } from './courseLearningAssets.api';

const endpoint = getEnv().VITE_SUPABASE_URL + '/rest/v1';
const child = { id: 'v1', slug: 'video', title: 'Video', description: null, source_url: null, object_type: 'video', youtube_video_id: 'abcdefghijk', duration_seconds: 60 };

describe('getCourseLearningAssets', () => {
  it('reads every parent in one RPC and preserves deduplication, order and UC associations', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(endpoint + '/rpc/list_course_learning_assets_v2', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json([{ ...child, links: [
          { parent_object_id: 'unit-20', position: 1 },
          { parent_object_id: 'unit-0', position: 2 },
        ] }]);
      }),
      http.get(endpoint + '/learning_object_relations', () => { throw new Error('Per-batch relation reads are unnecessary'); }),
    );
    const units = Array.from({ length: 21 }, (_, i) => ({ learningObjectId: 'unit-' + i, title: 'UC ' + i }));
    const result = await getCourseLearningAssets(null, units);
    expect(bodies).toEqual([{ p_parent_ids: units.map(unit => unit.learningObjectId) }]);
    expect(result.videos).toHaveLength(1);
    expect(result.videos[0]).toMatchObject({ id: 'v1', unitIds: ['unit-0', 'unit-20'], unitTitles: ['UC 0', 'UC 20'], metadata: { youtube_video_id: 'abcdefghijk', duration_seconds: 60 } });
    expect(result.guides).toEqual([]);
  });

  it('surfaces RPC failures instead of rendering a partial course', async () => {
    server.use(http.post(endpoint + '/rpc/list_course_learning_assets_v2', () => HttpResponse.json({ message: 'canceling statement due to statement timeout', code: '57014' }, { status: 500 })));
    await expect(getCourseLearningAssets('course', [])).rejects.toMatchObject({ code: '57014', status: 500 });
  });

  it('features approved unit-trail videos by curated position without repeats', async () => {
    const video = (id: string) => ({ ...child, id, slug: id, channel_name: 'Canal ' + id });
    server.use(http.post(endpoint + '/rpc/list_course_learning_assets_v2', () => {
      return HttpResponse.json([
        { ...video('c'), links: [{ parent_object_id: 'course', position: 0, review_status: 'approved' }] },
        { ...video('p'), links: [{ parent_object_id: 'unit-a', position: 0, review_status: 'pending' }] },
        { ...video('b'), links: [{ parent_object_id: 'unit-b', position: 2, review_status: 'approved' }] },
        { ...video('a'), links: [
          { parent_object_id: 'unit-b', position: 3, review_status: 'approved' },
          { parent_object_id: 'unit-a', position: 1, review_status: 'approved' },
        ] },
      ]);
    }));
    const result = await getCourseLearningAssets('course', [{ learningObjectId: 'unit-a', title: 'A' }, { learningObjectId: 'unit-b', title: 'B' }]);
    expect(result.featured.map(video => video.id)).toEqual(['a', 'b']);
    expect(result.featured[0].metadata).toMatchObject({ youtube_video_id: 'abcdefghijk', channel_name: 'Canal a' });
  });

  it('does not request data without parents', async () => {
    expect(await getCourseLearningAssets(null, [])).toEqual({ videos: [], playlists: [], references: [], guides: [], featured: [] });
  });
});
