import { describe, expect, it } from 'vitest';
import { DIGITAL_CONFIDENCE_V1, pairedChange, scoreAssessment, type Assessment, type Instrument } from './assessment';

const instrument: Instrument = { key: 'digital_skills', version: 1, questionKeys: ['email', 'forms'] };
const baseline: Assessment = { instrumentKey: instrument.key, instrumentVersion: 1, phase: 'entry', answers: { email: 1, forms: 3 } };
const exit: Assessment = { ...baseline, phase: 'exit', answers: { email: 4, forms: 4 } };

describe('impact assessment', () => {
  it('scores complete and incomplete assessments without imputing missing responses', () => {
    expect(scoreAssessment(instrument, baseline)).toEqual({ answered: 2, total: 2, mean: 2, complete: true });
    expect(scoreAssessment(instrument, { ...baseline, answers: { email: 3 } })).toEqual({ answered: 1, total: 2, mean: 3, complete: false });
    expect(scoreAssessment(instrument, { ...baseline, answers: {} })).toEqual({ answered: 0, total: 2, mean: null, complete: false });
  });
  it('requires complete matched assessments and preserves negative change', () => {
    expect(pairedChange(instrument, baseline, exit)).toBe(2);
    expect(pairedChange(instrument, { ...exit, phase: 'entry' }, { ...baseline, phase: 'exit' })).toBe(-2);
    expect(pairedChange(instrument, baseline, { ...exit, answers: { email: 4, forms: null } })).toBeNull();
    expect(pairedChange(instrument, baseline, { ...exit, phase: 'followup_6m' })).toBe(2);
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

 describe('Oficina Digital v1 contract', () => {
  it('uses the canonical eight-item order and phases', () => {
    const instrument = DIGITAL_CONFIDENCE_V1;
    expect(instrument.questionKeys).toEqual(['email_attachment', 'public_services', 'fraud_recognition', 'video_call', 'online_form', 'document', 'job_search', 'responsible_ai']);
    const make = (phase: Assessment['phase'], score: 2 | 4): Assessment => ({ instrumentKey: instrument.key, instrumentVersion: instrument.version, phase, answers: Object.fromEntries(instrument.questionKeys.map(key => [key, score])) });
    expect(pairedChange(instrument, make('entry', 2), make('exit', 4))).toBe(2);
    expect(pairedChange(instrument, make('entry', 2), make('followup_6m', 4))).toBe(2);
  });
});
