import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { eulerDecay, parseCalculusSimulator, riemannSquare, squareDerivative, type RiemannMethod } from '@/entities/sequence/calculusSimulator';

const x = (v:number)=>42+250*v/2;
const rangeClass = 'h-9 w-full cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function Subdivisions({id,n,min,onChange,label}: {id:string;n:number;min:number;onChange:(v:number)=>void;label:string}) {
  return <div className="space-y-1">
    <label htmlFor={id} className="flex justify-between gap-2 text-sm font-medium">{label}<span aria-hidden="true">{n}</span></label>
    <input id={id} type="range" min={min} max={20} step={1} value={n} onChange={e=>onChange(Number(e.target.value))} className={rangeClass}/>
  </div>;
}

function Grid({max}: {max:number}) {
  return <>
    {[0,0.5,1,1.5,2].map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1="25" y2="181" className="stroke-muted-foreground" opacity=".15"/><text x={x(v)} y="198" textAnchor="middle" fontSize="10" className="fill-muted-foreground">{v}</text></g>)}
    {[0,0.25,0.5,0.75,1].map(v=><g key={v}><line x1="42" x2="292" y1={181-156*v} y2={181-156*v} className="stroke-muted-foreground" opacity=".15"/><text x="36" y={185-156*v} textAnchor="end" fontSize="10" className="fill-muted-foreground">{v*max}</text></g>)}
    <path d="M42 25 V181 H292" fill="none" className="stroke-foreground"/>
  </>;
}

function Euler() {
  const {t,i18n} = useTranslation();
  const id = useId();
  const [n,setN] = useState(4);
  const points=eulerDecay(n);
  const end=points[points.length-1];
  const y=(v:number)=>181-156*v;
  const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:5});
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('calculusSimulator.euler')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('calculusSimulator.eulerHelp')}</p>
    <p className="font-mono text-sm">y′ = −y; y(0) = 1; 0 ≤ t ≤ 2</p>
    <Subdivisions id={id+'-n'} n={n} min={2} onChange={setN} label={t('calculusSimulator.subdivisions')}/>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      <Grid max={1}/>
      <polyline points={Array.from({length:81},(_,i)=>{const t=i/40;return `${x(t)},${y(Math.exp(-t))}`;}).join(' ')} fill="none" className="stroke-foreground" strokeDasharray="6 4" strokeWidth="2"/>
      <polyline points={points.map(p=>`${x(p.t)},${y(p.approximation)}`).join(' ')} fill="none" className="stroke-primary" strokeWidth="2.5"/>
      {points.map(p=><circle key={p.t} cx={x(p.t)} cy={y(p.approximation)} r="2.5" className="fill-primary"/>)}
      <text x="305" y="198" fontSize="11" className="fill-foreground">t</text><text x="42" y="17" fontSize="11" className="fill-foreground">y(t)</text>
    </svg>
    <div className="rounded-md bg-muted p-3 space-y-1 text-sm tabular-nums">
      <p>h = {fmt.format(2/n)}</p>
      <p>{t('calculusSimulator.approximation')}: {fmt.format(end.approximation)}</p>
      <p>{t('calculusSimulator.exact')}: {fmt.format(end.exact)}</p>
      <p>{t('calculusSimulator.error')}: {fmt.format(Math.abs(end.approximation-end.exact))}</p>
      <p className="text-xs text-muted-foreground">{t('calculusSimulator.eulerLegend')}</p>
    </div>
  </section>;
}

