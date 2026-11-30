import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parseScientificPlot, plotBounds } from '@/entities/sequence/scientificPlot';

const strokes = ['stroke-primary', 'stroke-foreground', 'stroke-primary', 'stroke-foreground'];
const dashes = [undefined, '7 4', '2 3', '9 3 2 3'];
const fmt = (n: number) => Number(n.toPrecision(4)).toString();

export function ScientificPlot({ value }: { value: unknown }) {
  const id = useId();
  const { t } = useTranslation();
  const [seriesIndex, setSeriesIndex] = useState(0);
  const [pointIndex, setPointIndex] = useState(0);
  const plot = parseScientificPlot(value);
  if (!plot) return null;
  const selectedSeries = Math.min(seriesIndex, plot.series.length - 1);
  const points = plot.series[selectedSeries].points;
  const selectedPoint = Math.min(pointIndex, points.length - 1);
  const [px, py] = points[selectedPoint];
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
      <g aria-hidden="true">
        <line x1={x(px)} x2={x(px)} y1={28} y2={244} className="stroke-foreground" strokeOpacity=".45" strokeDasharray="3 4"/>
        <circle cx={x(px)} cy={y(py)} r={5} className="fill-background stroke-foreground" strokeWidth={2}/>
      </g>
    </svg>
    <p className="text-center text-xs text-muted-foreground">{plot.xLabel}</p>
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {plot.series.map((series, i) => <li key={i} className="flex min-w-0 items-center gap-2">
        <svg viewBox="0 0 30 10" className="h-3 w-8 shrink-0" aria-hidden="true"><line x1="0" x2="30" y1="5" y2="5" className={strokes[i]} strokeWidth="2.4" strokeDasharray={dashes[i]}/></svg>
        <span className="break-words">{series.label}</span>
      </li>)}
    </ul>
    <div className="mt-4 space-y-3 border-t border-input pt-4">
      <h3 className="text-sm font-semibold">{t('sequences.plotExplore')}</h3>
      <p id={id + '-sample-help'} className="text-xs text-muted-foreground">{t('sequences.plotSampleHelp')}</p>
      {plot.series.length > 1 && <div className="space-y-1">
        <label htmlFor={id + '-series'} className="block text-sm font-medium">{t('sequences.plotSeries')}</label>
        <select id={id + '-series'} value={selectedSeries}
          onChange={event => { setSeriesIndex(Number(event.target.value)); setPointIndex(0); }}
          className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {plot.series.map((series, i) => <option key={i} value={i}>{series.label}</option>)}
        </select>
      </div>}
      <label htmlFor={id + '-point'} className="block text-sm font-medium">{t('sequences.plotPoint')}</label>
      <input id={id + '-point'} type="range" min={0} max={points.length - 1} step={1} value={selectedPoint}
        aria-describedby={id + '-sample-help'} aria-valuetext={`${plot.xLabel}: ${px}; ${plot.yLabel}: ${py}`}
        onChange={event => setPointIndex(Number(event.target.value))}
        className="h-8 w-full cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"/>
      <dl className="grid grid-cols-2 gap-3 rounded-md bg-muted p-3 text-sm">
        <div className="min-w-0"><dt className="break-words text-xs text-muted-foreground">{plot.xLabel}</dt><dd className="break-all font-semibold tabular-nums">{px}</dd></div>
        <div className="min-w-0"><dt className="break-words text-xs text-muted-foreground">{plot.yLabel}</dt><dd className="break-all font-semibold tabular-nums">{py}</dd></div>
      </dl>
    </div>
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
