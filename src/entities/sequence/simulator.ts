export type SimulatorKind = 'quadratic' | 'vector_sum';

export function parseSimulator(value: unknown): SimulatorKind | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  return data.version === 1 && (data.kind === 'quadratic' || data.kind === 'vector_sum') ? data.kind : null;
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
