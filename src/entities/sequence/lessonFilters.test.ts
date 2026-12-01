import { describe, expect, it } from 'vitest';
import { filterSequenceLessons, type SequenceItem, type VideoProgress } from './sequence';

const item = (id: string, title: string, channel: string | null): SequenceItem => ({
  position: 0, videoId: id, slug: null, youtubeId: null, title, channel, language: 'pt', youtubeUrl: null, thumbnail: null, metadataVerified: true,
});
const items = [item('1', 'Funções', 'Canal Aberto'), item('2', 'Derivadas', 'Matemática'), item('3', 'Função quadrática', null)];
const rows = new Map<string, VideoProgress>([['1', { videoId: '1', completedAt: '2026-01-01', lastPosition: 0, updatedAt: '2026-01-01' }], ['3', { videoId: '3', completedAt: null, lastPosition: 10, updatedAt: '2026-01-01' }]]);
describe('filterSequenceLessons', () => {
  it('matches accents, casing, title and channel across words', () => {
    expect(filterSequenceLessons(items, rows, 'FUNCOES aberto', 'all').map(x => x.index)).toEqual([0]);
    expect(filterSequenceLessons(items, rows, 'matematica', 'all').map(x => x.index)).toEqual([1]);
  });
  it('retains original numbering, distinguishes remaining from completed and keeps source order', () => {
    expect(filterSequenceLessons(items, rows, '', 'remaining').map(x => x.index)).toEqual([1, 2]);
    expect(filterSequenceLessons(items, rows, '', 'completed').map(x => x.index)).toEqual([0]);
    expect(filterSequenceLessons(items, rows, 'derivadas', 'completed')).toEqual([]);
  });
  it('handles empty queries, results and progress', () => {
    expect(filterSequenceLessons(items, new Map(), '  ', 'all').map(x => x.index)).toEqual([0, 1, 2]);
    expect(filterSequenceLessons(items, new Map(), '', 'completed')).toEqual([]);
    expect(filterSequenceLessons([], rows, '', 'all')).toEqual([]);
  });
});
