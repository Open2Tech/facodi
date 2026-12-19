import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { listCultureSequences, completeSequenceDirectory, listSequenceDirectoryPage, listSequenceSummaries, listPublishedSequenceSummaries, listSchoolStarterRecommendations, getSequence, listMySequences, listMyCompletions, listMyCompletedSequencesForVideo, listSequences, listSequencesForUnit, listSequencesForVideo, saveProgress } from '@/entities/sequence/sequence.api';
import { completionPercent, filterSequences, nextItem, sequenceStudyDuration, validLessonDuration, type SequenceItem, type SequenceSummary, type VideoProgress } from '@/entities/sequence/sequence';

const base = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
const progressRow = { video_id: 'v1', completed_at: '2026-11-14T10:00:00Z', last_position_seconds: 0, updated_at: '2026-11-14T10:00:00Z' };
const item = (videoId: string): SequenceItem => ({
  position: 1, videoId, slug: null, youtubeId: null, title: videoId, channel: null, language: null, youtubeUrl: null, thumbnail: null, metadataVerified: true,
});

describe('FACODI editorial sequences', () => {
  it('reads all private completions beyond the server row limit without changing owner scope', async () => {
    const offsets: number[] = [];
    server.use(http.get(`${base}/editorial_playlist_progress`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      const from = Number(params.get('offset'));
      offsets.push(from);
      expect(params.get('user_id')).toBe('eq.user-a');
      expect(params.get('completed_at')).toBe('not.is.null');
      expect(params.get('order')).toBe('completed_at.asc,playlist_id.asc,video_id.asc');
      return HttpResponse.json(Array.from({ length: from < 1000 ? 500 : 1 }, (_, index) => ({
        playlist_id: 'playlist', video_id: `video-${from + index}`, completed_at: '2026-12-04T10:00:00Z',
      })));
    }));
    const result = await listMyCompletions('user-a');
    expect(result).toHaveLength(1001);
    expect(result[result.length - 1]?.videoId).toBe('video-1000');
    expect(offsets).toEqual([0, 500, 1000]);
  });

  it('searches visible sequence text and unit codes without accents and groups regional languages', () => {
    const sequences: SequenceSummary[] = [
      { id: 'p1', slug: 'analise', title: 'Análise de dados', description: '<p>Estatística exploratória</p>', language: 'pt-BR', itemCount: 8, unitCodes: ['19411021'], cover: null },
      { id: 'p2', slug: 'data', title: 'Data methods', description: '', language: 'en', itemCount: 4, unitCodes: ['DATA101'], cover: null },
    ];
    expect(filterSequences(sequences, 'analise', 'pt')).toEqual([sequences[0]]);
    expect(filterSequences(sequences, 'estatistica', '')).toEqual([sequences[0]]);
    expect(filterSequences(sequences, '19411021', '')).toEqual([sequences[0]]);
    expect(filterSequences(sequences, '', 'en')).toEqual([sequences[1]]);
  });

  it('maps the sequences containing a video and the learner\'s completed ones', async () => {
    let progressQuery: URLSearchParams | null = null;
    server.use(
      http.post(`${base}/rpc/list_public_sequences_for_video_v1`, async ({ request }) => {
        expect(await request.json()).toEqual({ p_video_id: 'v1' });
        return HttpResponse.json([{ playlist_id: 'p1', playlist_slug: 'a', playlist_title: 'A', lesson_position: 3, item_count: 8 }]);
      }),
      http.get(`${base}/editorial_playlist_progress`, ({ request }) => {
        progressQuery = new URL(request.url).searchParams;
        return HttpResponse.json([{ playlist_id: 'p1' }]);
      }),
    );
    expect(await listSequencesForVideo('v1')).toEqual([{ id: 'p1', slug: 'a', title: 'A', position: 3, total: 8 }]);
    expect(await listMyCompletedSequencesForVideo('u1', 'v1')).toEqual(new Set(['p1']));
    expect(progressQuery!.get('user_id')).toBe('eq.u1');
    expect(progressQuery!.get('video_id')).toBe('eq.v1');
    expect(progressQuery!.get('completed_at')).toBe('not.is.null');
  });

  it('lists one row per sequence with a lightweight cover and the unit filter only when asked', async () => {
    const bodies: unknown[] = [];
    server.use(http.post(`${base}/rpc/list_public_editorial_sequences_v1`, async ({ request }) => {
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      bodies.push(await request.json());
      return HttpResponse.json([
        { playlist_id: 'p1', playlist_slug: 'a', playlist_title: 'A', playlist_description: null, language: 'pt', item_count: 3, unit_codes: ['U1', 'U2'], cover_youtube_id: 'abcdefghijk' },
        { playlist_id: 'p2', playlist_slug: 'b', playlist_title: 'B', playlist_description: 'D', language: '', item_count: 0, unit_codes: null, cover_youtube_id: null },
      ]);
    }));
    expect(await listSequences(null)).toEqual([
      { id: 'p1', slug: 'a', title: 'A', description: '', language: 'pt', itemCount: 3, unitCodes: ['U1', 'U2'], cover: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg' },
      { id: 'p2', slug: 'b', title: 'B', description: 'D', language: null, itemCount: 0, unitCodes: [], cover: null },
    ]);
    await listSequences('U1');
    expect(bodies).toEqual([{}, { p_unit_code: 'U1' }]);
  });

  it('requests the exact curricular unit without relying on its optional code', async () => {
    server.use(http.post(`${base}/rpc/list_public_editorial_sequences_v2`, async ({ request }) => {
      expect(await request.json()).toEqual({ p_unit_id: 'unit-uuid' });
      return HttpResponse.json([]);
    }));
    expect(await listSequencesForUnit('unit-uuid')).toEqual([]);
  });

  it('rejects outdated lesson metadata instead of issuing extra reads', async () => {
    let extraRequests = 0;
    server.use(
      http.post(`${base}/rpc/get_public_editorial_playlist_v3`, () => HttpResponse.json([{
        playlist_id: 'p1', playlist_slug: 'a', playlist_title: 'A', playlist_description: 'D', language: 'pt', item_count: 2, verified_metadata_count: 2,
        items: [{ position: 1, video_id: 'v1', title: 'One' }],
        curricular_units: [], companion_guide: null,
      }])),
      http.get(`${base}/learning_objects`, () => { extraRequests++; return HttpResponse.json([]); }),
      http.get(`${base}/learning_object_relations`, () => { extraRequests++; return HttpResponse.json([]); }),
    );
    await expect(getSequence('a')).rejects.toThrow('Invalid sequence lesson metadata');
    expect(extraRequests).toBe(0);
  });

  it.each([
    { guide: { slug: 'guide', title: 'Guide', learningGoal: null, guidingQuestions: ['Why?'], activity: 'Map it', deliverable: null, teacherApproved: false }, invalid: false },
    { guide: { slug: 'guide', guidingQuestions: 42 }, invalid: true },
    { guide: null, invalid: false },
  ])('loads reviewed lessons even when the one RPC has no usable guide ($guide)', async ({ guide, invalid }) => {
    let extraRequests = 0;
    server.use(
      http.post(`${base}/rpc/get_public_editorial_playlist_v3`, () => HttpResponse.json([{
        playlist_id: 'p1', playlist_slug: 'a', playlist_title: 'A', playlist_description: '', language: 'pt', item_count: 2, verified_metadata_count: 2,
        items: [{ position: 1, video_id: 'v1', title: 'One', slug: 'one', activity: 'Read and reflect.', duration_seconds: 420 }, { position: 2, video_id: 'v2', title: 'Two', slug: 'two', activity: null }, { position: 3, title: 'No id' }],
        curricular_units: [{ unit_code: 'U1', unit_slug: 'u1', unit_title: 'Unit', course_code: 'C', course_slug: 'c' }, { unit_code: 'broken' }],
        companion_guide: guide,
      }])),
      http.post(`${base}/rpc/get_public_editorial_playlist_study_guide_v1`, () => { extraRequests++; return HttpResponse.json([]); }),
      http.get(`${base}/learning_objects`, () => { extraRequests++; return HttpResponse.json([]); }),
      http.get(`${base}/learning_object_relations`, () => { extraRequests++; return HttpResponse.json([]); }),
    );
    const sequence = await getSequence('a');
    expect(sequence?.items.map(lesson => [lesson.slug, lesson.activity])).toEqual([['one', 'Read and reflect.'], ['two', null]]);
    expect(sequence?.items.map(lesson => lesson.durationSeconds)).toEqual([420, null]);
    expect(sequence?.units).toHaveLength(1);
    expect(sequence?.companionGuide).toEqual(invalid ? 'invalid' : guide);
    expect(extraRequests).toBe(0);
  });

  it('loads the private recent sequence overview in a single owner-scoped RPC', async () => {
    let extraRequests = 0;
    const items = [{ slug: 'a', title: 'A', total: 3, started: 2, completed: 1, updatedAt: '2026-11-29T10:00:00Z' }];
    server.use(
      http.post(`${base}/rpc/list_my_editorial_sequences_v1`, async ({ request }) => {
        expect(await request.json()).toEqual({ p_user_id: 'u1', p_limit: 4 });
        return HttpResponse.json([{ total: 7, items }]);
      }),
      http.get(`${base}/editorial_playlist_progress`, () => { extraRequests++; return HttpResponse.json([]); }),
      http.get(`${base}/learning_objects`, () => { extraRequests++; return HttpResponse.json([]); }),
      http.post(`${base}/rpc/get_my_editorial_playlist_progress_v1`, () => { extraRequests++; return HttpResponse.json([]); }),
    );
    expect(await listMySequences('u1', 4)).toEqual({ total: 7, items });
    expect(extraRequests).toBe(0);
  });

  it('falls back only when the batch RPC is absent during deployment', async () => {
    server.use(
      http.post(`${base}/rpc/list_my_editorial_sequences_v1`, () => HttpResponse.json({ code: 'PGRST202', message: 'Function not found' }, { status: 404 })),
      http.get(`${base}/editorial_playlist_progress`, () => HttpResponse.json([])),
    );
    expect(await listMySequences('u1', 4)).toEqual({ total: 0, items: [] });
  });

  it('does not fall back after a permission failure', async () => {
    let extraRequests = 0;
    server.use(
      http.post(`${base}/rpc/list_my_editorial_sequences_v1`, () => HttpResponse.json({ code: '42501', message: 'Permission denied' }, { status: 403 })),
      http.get(`${base}/editorial_playlist_progress`, () => { extraRequests++; return HttpResponse.json([]); }),
    );
    await expect(listMySequences('u1', 4)).rejects.toThrow();
    expect(extraRequests).toBe(0);
  });

  it('updates existing progress without rewriting the key columns', async () => {
    server.use(
      http.patch(`${base}/editorial_playlist_progress`, async ({ request }) => {
        const body = await request.json() as Record<string, unknown>;
        expect(Object.keys(body)).toEqual(['completed_at']);
        expect(new URL(request.url).searchParams.get('user_id')).toBe('eq.u1');
        return HttpResponse.json([progressRow]);
      }),
      http.post(`${base}/editorial_playlist_progress`, () => { throw new Error('should not insert'); }),
    );
    expect(await saveProgress('u1', 'p1', 'v1', { completed: true })).toMatchObject({ videoId: 'v1', completedAt: progressRow.completed_at });
  });

  it('inserts the owner row when no progress exists yet, clamping the position', async () => {
    server.use(
      http.patch(`${base}/editorial_playlist_progress`, () => HttpResponse.json([])),
      http.post(`${base}/editorial_playlist_progress`, async ({ request }) => {
        const [sent] = [await request.json()].flat() as Record<string, unknown>[];
        expect(sent).toEqual({ user_id: 'u1', playlist_id: 'p1', video_id: 'v1', last_position_seconds: 0 });
        return HttpResponse.json([{ ...progressRow, completed_at: null }], { status: 201 });
      }),
    );
    expect(await saveProgress('u1', 'p1', 'v1', { position: -5 })).toMatchObject({ completedAt: null });
  });

  it('resumes at the first unfinished lesson and only reports 100% when everything is done', () => {
    const items = [item('a'), item('b'), item('c')];
    const progress = new Map<string, VideoProgress>([['a', { videoId: 'a', completedAt: 'x', lastPosition: 0, updatedAt: 'x' }]]);
    expect(nextItem(items, progress)?.videoId).toBe('b');
    expect(nextItem(items, new Map(items.map(lesson => [lesson.videoId, { videoId: lesson.videoId, completedAt: 'x', lastPosition: 0, updatedAt: 'x' }])))?.videoId).toBe('a');
    expect(completionPercent(199, 200)).toBe(99);
    expect(completionPercent(2, 2)).toBe(100);
    expect(completionPercent(0, 0)).toBe(0);
  });
});

