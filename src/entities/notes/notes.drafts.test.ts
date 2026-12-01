import { beforeEach, describe, expect, it } from 'vitest';
import { clearMatchingSessionNoteDraft, readSessionNoteDraft, sessionNoteDraftKey, writeSessionNoteDraft } from './notes.drafts';

const draft = { values: { title: 'Unfinished', tags: '#study', body: 'Notes' }, timestamp: 42, autoStamped: true };
const key = sessionNoteDraftKey('user:a','lesson:1');
beforeEach(() => sessionStorage.clear());
describe('session note drafts', () => {
  it('restores text, tags and the original timestamp, isolated by account and lesson', () => {
    expect(writeSessionNoteDraft(key,draft)).toBe(true);
    expect(readSessionNoteDraft(key)).toEqual(draft);
    expect(readSessionNoteDraft(sessionNoteDraftKey('user:b','lesson:1'))).toBeNull();
    expect(readSessionNoteDraft(sessionNoteDraftKey('guest','lesson:1'))).toBeNull();
    expect(readSessionNoteDraft(sessionNoteDraftKey('user:a','lesson:2'))).toBeNull();
  });
  it('clears only a matching successful save, not a newer draft', () => {
    writeSessionNoteDraft(key,draft);
    const newer = {...draft, values:{...draft.values,body:'Newer notes'}};
    writeSessionNoteDraft(key,newer);
    clearMatchingSessionNoteDraft(key,draft);
    expect(readSessionNoteDraft(key)).toEqual(newer);
    clearMatchingSessionNoteDraft(key,newer);
    expect(readSessionNoteDraft(key)).toBeNull();
  });
  it('clears empty drafts and rejects invalid stored entries', () => {
    writeSessionNoteDraft(key,draft);
    writeSessionNoteDraft(key,{values:{title:'',tags:'',body:''},timestamp:null,autoStamped:false});
    expect(readSessionNoteDraft(key)).toBeNull();
    sessionStorage.setItem(key,'{"values":{"title":"a","tags":"","body":""},"timestamp":-5,"autoStamped":true}');
    expect(readSessionNoteDraft(key)).toBeNull();
  });
});
