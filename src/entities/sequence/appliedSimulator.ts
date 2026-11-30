export type AppliedSimulatorKind = 'bayes' | 'series_circuit' | 'first_law';

export function parseAppliedSimulator(value: unknown): AppliedSimulatorKind | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  return data.version === 1 && (data.kind === 'bayes' || data.kind === 'series_circuit' || data.kind === 'first_law') ? data.kind : null;
}

/** Abstract events with a discrete percentage-point input domain. */
export function conditionalProbability(prior: number, givenA: number, givenNotA: number) {
  if (![prior,givenA,givenNotA].every(v=>Number.isInteger(v) && v>=0 && v<=100)) return null;
  const both = prior*givenA/10000;
  const other = (100-prior)*givenNotA/10000;
  const total = both+other;
  return {both,other,total,posterior:total===0?null:both/total};
}

/** Ideal DC source and two positive, ohmic resistances in series. */
export function seriesCircuit(voltage: number, r1: number, r2: number) {
  if (![voltage,r1,r2].every(Number.isFinite) || voltage<0 || r1<=0 || r2<=0) return null;
  const resistance=r1+r2, current=voltage/resistance;
  return {resistance,current,v1:current*r1,v2:current*r2,power:voltage*current};
}

/** Closed system; Q is heat entering and W is work performed by the system, in joules. */
export function firstLaw(heat: number, work: number) {
  if (![heat,work].every(v=>Number.isFinite(v) && Math.abs(v)<=1000)) return null;
  return {heat,work,deltaU:heat-work};
}
