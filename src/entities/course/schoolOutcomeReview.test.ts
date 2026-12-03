import { describe, expect, it } from 'vitest';
import { parseSchoolOutcomeReviewContext, readConfirmedOutcomeChecks, outcomeCheckIdentity } from './schoolOutcomeReview';

const id = '79f34f55-04f9-422d-ac8b-cceeb6cba6df';
const owner = '7cdd8000-7cab-4a01-8b5c-000000000011';
const other = '7cdd8000-7cab-4a01-8b5c-000000000012';
const raw = {
  outcome_id: id, content_fingerprint: 'a'.repeat(64), criteria: [' A ', 'B', 'C'],
  guidance: ' Activity ', worked_check: ' Example ', reference_title: ' Source ',
  reference_url: 'https://example.org/practice', reference_object_id: other, reference_relation_id: owner,
};
const context = parseSchoolOutcomeReviewContext(raw, id)!;
const row = { user_id: owner, outcome_id: id, content_fingerprint: raw.content_fingerprint, criterion_index: 0 };

describe('school outcome review contract', () => {
  it('preserves the atomic context and exact version in a write identity', () => {
    expect(context.criteria).toEqual(['A', 'B', 'C']);
    expect(context.reference.href).toBe(raw.reference_url);
    expect(context.guidance).toBe('Activity');
    expect(context.workedCheck).toBe('Example');
    expect(outcomeCheckIdentity(context, 1)).toEqual({ outcome_id: id, content_fingerprint: raw.content_fingerprint, criterion_index: 1 });
  });
  it('distinguishes a genuinely ineligible context from a malformed response', () => {
    expect(parseSchoolOutcomeReviewContext(null, id)).toBeNull();
    for (const invalid of [undefined, [], {}, { ...raw, outcome_id: other }, { ...raw, content_fingerprint: 'stale' },
      { ...raw, criteria: ['A', ' A ', 'C'] }, { ...raw, criteria: ['A', 'B'] }, { ...raw, worked_check: ' ' },
      { ...raw, reference_url: 'javascript:alert(1)' }, { ...raw, reference_url: 'http://example.org' },
      { ...raw, reference_url: 'https://user:pass@example.org' }, { ...raw, reference_relation_id: 'invalid' }]) {
      expect(() => parseSchoolOutcomeReviewContext(invalid, id)).toThrow();
    }
  });
  it('returns only valid confirmed selections in criterion order', () => {
    expect(readConfirmedOutcomeChecks([], owner, context)).toEqual([]);
    expect(readConfirmedOutcomeChecks([{ ...row, criterion_index: 2 }, row], owner, context)).toEqual([0, 2]);
  });
  it('rejects foreign, stale, malformed or duplicate rows instead of inventing progress', () => {
    for (const invalid of [null, [row, row], [{ ...row, user_id: other }], [{ ...row, outcome_id: other }],
      [{ ...row, content_fingerprint: 'b'.repeat(64) }], [{ ...row, criterion_index: 3 }]]) {
      expect(() => readConfirmedOutcomeChecks(invalid, owner, context)).toThrow();
    }
  });
  it('binds changed content to its own version, never to older checks', () => {
    const revised = parseSchoolOutcomeReviewContext({ ...raw, criteria: ['Changed', 'B', 'C'], content_fingerprint: 'b'.repeat(64) }, id)!;
    expect(() => readConfirmedOutcomeChecks([row], owner, revised)).toThrow();
    expect(outcomeCheckIdentity(revised, 0).content_fingerprint).toBe('b'.repeat(64));
  });
});
