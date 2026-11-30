export type CalculusSimulatorKind = 'euler' | 'riemann' | 'derivative';
export type RiemannMethod = 'left' | 'right' | 'midpoint';

export function parseCalculusSimulator(value: unknown): CalculusSimulatorKind | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  return data.version === 1 && (data.kind === 'euler' || data.kind === 'riemann' || data.kind === 'derivative') ? data.kind : null;
}

/** Euler approximation for y'=-y, y(0)=1 on [0,2]. */
export function eulerDecay(n: number) {
  if (!Number.isInteger(n) || n < 2 || n > 20) return [];
  const h = 2 / n;
  return Array.from({length:n+1}, (_,i)=>({t:i*h, approximation:(1-h)**i, exact:Math.exp(-i*h)}));
}

/** Riemann sums of x² on [0,2]. */
export function riemannSquare(n: number, method: RiemannMethod) {
  if (!Number.isInteger(n) || n < 1 || n > 20 || !['left','right','midpoint'].includes(method)) return null;
  const width = 2/n;
  const offset = method === 'left' ? 0 : method === 'right' ? 1 : 0.5;
  const rectangles = Array.from({length:n},(_,i)=>({x:i*width,width,height:((i+offset)*width)**2}));
  return {rectangles, approximation:rectangles.reduce((sum,r)=>sum+r.width*r.height,0), exact:8/3};
}

/** Forward difference for f(x)=x², restricted to the displayed domain [0,2]. */
export function squareDerivative(point: number, step: number) {
  if (!Number.isFinite(point) || !Number.isFinite(step) || point < 0 || point > 1.5 || step < 0.05 || step > 0.5) return null;
  const value = point ** 2;
  const next = (point + step) ** 2;
  const approximation = (next - value) / step;
  const exact = 2 * point;
  return { value, next, approximation, exact, error: Math.abs(approximation - exact) };
}