describe('sequence study duration', () => {
  it('reports only known totals and excludes completed lessons from remaining time', () => {
    const items = [{ ...item('a'), durationSeconds: 100 }, { ...item('b'), durationSeconds: 200 }, item('c')];
    const progress = new Map<string, VideoProgress>([
      ['a', { videoId: 'a', completedAt: 'x', lastPosition: 0, updatedAt: 'x' }],
      ['b', { videoId: 'b', completedAt: null, lastPosition: 50, updatedAt: 'x' }],
    ]);
    expect(sequenceStudyDuration(items, progress)).toEqual({ totalSeconds: 300, remainingSeconds: 150, knownLessons: 2, unknownRemaining: 1, remainingLessons: 2 });
  });
  it('clamps stored positions and does not invent unknown durations', () => {
    expect([0, -1, null, '120', Infinity, 1.5].map(validLessonDuration)).toEqual([null,null,null,null,null,null]);
    const items = [{ ...item('a'), durationSeconds: 100 }, item('b')];
    const progress = new Map<string, VideoProgress>([['a', { videoId: 'a', completedAt: null, lastPosition: 300, updatedAt: 'x' }]]);
    expect(sequenceStudyDuration(items, progress)).toMatchObject({ remainingSeconds: 0, unknownRemaining: 1, remainingLessons: 2 });
  });
});


