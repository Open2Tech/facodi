import { describe, expect, it } from 'vitest';
import { courseKeys } from '@/entities/course/course.keys';
import { contributionKeys } from '@/entities/contribution/contribution.keys';
import { notesKeys } from '@/entities/notes/notes.keys';
import { suggestionKeys } from '@/entities/suggestion/suggestion.keys';
import { sequenceKeys } from '@/entities/sequence/sequence.keys';
import { feedbackKeys } from '@/entities/feedback/feedback.keys';

describe('FACODI query isolation', () => {
  it('separates public filters and pagination', () => {
    const base = { page: 1, search: '', language: '' };
    expect(courseKeys.resources(base)).not.toEqual(courseKeys.resources({ ...base, page: 2 }));
    expect(courseKeys.resources(base)).not.toEqual(courseKeys.resources({ ...base, search: 'math' }));
    expect(courseKeys.resources(base)).not.toEqual(courseKeys.resources({ ...base, tag: 'logic' }));
    expect(courseKeys.units(base)).not.toEqual(courseKeys.resources(base));
    expect(courseKeys.units(base)).not.toEqual(courseKeys.publicCourses());
    const topics = { search: '', language: '', objectType: '', area: '' };
    expect(courseKeys.resourceTopics(topics)).not.toEqual(courseKeys.resourceTopics({ ...topics, area: 'science' }));
    expect(courseKeys.outcomes('unit-a')).not.toEqual(courseKeys.outcomes('unit-b'));
    expect(courseKeys.coverage('course-a')).not.toEqual(courseKeys.coverage('course-b'));
  });
  it('separates identities and editorial domains from public results', () => {
    const params = { page: 1, search: '', language: '' };
    expect(courseKeys.curricularProgress('alice', 'a')).not.toEqual(courseKeys.curricularProgress('bob', 'a'));
    expect(courseKeys.curricularProgress('alice', 'a')).not.toEqual(courseKeys.curricularProgress('alice', 'b'));
    expect(courseKeys.curricularProgress('alice', 'a').slice(0, 4)).toEqual(courseKeys.curricularProgressAll('alice'));
    expect(courseKeys.editor('alice', 'courses', params)).not.toEqual(courseKeys.editor('bob', 'courses', params));
    expect(courseKeys.editor('alice', 'courses', params)).not.toEqual(courseKeys.editor('alice', 'learning_objects', params));
    expect(courseKeys.editor('alice', 'courses', params)).not.toEqual(courseKeys.publicCourses());
  });
  it('scopes contribution and review queues to the signed-in account', () => {
    expect(courseKeys.communityReviewResults('alice')).not.toEqual(courseKeys.communityReviewResults('bob'));
    expect(courseKeys.communityProgress('alice', 'course', ['module']).slice(0, 3)).toEqual(courseKeys.communityProgressAll('alice'));
    expect(courseKeys.communityProgressOverview('alice', ['course']).slice(0, 3)).toEqual(courseKeys.communityProgressAll('alice'));
    expect(courseKeys.communityProgressOverview('alice', ['course'])).not.toEqual(courseKeys.communityProgressOverview('bob', ['course']));
    expect(contributionKeys.myPlaylists('alice')).not.toEqual(contributionKeys.myPlaylists('bob'));
    expect(contributionKeys.pendingPlaylists('alice')).not.toEqual(contributionKeys.pendingPlaylists('bob'));
    expect(contributionKeys.blueprintPage('alice', 'draft', 1)).not.toEqual(contributionKeys.blueprintPage('alice', 'accepted', 1));
    expect(contributionKeys.blueprintPage('alice', 'draft', 1).slice(0, 4)).toEqual(contributionKeys.blueprints('alice'));
    expect(contributionKeys.myPlaylists('alice').slice(0, 3)).toEqual(['facodi', 'private', 'alice']);
    expect(notesKeys.mine('alice')).not.toEqual(notesKeys.mine('bob'));
    expect(notesKeys.mine('alice').slice(0, 3)).toEqual(['facodi', 'private', 'alice']);
    expect(suggestionKeys.mine('alice')).not.toEqual(suggestionKeys.mine('bob'));
    expect(suggestionKeys.queue('alice').slice(0, 4)).toEqual(suggestionKeys.all('alice'));
    expect(suggestionKeys.mine('alice').slice(0, 3)).toEqual(['facodi', 'private', 'alice']);
    expect(sequenceKeys.progress('alice', 'p1')).not.toEqual(sequenceKeys.progress('bob', 'p1'));
    expect(sequenceKeys.progress('alice', 'p1').slice(0, 4)).toEqual(sequenceKeys.progressAll('alice'));
    expect(sequenceKeys.overview('alice').slice(0, 4)).toEqual(sequenceKeys.progressAll('alice'));
    expect(sequenceKeys.milestones('alice')).not.toEqual(sequenceKeys.milestones('bob'));
    expect(sequenceKeys.milestones('alice').slice(0, 4)).toEqual(sequenceKeys.progressAll('alice'));
    expect(feedbackKeys.mine('alice', 'lo1')).not.toEqual(feedbackKeys.mine('bob', 'lo1'));
    expect(feedbackKeys.mine('alice', 'lo1').slice(0, 3)).toEqual(['facodi', 'private', 'alice']);
    expect(sequenceKeys.list(null).slice(0, 3)).toEqual(['facodi', 'sequences', 'public']);
    expect(sequenceKeys.forVideo('v1').slice(0, 3)).toEqual(['facodi', 'sequences', 'public']);
    expect(sequenceKeys.videoCompletion('alice', 'v1').slice(0, 4)).toEqual(sequenceKeys.progressAll('alice'));
  });
});
