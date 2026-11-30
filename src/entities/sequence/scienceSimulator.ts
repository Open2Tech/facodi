export type ScienceSimulatorKind = 'binomial' | 'mendelian';
export type Genotype = 'AA' | 'Aa' | 'aa';

export function parseScienceSimulator(value: unknown): ScienceSimulatorKind | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  return data.version === 1 && (data.kind === 'binomial' || data.kind === 'mendelian') ? data.kind : null;
}

/** Exact finite binomial model for the bounded UI domain. */
export function binomialDistribution(n: number, p: number): number[] {
  if (!Number.isInteger(n) || n < 1 || n > 12 || !Number.isFinite(p) || p < 0 || p > 1) return [];
  let coefficient = 1;
  return Array.from({length:n+1}, (_, k) => {
    if (k > 0) coefficient *= (n-k+1)/k;
    return coefficient * p ** k * (1-p) ** (n-k);
  });
}

export function mendelianCross(first: Genotype, second: Genotype) {
  const cells = [...first].flatMap(a => [...second].map(b => (a === b ? a+b : 'Aa') as Genotype));
  const counts = {AA: 0, Aa: 0, aa: 0};
  for (const cell of cells) counts[cell]++;
  return {cells, counts};
}
