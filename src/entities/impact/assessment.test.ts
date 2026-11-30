import { describe, expect, it } from 'vitest';
import { pairedChange, scoreAssessment, type Assessment, type Instrument } from './assessment';

const instrument: Instrument = { key: 'digital_skills', version: 1, questionKeys: ['email', 'forms'] };
const baseline: Assessment = { instrumentKey: instrument.key, instrumentVersion: 1, phase: 'baseline', answers: { email: 1, forms: 3 } };
const exit: Assessment = { ...baseline, phase: 'exit', answers: { email: 4, forms: 4 } };

describe('impact assessment', () => {
  it('scores complete and incomplete assessments without imputing missing responses', () => {
    expect(scoreAssessment(instrument, baseline)).toEqual({ answered: 2, total: 2, mean: 2, complete: true });
    expect(scoreAssessment(instrument, { ...baseline, answers: { email: 3 } })).toEqual({ answered: 1, total: 2, mean: 3, complete: false });
    expect(scoreAssessment(instrument, { ...baseline, answers: {} })).toEqual({ answered: 0, total: 2, mean: null, complete: false });
  });
  it('requires complete matched assessments and preserves negative change', () => {
    expect(pairedChange(instrument, baseline, exit)).toBe(2);
    expect(pairedChange(instrument, exit.phase === 'exit' ? { ...exit, phase: 'baseline' } : exit, { ...baseline, phase: 'exit' })).toBe(-2);
    expect(pairedChange(instrument, baseline, { ...exit, answers: { email: 4, forms: null } })).toBeNull();
    expect(pairedChange(instrument, baseline, { ...exit, phase: 'follow_up' })).toBe(2);
  });
  it('rejects mismatched versions and phase order', () => {
    expect(() => pairedChange(instrument, baseline, { ...exit, instrumentVersion: 2 })).toThrow();
    expect(() => pairedChange(instrument, exit, baseline)).toThrow();
  });
  it('rejects unexpected keys, duplicate questions and invalid scores', () => {
    expect(() => scoreAssessment(instrument, { ...baseline, answers: { other: 2 } })).toThrow();
    expect(() => scoreAssessment({ ...instrument, questionKeys: ['email', 'email'] }, baseline)).toThrow();
    expect(() => scoreAssessment(instrument, { ...baseline, answers: { email: 0 as 1 } })).toThrow();
  });
});
