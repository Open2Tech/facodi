import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { binomialDistribution, mendelianCross, parseScienceSimulator, constantAcceleration, harmonicMotion, type Genotype } from '@/entities/sequence/scienceSimulator';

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

function MotionParameter({label,value,min,max,step,onChange}: {label:string;value:number;min:number;max:number;step:number;onChange:(v:number)=>void}) {
  const id=useId();
  return <div className="space-y-1">
    <label htmlFor={id} className="flex justify-between gap-2 text-sm font-medium">{label}<span aria-hidden="true" className="tabular-nums">{value}</span></label>
    <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))} className="h-9 w-full cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"/>
  </div>;
}

function Motion({harmonic}: {harmonic:boolean}) {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [v0,setV0]=useState(2);
  const [a,setA]=useState(-1);
  const [amplitude,setAmplitude]=useState(2);
  const [frequency,setFrequency]=useState(0.5);
  const [time,setTime]=useState(1);
  const model=(s:number)=>harmonic?harmonicMotion(amplitude,frequency,s):constantAcceleration(v0,a,s);
  const current=model(time);
  const samples=Array.from({length:161},(_,i)=>[i/40,model(i/40).position] as const);
  const extent=harmonic?3:Math.max(1,...samples.map(([,y])=>Math.abs(y)));
  const x=(v:number)=>42+250*v/4, y=(v:number)=>110-82*v/extent;
  const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:3});
  const title=t(harmonic?'scienceSimulator.harmonic':'scienceSimulator.kinematics');
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{title}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t(harmonic?'scienceSimulator.harmonicHelp':'scienceSimulator.kinematicsHelp')}</p>
    <p className="text-sm font-mono">{harmonic?'x(t) = A cos(2πft)':'x(t) = v₀t + at²/2'}</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {harmonic?<><MotionParameter label={t('scienceSimulator.amplitude')} value={amplitude} min={0} max={3} step={0.5} onChange={setAmplitude}/><MotionParameter label={t('scienceSimulator.frequency')} value={frequency} min={0.25} max={2} step={0.25} onChange={setFrequency}/></>:<><MotionParameter label={t('scienceSimulator.initialVelocity')} value={v0} min={-3} max={3} step={0.5} onChange={setV0}/><MotionParameter label={t('scienceSimulator.acceleration')} value={a} min={-2} max={2} step={0.5} onChange={setA}/></>}
    </div>
    <MotionParameter label={t('scienceSimulator.time')} value={time} min={0} max={4} step={0.25} onChange={setTime}/>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {[-1,-0.5,0,0.5,1].map(v=><g key={v}><line x1={42} x2={292} y1={y(v*extent)} y2={y(v*extent)} className="stroke-muted-foreground" opacity=".15"/><text x="36" y={y(v*extent)+3} textAnchor="end" fontSize="9" className="fill-muted-foreground">{fmt.format(v*extent)}</text></g>)}
      {[0,1,2,3,4].map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1="28" y2="192" className="stroke-muted-foreground" opacity=".15"/><text x={x(v)} y="208" textAnchor="middle" fontSize="10" className="fill-muted-foreground">{v}</text></g>)}
      <path d="M42 28 V192 M42 110 H292" fill="none" className="stroke-foreground"/>
      <polyline points={samples.map(([s,p])=>`${x(s)},${y(p)}`).join(' ')} fill="none" className="stroke-primary" strokeWidth="2.5"/>
      <line x1={x(time)} x2={x(time)} y1="28" y2="192" className="stroke-foreground" strokeDasharray="4 4" opacity=".5"/>
      <circle cx={x(time)} cy={y(current.position)} r="4" className="fill-background stroke-primary" strokeWidth="2"/>
      <text x="42" y="17" fontSize="11" className="fill-foreground">x (m)</text><text x="295" y="218" fontSize="10" textAnchor="end" className="fill-foreground">t (s)</text>
    </svg>
    <div className="rounded-md bg-muted p-3 space-y-1 text-sm tabular-nums">
      <p>{t('scienceSimulator.position')}: {fmt.format(Math.abs(current.position)<1e-10?0:current.position)} m</p>
      <p>{t('scienceSimulator.velocity')}: {fmt.format(Math.abs(current.velocity)<1e-10?0:current.velocity)} m/s</p>
      {harmonic?<p>{t('scienceSimulator.period')}: {fmt.format(1/frequency)} s</p>:<p className="text-xs text-muted-foreground">{t('scienceSimulator.adaptiveScale')}</p>}
    </div>
  </section>;
}

export function ScienceSimulator({value}: {value: unknown}) {
  const kind = parseScienceSimulator(value);
  if (kind === 'binomial') return <Binomial/>;
  if (kind === 'mendelian') return <Mendelian/>;
  if (kind === 'kinematics') return <Motion harmonic={false}/>;
  if (kind === 'harmonic') return <Motion harmonic/>;
  return null;
}
