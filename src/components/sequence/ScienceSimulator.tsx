import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { binomialDistribution, mendelianCross, parseScienceSimulator, type Genotype } from '@/entities/sequence/scienceSimulator';

function Binomial() {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [n, setN] = useState(6);
  const [p, setP] = useState(0.5);
  const probabilities = binomialDistribution(n,p);
  const fmt = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 4 });
  const pct = new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'percent', maximumFractionDigits: 2 });
  const step = 250 / probabilities.length;
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('scienceSimulator.binomial')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('scienceSimulator.binomialHelp')}</p>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1">
        <label htmlFor={id+'-n'} className="flex justify-between gap-2 text-sm font-medium">{t('scienceSimulator.trials')}<span aria-hidden="true">{n}</span></label>
        <input id={id+'-n'} type="range" min={1} max={12} step={1} value={n} onChange={e=>setN(Number(e.target.value))} className="h-9 w-full cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"/>
      </div>
      <div className="space-y-1">
        <label htmlFor={id+'-p'} className="flex justify-between gap-2 text-sm font-medium">{t('scienceSimulator.success')}<span aria-hidden="true">{pct.format(p)}</span></label>
        <input id={id+'-p'} type="range" min={0} max={1} step={0.1} value={p} aria-valuetext={pct.format(p)} onChange={e=>setP(Number(e.target.value))} className="h-9 w-full cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"/>
      </div>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {[0,0.25,0.5,0.75,1].map(v=><g key={v}><line x1="43" x2="293" y1={180-155*v} y2={180-155*v} className="stroke-muted-foreground" opacity=".2"/><text x="37" y={184-155*v} textAnchor="end" fontSize="10" className="fill-muted-foreground">{pct.format(v)}</text></g>)}
      <path d="M43 25 V180 H293" className="stroke-foreground" fill="none"/>
      {probabilities.map((v,k)=><g key={k}>
        <rect x={43+step*k+step*0.12} y={180-v*155} width={step*0.76} height={v*155} className="fill-primary"><title>{k}: {pct.format(v)}</title></rect>
        <text x={43+step*(k+0.5)} y="195" textAnchor="middle" fontSize="10" className="fill-foreground">{k}</text>
      </g>)}
      <text x="168" y="211" textAnchor="middle" fontSize="11" className="fill-foreground">k</text>
    </svg>
    <div className="rounded-md bg-muted p-3 text-sm tabular-nums">
      <p>E[X] = {fmt.format(n*p)}</p><p>Var(X) = {fmt.format(n*p*(1-p))}</p>
    </div>
    <details><summary className="cursor-pointer text-sm font-medium">{t('scienceSimulator.values')}</summary>
      <table className="mt-2 w-full text-left text-sm tabular-nums"><thead><tr><th scope="col">k</th><th scope="col">P(X = k)</th></tr></thead><tbody>
        {probabilities.map((v,k)=><tr key={k} className="border-t border-input"><th scope="row" className="py-1 font-normal">{k}</th><td>{pct.format(v)}</td></tr>)}
      </tbody></table>
    </details>
  </section>;
}

const genotypes: Genotype[] = ['AA','Aa','aa'];

function Mendelian() {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [first, setFirst] = useState<Genotype>('Aa');
  const [second, setSecond] = useState<Genotype>('Aa');
  const {cells, counts} = mendelianCross(first,second);
  const pct = new Intl.NumberFormat(i18n.resolvedLanguage,{style:'percent'});
  const control = "min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 className="text-base font-semibold">{t('scienceSimulator.mendelian')}</h2>
    <p className="text-sm text-muted-foreground">{t('scienceSimulator.mendelianHelp')}</p>
    <div className="grid grid-cols-2 gap-4">
      <div className="space-y-1"><label htmlFor={id+'-first'} className="block text-sm font-medium">{t('scienceSimulator.parent1')}</label><select id={id+'-first'} value={first} onChange={e=>setFirst(e.target.value as Genotype)} className={control}>{genotypes.map(g=><option key={g}>{g}</option>)}</select></div>
      <div className="space-y-1"><label htmlFor={id+'-second'} className="block text-sm font-medium">{t('scienceSimulator.parent2')}</label><select id={id+'-second'} value={second} onChange={e=>setSecond(e.target.value as Genotype)} className={control}>{genotypes.map(g=><option key={g}>{g}</option>)}</select></div>
    </div>
    <table className="mx-auto w-full max-w-sm table-fixed text-center text-sm">
      <caption className="mb-2 text-sm font-medium">{t('scienceSimulator.punnett')}</caption>
      <thead><tr><td/>{[...second].map((a,i)=><th key={i} scope="col" className="p-2">{a}</th>)}</tr></thead>
      <tbody>{[...first].map((a,i)=><tr key={i}><th scope="row" className="p-2">{a}</th>{cells.slice(i*2,i*2+2).map((g,j)=><td key={j} className="border border-input bg-muted p-4 font-semibold">{g}</td>)}</tr>)}</tbody>
    </table>
    <dl className="grid grid-cols-3 gap-2 text-center text-sm tabular-nums">
      {genotypes.map(g=><div key={g} className="rounded-md bg-muted p-2"><dt>{g}</dt><dd className="font-semibold">{pct.format(counts[g]/4)}</dd></div>)}
    </dl>
    <p className="text-xs text-muted-foreground">{t('scienceSimulator.genotypeOnly')}</p>
  </section>;
}

export function ScienceSimulator({value}: {value: unknown}) {
  const kind = parseScienceSimulator(value);
  if (kind === 'binomial') return <Binomial/>;
  if (kind === 'mendelian') return <Mendelian/>;
  return null;
}