function Riemann() {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [n,setN]=useState(4);
  const [method,setMethod]=useState<RiemannMethod>('midpoint');
  const result=riemannSquare(n,method);
  const y=(v:number)=>181-156*v/4;
  const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:5});
  if (!result) return null;
  const methods:RiemannMethod[]=['left','midpoint','right'];
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('calculusSimulator.riemann')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('calculusSimulator.riemannHelp')}</p>
    <p className="font-mono text-sm">f(x) = x²; 0 ≤ x ≤ 2</p>
    <Subdivisions id={id+'-n'} n={n} min={1} onChange={setN} label={t('calculusSimulator.subdivisions')}/>
    <div className="space-y-1">
      <label htmlFor={id+'-method'} className="block text-sm font-medium">{t('calculusSimulator.method')}</label>
      <select id={id+'-method'} value={method} onChange={e=>setMethod(e.target.value as RiemannMethod)} className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {methods.map(m=><option key={m} value={m}>{t('calculusSimulator.'+m)}</option>)}
      </select>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      <Grid max={4}/>
      {result.rectangles.map(r=><rect key={r.x} x={x(r.x)} y={y(r.height)} width={125*r.width} height={181-y(r.height)} className="fill-primary stroke-primary" fillOpacity=".18"/>)}
      <polyline points={Array.from({length:81},(_,i)=>{const a=i/40;return `${x(a)},${y(a*a)}`;}).join(' ')} fill="none" className="stroke-foreground" strokeWidth="2"/>
      <text x="305" y="198" fontSize="11" className="fill-foreground">x</text><text x="42" y="17" fontSize="11" className="fill-foreground">f(x)</text>
    </svg>
    <div className="rounded-md bg-muted p-3 space-y-1 text-sm tabular-nums">
      <p>Δx = {fmt.format(2/n)}</p>
      <p>{t('calculusSimulator.approximation')}: {fmt.format(result.approximation)}</p>
      <p>{t('calculusSimulator.exact')}: 8/3 ≈ {fmt.format(result.exact)}</p>
      <p>{t('calculusSimulator.error')}: {fmt.format(Math.abs(result.approximation-result.exact))}</p>
    </div>
  </section>;
}

function Derivative() {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [point,setPoint]=useState(1);
  const [step,setStep]=useState(0.5);
  const result=squareDerivative(point,step);
  const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:3});
  const y=(v:number)=>181-156*v/4;
  if(!result) return null;
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('calculusSimulator.derivative')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('calculusSimulator.derivativeHelp')}</p>
    <p className="font-mono text-sm">f(x) = x²; f′(x) = 2x</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1">
        <label htmlFor={id+'-point'} className="flex justify-between gap-2 text-sm font-medium">{t('calculusSimulator.derivativePoint')}<span aria-hidden="true">{fmt.format(point)}</span></label>
        <input id={id+'-point'} type="range" min={0} max={1.5} step={0.1} value={point} onChange={e=>setPoint(Number(e.target.value))} className={rangeClass}/>
      </div>
      <div className="space-y-1">
        <label htmlFor={id+'-step'} className="flex justify-between gap-2 text-sm font-medium">{t('calculusSimulator.derivativeStep')}<span aria-hidden="true">{fmt.format(step)}</span></label>
        <input id={id+'-step'} type="range" min={0.05} max={0.5} step={0.05} value={step} onChange={e=>setStep(Number(e.target.value))} className={rangeClass}/>
      </div>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      <defs><clipPath id={id+'-plot'}><rect x="42" y="25" width="250" height="156"/></clipPath></defs>
      <Grid max={4}/>
      <g clipPath={'url(#'+id+'-plot)'}>
        <polyline points={Array.from({length:81},(_,i)=>{const a=i/40;return x(a)+','+y(a*a);}).join(' ')} fill="none" className="stroke-foreground" strokeWidth="2"/>
        <line x1={x(0)} y1={y(result.value-result.exact*point)} x2={x(2)} y2={y(result.value+result.exact*(2-point))} className="stroke-muted-foreground" strokeDasharray="5 4" strokeWidth="2"/>
        <line x1={x(0)} y1={y(result.value-result.approximation*point)} x2={x(2)} y2={y(result.value+result.approximation*(2-point))} className="stroke-primary" strokeWidth="2.5"/>
        <circle cx={x(point)} cy={y(result.value)} r="4" className="fill-foreground"/>
        <circle cx={x(point+step)} cy={y(result.next)} r="4" className="fill-primary"/>
      </g>
      <text x="305" y="198" fontSize="11" className="fill-foreground">x</text><text x="42" y="17" fontSize="11" className="fill-foreground">f(x)</text>
    </svg>
    <div className="rounded-md bg-muted p-3 space-y-1 text-sm tabular-nums">
      <p>(f(x₀+h) − f(x₀)) / h</p>
      <p>{t('calculusSimulator.approximation')}: {fmt.format(result.approximation)}</p>
      <p>{t('calculusSimulator.exact')}: {fmt.format(result.exact)}</p>
      <p>{t('calculusSimulator.error')}: {fmt.format(result.error)}</p>
      <p className="text-xs text-muted-foreground">{t('calculusSimulator.derivativeLegend')}</p>
    </div>
  </section>;
}

export function CalculusSimulator({value}: {value:unknown}) {
  const kind=parseCalculusSimulator(value);
  if(kind==='euler') return <Euler/>;
  if(kind==='riemann') return <Riemann/>;
  if(kind==='derivative') return <Derivative/>;
  return null;
}