describe('bounded sequence catalogue', () => {
  const fixture = (n: number) => ({ playlist_id: 'p'+n, playlist_slug: 's'+n, playlist_title: 'Title '+n, playlist_description: null, language: 'pt', unit_codes: ['UC'+n] });
  it('continues the directory without reloading the initial page and searches all entries', async () => {
    const calls: unknown[] = [];
    server.use(http.post(`${base}/rpc/list_public_editorial_sequence_directory_page_v1`, async ({request}) => {
      const body = await request.json() as {p_after_id?: string};
      calls.push(body);
      return HttpResponse.json(body.p_after_id ? [fixture(51)] : Array.from({length:50},(_,i)=>fixture(i+1)));
    }));
    const first = await listSequenceDirectoryPage();
    const all = await completeSequenceDirectory(first);
    expect(all).toHaveLength(51);
    expect(filterSequences(all, 'UC51', 'pt')).toEqual([all[50]]);
    expect(calls).toEqual([{p_limit:50},{p_limit:200,p_after_id:'p50',p_after_title:'Title 50'}]);
  });
  it('rejects repeated directory rows rather than returning an incomplete index', async () => {
    const first = Array.from({length:50},(_,i)=>({id:'p'+(i+1),slug:'s'+(i+1),title:'Title '+(i+1),description:'',language:'pt',unitCodes:[]}));
    server.use(http.post(`${base}/rpc/list_public_editorial_sequence_directory_page_v1`,()=>HttpResponse.json([fixture(50)])));
    await expect(completeSequenceDirectory(first)).rejects.toThrow('Repeated sequence directory cursor');
  });
  it('fetches only requested visible summaries and preserves directory order', async () => {
    server.use(http.post(`${base}/rpc/get_public_editorial_sequence_summaries_v1`,async ({request})=>{
      expect(await request.json()).toEqual({p_ids:['p2','p1']});
      return HttpResponse.json([fixture(1),fixture(2)].map(row=>({...row,item_count:3,cover_youtube_id:'abcdefghijk'})));
    }));
    expect((await listSequenceSummaries(['p2','p1'])).map(row=>row.id)).toEqual(['p2','p1']);
  });
  it('fails closed when a sequence disappears from the requested summaries', async () => {
    server.use(http.post(`${base}/rpc/get_public_editorial_sequence_summaries_v1`,()=>HttpResponse.json([])));
    await expect(listSequenceSummaries(['p1'])).rejects.toThrow('Sequence directory changed');
  });
  it('loads published completion summaries in bounded batches and skips unavailable sequences', async () => {
    const requests: string[][] = [];
    server.use(http.post(`${base}/rpc/get_public_editorial_sequence_summaries_v1`, async ({ request }) => {
      const { p_ids } = await request.json() as { p_ids: string[] };
      requests.push(p_ids);
      return HttpResponse.json(p_ids.filter(id => id !== 'unavailable').map(id => ({
        playlist_id: id, playlist_slug: id, playlist_title: id, playlist_description: null,
        language: 'pt', item_count: 2, unit_codes: [], cover_youtube_id: null,
      })));
    }));
    const ids = [...Array.from({ length: 26 }, (_, index) => `p${index + 1}`), 'p1', 'unavailable'];
    const result = await listPublishedSequenceSummaries(ids);
    expect(requests).toEqual([
      Array.from({ length: 25 }, (_, index) => `p${index + 1}`),
      ['p26', 'unavailable'],
    ]);
    expect(result.map(row => row.id)).toEqual(Array.from({ length: 26 }, (_, index) => `p${index + 1}`));
  });
  it('loads public school recommendations from relations and hydrates unique published sequences', async () => {
    server.use(
      http.get(`${base}/learning_object_relations`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get('select')).toBe('child_object_id,position,metadata');
        expect(params.get('relation_type')).toBe('eq.recommended_for');
        expect(params.get('created_by_mechanism')).toBe('eq.facodi_school_starter_curation_v1');
        expect(params.get('metadata')).toBe('cs.{"recommendation_set":"facodi_school_starter_v1"}');
        return HttpResponse.json([
          {
            child_object_id: 'p1', position: 1,
            metadata: { recommendation_set: 'facodi_school_starter_v1', country: 'PT', group_key: 'math', school_year: 10, editorial_scope: 'supplementary_study_not_curriculum_mapping' },
          },
          {
            child_object_id: 'p1', position: 1,
            metadata: { recommendation_set: 'facodi_school_starter_v1', country: 'BR', group_key: 'math', school_year: null, editorial_scope: 'supplementary_study_not_curriculum_mapping' },
          },
        ]);
      }),
      http.post(`${base}/rpc/get_public_editorial_sequence_summaries_v1`, async ({ request }) => {
        expect(await request.json()).toEqual({ p_ids: ['p1'] });
        return HttpResponse.json([{
          playlist_id: 'p1', playlist_slug: 'math', playlist_title: 'Math',
          playlist_description: null, language: 'pt', item_count: 4, unit_codes: [], cover_youtube_id: null,
        }]);
      }),
    );
    expect(await listSchoolStarterRecommendations()).toEqual([
      {
        id: 'p1', slug: 'math', title: 'Math', description: '', language: 'pt',
        itemCount: 4, unitCodes: [], cover: null, country: 'PT', groupKey: 'math',
        schoolYear: 10, position: 1,
      },
      {
        id: 'p1', slug: 'math', title: 'Math', description: '', language: 'pt',
        itemCount: 4, unitCodes: [], cover: null, country: 'BR', groupKey: 'math',
        schoolYear: null, position: 1,
      },
    ]);
  });
});

