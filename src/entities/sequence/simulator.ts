export type SimulatorKind = 'quadratic' | 'vector_sum' | 'population' | 'linear_transform';

export function parseSimulator(value: unknown): SimulatorKind | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  return data.version === 1 && (data.kind === 'quadratic' || data.kind === 'vector_sum' || data.kind === 'population' || data.kind === 'linear_transform') ? data.kind : null;
}

export function quadraticSamples(a: number, h: number, k: number): [number, number][] {
  return Array.from({ length: 81 }, (_, i) => {
    const x = -4 + i / 10;
    return [x, a * (x - h) ** 2 + k];
  });
}

export function vectorSum(ux: number, uy: number, vx: number, vy: number) {
  const x = ux + vx, y = uy + vy;
  return { x, y, magnitude: Math.hypot(x, y) };
}

/** Illustrative continuous population models, not observed data or forecasts. */
export function populationSamples(r: number, capacity: number): { exponential: [number, number][]; logistic: [number, number][] } {
  const initial = 50;
  const times = Array.from({length:41}, (_,i)=>i/2);
  return {
    exponential: times.map(t=>[t,initial*Math.exp(r*t)]),
    logistic: times.map(t=>[t,capacity/(1+(capacity/initial-1)*Math.exp(-r*t))]),
  };
}

export function linearTransform(a: number,b: number,c: number,d: number) {
  return { determinant: a*d-b*c, corners: [[0,0],[a,c],[a+b,c+d],[b,d]] as [number,number][] };
}
