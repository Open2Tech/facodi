import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { getCourseLearningAssets } from './courseLearningAssets.api';

const endpoint = getEnv().VITE_SUPABASE_URL + '/rest/v1';
const child = { id: 'v1', slug: 'video', title: 'Video', description: null, source_url: null, object_type: 'video', youtube_video_id: 'abcdefghijk', duration_seconds: 60 };

describe('getCourseLearningAssets', () => {
  it('embeds public children per parent batch and preserves deduplication, order and UC associations', async () => {
    let requests = 0;
    server.use(
      http.get(endpoint + '/learning_object_relations', ({ request }) => {
        requests++;
        const params = new URL(request.url).searchParams;
        expect(params.get('select')).toContain('child:learning_objects!learning_object_relations_child_object_id_fkey(');
        expect(params.get('select')).not.toContain('!inner');
        expect(params.get('child.published')).toBe('eq.true');
        expect(params.get('child.status')).toBe('in.(active,published)');
        expect(params.get('child.object_type')).toBe('in.(video,playlist,external_resource,document)');
        expect(params.get('relation_type')).toBe('eq.contains');
        expect(params.get('limit')).toBe('1000');
        expect(params.get('order')).toBe('position.asc.nullslast');
        if (params.get('parent_object_id')?.includes('unit-0,')) return HttpResponse.json([
          { parent_object_id: 'unit-0', child_object_id: 'hidden', position: 0, child: null },
          { parent_object_id: 'unit-0', child_object_id: 'v1', position: 2, child },
        ]);
        return HttpResponse.json([{ parent_object_id: 'unit-20', child_object_id: 'v1', position: 1, child }]);
      }),
      http.get(endpoint + '/learning_objects', () => { throw new Error('Separate object request is unnecessary'); }),
    );
    const units = Array.from({ length: 21 }, (_, i) => ({ learningObjectId: 'unit-' + i, title: 'UC ' + i }));
    const result = await getCourseLearningAssets(null, units);
    expect(requests).toBe(2);
    expect(result.videos).toHaveLength(1);
    expect(result.videos[0]).toMatchObject({ id: 'v1', unitIds: ['unit-0', 'unit-20'], unitTitles: ['UC 0', 'UC 20'], metadata: { youtube_video_id: 'abcdefghijk', duration_seconds: 60 } });
    expect(result.guides).toEqual([]);
  });

  it('does not request data without parents', async () => {
    expect(await getCourseLearningAssets(null, [])).toEqual({ videos: [], playlists: [], references: [], guides: [] });
  });
});
