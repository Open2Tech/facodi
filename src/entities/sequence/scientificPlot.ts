type Point = [number, number];
type Series = { label: string; points: Point[] };
export type ScientificPlot = { title: string; caption: string; xLabel: string; yLabel: string; series: Series[] };

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function label(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 300) : '';
}
function number(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1e12;
}

/** Bounded numerical data only; no executable expressions, URLs or markup. */
export function parseScientificPlot(value: unknown): ScientificPlot | null {
  const plot = record(value);
  if (!plot || plot.version !== 1 || plot.kind !== 'line_plot') return null;
  const title = label(plot.title);
  const xLabel = label(plot.xLabel);
  const yLabel = label(plot.yLabel);
  if (!title || !xLabel || !yLabel || !Array.isArray(plot.series) || !plot.series.length || plot.series.length > 4) return null;
  const series: Series[] = [];
  for (const raw of plot.series) {
    const row = record(raw);
    if (!row || !label(row.label) || !Array.isArray(row.points) || row.points.length < 2 || row.points.length > 101) return null;
    const points: Point[] = [];
    for (const point of row.points) {
      if (!Array.isArray(point) || point.length !== 2 || !number(point[0]) || !number(point[1])) return null;
      if (points.length && point[0] <= points[points.length - 1][0]) return null;
      points.push([point[0], point[1]]);
    }
    series.push({ label: label(row.label), points });
  }
  return { title, xLabel, yLabel, caption: label(plot.caption), series };
}
export function plotBounds(plot: ScientificPlot) {
  const points = plot.series.flatMap(series => series.points);
  const xs = points.map(point => point[0]);
  const ys = points.map(point => point[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  let minY = Math.min(...ys), maxY = Math.max(...ys);
  if (minY === maxY) { const pad = Math.max(1, Math.abs(minY) * 0.1); minY -= pad; maxY += pad; }
  return { minX, maxX, minY, maxY };
}
