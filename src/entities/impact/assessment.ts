/** Versioned, fixed-scale assessments. No identity, storage or network access. */
export type AssessmentPhase = 'baseline' | 'exit' | 'follow_up';
export type Score = 1 | 2 | 3 | 4 | 5;
export type Instrument = Readonly<{
  key: string;
  version: number;
  questionKeys: readonly string[];
}>;
export type Assessment = Readonly<{
  instrumentKey: string;
  instrumentVersion: number;
  phase: AssessmentPhase;
  answers: Readonly<Record<string, Score | null>>;
}>;

export function validateInstrument(instrument: Instrument): void {
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(instrument.key) ||
      !Number.isSafeInteger(instrument.version) || instrument.version < 1 ||
      instrument.questionKeys.length < 1 || instrument.questionKeys.length > 50 ||
      new Set(instrument.questionKeys).size !== instrument.questionKeys.length ||
      instrument.questionKeys.some(key => !/^[a-z][a-z0-9_]{0,63}$/.test(key))) {
    throw new Error('Invalid assessment instrument');
  }
}

export function scoreAssessment(instrument: Instrument, assessment: Assessment) {
  validateInstrument(instrument);
  if (assessment.instrumentKey !== instrument.key || assessment.instrumentVersion !== instrument.version ||
      !['baseline', 'exit', 'follow_up'].includes(assessment.phase)) {
    throw new Error('Assessment instrument or phase mismatch');
  }
  const allowed = new Set(instrument.questionKeys);
  for (const [key, value] of Object.entries(assessment.answers)) {
    if (!allowed.has(key) || (value !== null && (!Number.isInteger(value) || value < 1 || value > 5))) {
      throw new Error('Invalid assessment answer');
    }
  }
  const scores = instrument.questionKeys.flatMap(key => {
    const value = Object.prototype.hasOwnProperty.call(assessment.answers, key) ? assessment.answers[key] : null;
    return value == null ? [] : [value];
  });
  return { answered: scores.length, total: instrument.questionKeys.length,
    mean: scores.length ? scores.reduce<number>((sum, score) => sum + score, 0) / scores.length : null,
    complete: scores.length === instrument.questionKeys.length };
}

/** Call only after matching the same participant and cycle; never impute missing scores. */
export function pairedChange(instrument: Instrument, baseline: Assessment, later: Assessment): number | null {
  const first = scoreAssessment(instrument, baseline);
  const second = scoreAssessment(instrument, later);
  if (baseline.phase !== 'baseline' || later.phase === 'baseline') throw new Error('Invalid phase order');
  if (!first.complete || !second.complete || first.mean === null || second.mean === null) return null;
  return second.mean - first.mean;
}