describe('culture sequence reads', () => {
  it('only queries published cultural IDs and skips hydration when there are none', async () => {
    let calls = 0;
    server.use(http.get(`${base}/learning_objects`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('select')).toBe('id');
      expect(params.get('slug')).toBe('like.cultura-percurso-%');
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('status')).toBe('eq.active');
      expect(params.get('object_type')).toBe('eq.playlist');
      return HttpResponse.json([]);
    }), http.post(`${base}/rpc/get_public_editorial_sequence_summaries_v1`, () => {
      calls++; return HttpResponse.json([]);
    }), http.post(`${base}/rpc/list_public_editorial_sequences_v1`, () => {
      calls++; return HttpResponse.json([]);
    }));
    expect(await listCultureSequences()).toEqual([]);
    expect(calls).toBe(0);
  });
  it('hydrates only cultural IDs with the existing bounded summary RPC', async () => {
    server.use(http.get(`${base}/learning_objects`, () => HttpResponse.json([{id:'culture-a'}])),
      http.post(`${base}/rpc/get_public_editorial_sequence_summaries_v1`, async ({request}) => {
        expect(await request.json()).toEqual({p_ids:['culture-a']});
        return HttpResponse.json([{playlist_id:'culture-a',playlist_slug:'cultura-percurso-arte',playlist_title:'Arte',
          playlist_description:null,language:'pt',item_count:3,unit_codes:[],cover_youtube_id:null}]);
      }));
    expect(await listCultureSequences()).toEqual([{id:'culture-a',slug:'cultura-percurso-arte',title:'Arte',
      description:'',language:'pt',itemCount:3,unitCodes:[],cover:null}]);
  });
});
