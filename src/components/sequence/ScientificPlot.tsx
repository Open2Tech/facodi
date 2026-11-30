import { useId } from 'react';
import { parseScientificPlot, plotBounds } from '@/entities/sequence/scientificPlot';

const strokes = ['stroke-primary', 'stroke-foreground', 'stroke-primary', 'stroke-foreground'];
const dashes = [undefined, '7 4', '2 3', '9 3 2 3'];
const fmt = (n: number) => Number(n.toPrecision(4)).toString();

export function ScientificPlot({ value }: { value: unknown }) {
  const id = useId();
  const plot = parseScientificPlot(value);
  if (!plot) return null;
  const { minX, maxX, minY, maxY } = plotBounds(plot);
  const x = (n: number) => 62 + 392 * (n - minX) / (maxX - minX);
  const y = (n: number) => 244 - 216 * (n - minY) / (maxY - minY);
  const ticks = Array.from({ length: 5 }, (_, i) => i / 4);
  return <figure className="my-6 min-w-0 border border-input bg-card p-4 sm:p-5">
    <h2 id={id + '-title'} className="mb-3 break-words text-base font-semibold">{plot.title}</h2>
    <p className="mb-2 text-xs text-muted-foreground">{plot.yLabel}</p>
    <svg role="img" aria-labelledby={id + '-title'} viewBox="0 0 480 278" className="w-full max-w-3xl">
      {ticks.map(t => {
        const vx = minX + (maxX - minX) * t, vy = minY + (maxY - minY) * t;
        return <g key={t} className="text-muted-foreground">
          <line x1={x(vx)} x2={x(vx)} y1={28} y2={244} stroke="currentColor" opacity=".15"/>
          <line x1={62} x2={454} y1={y(vy)} y2={y(vy)} stroke="currentColor" opacity=".15"/>
          <text x={x(vx)} y={262} fontSize="11" textAnchor="middle" fill="currentColor">{fmt(vx)}</text>
          <text x={56} y={y(vy) + 4} fontSize="11" textAnchor="end" fill="currentColor">{fmt(vy)}</text>
        </g>;
      })}
      <path d="M62 28 V244 H454" fill="none" className="stroke-foreground" strokeWidth="1.2"/>
      {plot.series.map((series, i) => <polyline key={i} points={series.points.map(p => `${x(p[0])},${y(p[1])}`).join(' ')}
        fill="none" className={strokes[i]} strokeWidth="2.4" strokeDasharray={dashes[i]} strokeLinejoin="round" strokeLinecap="round"/>)}
    </svg>
    <p className="text-center text-xs text-muted-foreground">{plot.xLabel}</p>
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {plot.series.map((series, i) => <li key={i} className="flex min-w-0 items-center gap-2">
        <svg viewBox="0 0 30 10" className="h-3 w-8 shrink-0" aria-hidden="true"><line x1="0" x2="30" y1="5" y2="5" className={strokes[i]} strokeWidth="2.4" strokeDasharray={dashes[i]}/></svg>
        <span className="break-words">{series.label}</span>
      </li>)}
    </ul>
    {plot.caption && <figcaption className="mt-3 text-sm leading-relaxed text-muted-foreground">{plot.caption}</figcaption>}
    <details className="mt-4 border-t border-input pt-3">
      <summary className="cursor-pointer text-sm font-medium">{plot.xLabel} / {plot.yLabel}</summary>
      {plot.series.map((series, i) => <table key={i} className="mt-3 w-full table-fixed text-left text-xs tabular-nums">
        <caption className="mb-1 text-left font-semibold">{series.label}</caption>
        <thead><tr><th scope="col" className="break-words">{plot.xLabel}</th><th scope="col" className="break-words">{plot.yLabel}</th></tr></thead>
        <tbody>{series.points.map(([px, py]) => <tr key={px} className="border-t border-input"><td className="py-1 break-words">{fmt(px)}</td><td className="py-1 break-words">{fmt(py)}</td></tr>)}</tbody>
      </table>)}
    </details>
  </figure>;
}
