import { act, render, cleanup, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CourseLearningMaterials } from './CourseLearningMaterials';

const { sequences, refetch } = vi.hoisted(() => ({
  sequences: vi.fn<() => { data: []; isPending: boolean; error: Error | null; refetch?: () => void }>(() => ({ data: [], isPending: false, error: null })),
  refetch: vi.fn(),
}));
vi.mock('@/features/sequences/useSequences', () => ({ useSequences: sequences }));
vi.mock('@/features/courses/queries/useCourseLearningAssets', () => ({
  useCourseLearningAssets: () => ({ data: { videos: [], playlists: [], references: [], guides: [] }, isPending: false, error: null }),
}));

const unit = { learningObjectId: 'u', title: 'Unit', code: '100', slug: 'unit' };
let emit: IntersectionObserverCallback | undefined;

function setup(path: string, units = [unit]) {
  class Observer {
    constructor(callback: IntersectionObserverCallback) { emit = callback; }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('IntersectionObserver', Observer);
  return render(<MemoryRouter initialEntries={[path]}><CourseLearningMaterials courseSlug="course" courseObjectId="c" units={units} /></MemoryRouter>);
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); sequences.mockReset(); sequences.mockImplementation(() => ({ data: [], isPending: false, error: null })); refetch.mockClear(); emit = undefined; });

describe('CourseLearningMaterials editorial catalogue', () => {
  it('defers the global sequence list until the section approaches', () => {
    setup('/courses/course');
    expect(sequences).toHaveBeenLastCalledWith(null, false);
    act(() => emit?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(sequences).toHaveBeenLastCalledWith(null, true);
  });

  it.each(['/courses/course#course-materials', '/courses/course#course-editorial-sequences', '/courses/course?materialsUnit=unit', '/courses/course?materialsSearch=math'])('loads immediately for %s', path => {
    setup(path);
    expect(sequences).toHaveBeenLastCalledWith(null, true);
  });

  it('does not query the catalogue for a course without unit codes', () => {
    setup('/courses/course#course-materials', []);
    expect(sequences).toHaveBeenLastCalledWith(null, false);
  });
});

describe('CourseLearningMaterials feedback', () => {
  it('exposes an error with retry instead of an empty-library state when the sequence query fails', () => {
    sequences.mockReturnValue({ data: [], isPending: false, error: new Error('Unavailable'), refetch });
    setup('/courses/course#course-materials');
    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
