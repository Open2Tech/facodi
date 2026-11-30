import {useId,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {conditionalProbability,seriesCircuit,firstLaw,parseAppliedSimulator} from '@/entities/sequence/appliedSimulator';

function Parameter({label,value,min,max,step,onChange,suffix=''}:{label:string;value:number;min:number;max:number;step:number;onChange:(v:number)=>void;suffix?:string}) {
  const id=useId();
  return <div className="space-y-1">
    <label htmlFor={id} className="flex justify-between gap-2 text-sm font-medium">{label}<span aria-hidden="true" className="tabular-nums">{value}{suffix}</span></label>
    <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))} className="h-9 w-full cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"/>
  </div>;
}

function Bayes() {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [prior,setPrior]=useState(20), [givenA,setGivenA]=useState(80), [givenNotA,setGivenNotA]=useState(10);
  const result=conditionalProbability(prior,givenA,givenNotA)!;
  const pct=new Intl.NumberFormat(i18n.resolvedLanguage,{style:'percent',maximumFractionDigits:2});
  const segments=[{label:'A ∩ B',value:result.both},{label:'Aᶜ ∩ B',value:result.other},{label:'Bᶜ',value:Math.max(0,1-result.total)}];
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('appliedSimulator.bayes')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('appliedSimulator.bayesHelp')}</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <Parameter label="P(A)" value={prior} min={0} max={100} step={5} suffix="%" onChange={setPrior}/>
      <Parameter label="P(B | A)" value={givenA} min={0} max={100} step={5} suffix="%" onChange={setGivenA}/>
      <Parameter label="P(B | Aᶜ)" value={givenNotA} min={0} max={100} step={5} suffix="%" onChange={setGivenNotA}/>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 156" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {segments.map((s,i)=><g key={s.label}>
        <text x="10" y={28+i*48} fontSize="11" className="fill-foreground">{s.label}</text>
        <rect x="10" y={34+i*48} width="240" height="13" rx="2" className="fill-muted"/>
        <rect x="10" y={34+i*48} width={240*s.value} height="13" rx="2" className={i===0?'fill-primary':i===1?'fill-foreground':'fill-muted-foreground'}/>
        <text x="310" y={44+i*48} textAnchor="end" fontSize="11" className="fill-foreground">{pct.format(s.value)}</text>
      </g>)}
    </svg>
    <dl className="grid grid-cols-2 gap-3 rounded-md bg-muted p-3 text-sm tabular-nums">
      <div><dt>P(B)</dt><dd className="font-semibold">{pct.format(result.total)}</dd></div>
      <div><dt>P(A | B)</dt><dd className="font-semibold">{result.posterior===null?t('appliedSimulator.undefined'):pct.format(result.posterior)}</dd></div>
    </dl>
    <p className="text-xs text-muted-foreground">{t('appliedSimulator.bayesFormula')}</p>
  </section>;
}

function Circuit() {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [voltage,setVoltage]=useState(12), [r1,setR1]=useState(10), [r2,setR2]=useState(20);
  const result=seriesCircuit(voltage,r1,r2)!;
  const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:3});
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('appliedSimulator.circuit')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('appliedSimulator.circuitHelp')}</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <Parameter label={t('appliedSimulator.voltage')} value={voltage} min={0} max={12} step={1} suffix=" V" onChange={setVoltage}/>
      <Parameter label="R₁ (Ω)" value={r1} min={5} max={100} step={5} onChange={setR1}/>
      <Parameter label="R₂ (Ω)" value={r2} min={5} max={100} step={5} onChange={setR2}/>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 180" className="mx-auto w-full max-w-xl rounded-md bg-background">
      <path d="M30 75 V35 H75 M145 35 H175 M245 35 H290 V145 H30 V95" fill="none" className="stroke-foreground" strokeWidth="2"/>
      <path d="M14 75 H46 M22 95 H38" className="stroke-foreground" strokeWidth="2.5"/>
      <rect x="75" y="23" width="70" height="24" className="fill-muted stroke-foreground" strokeWidth="1.5"/>
      <rect x="175" y="23" width="70" height="24" className="fill-muted stroke-foreground" strokeWidth="1.5"/>
      <text x="110" y="39" textAnchor="middle" fontSize="11" className="fill-foreground">R₁</text>
      <text x="210" y="39" textAnchor="middle" fontSize="11" className="fill-foreground">R₂</text>
      <text x="110" y="64" textAnchor="middle" fontSize="11" className="fill-foreground">{fmt.format(result.v1)} V</text>
      <text x="210" y="64" textAnchor="middle" fontSize="11" className="fill-foreground">{fmt.format(result.v2)} V</text>
      <text x="48" y="84" fontSize="12" className="fill-foreground">{voltage} V</text>
      {voltage>0&&<path d="M140 145 H100 L108 140 M100 145 L108 150" fill="none" className="stroke-primary" strokeWidth="2.5"/>}
      <text x="160" y="130" textAnchor="middle" fontSize="12" className="fill-foreground">I = {fmt.format(result.current)} A</text>
    </svg>
    <div className="rounded-md bg-muted p-3 space-y-1 text-sm tabular-nums">
      <p>R = R₁ + R₂ = {result.resistance} Ω</p>
      <p>I = {fmt.format(result.current)} A</p>
      <p>V₁ + V₂ = {fmt.format(result.v1)} + {fmt.format(result.v2)} = {voltage} V</p>
      <p>P = {fmt.format(result.power)} W</p>
    </div>
  </section>;
}
function FirstLaw() {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [heat,setHeat]=useState(300),[work,setWork]=useState(100);
  const result=firstLaw(heat,work)!;
  const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{signDisplay:'exceptZero'});
  const arrow=(from:number,to:number,y:number)=>`M${from} ${y} H${to} m${from<to?-8:8} -6 l${from<to?8:-8} 6 l${from<to?-8:8} 6`;
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('appliedSimulator.firstLaw')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('appliedSimulator.firstLawHelp')}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <Parameter label={t('appliedSimulator.heat')} value={heat} min={-1000} max={1000} step={50} suffix=" J" onChange={setHeat}/>
      <Parameter label={t('appliedSimulator.work')} value={work} min={-1000} max={1000} step={50} suffix=" J" onChange={setWork}/>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 180" className="mx-auto w-full max-w-xl rounded-md bg-background">
      <rect x="105" y="42" width="110" height="96" rx="4" className="fill-muted stroke-foreground" strokeWidth="1.5"/>
      <text x="160" y="65" textAnchor="middle" fontSize="11" className="fill-foreground">{t('appliedSimulator.system')}</text>
      <text x="160" y="96" textAnchor="middle" fontSize="13" className="fill-foreground">ΔU</text>
      <text x="160" y="117" textAnchor="middle" fontSize="13" className="fill-foreground">{fmt.format(result.deltaU)} J</text>
      <text x="53" y="67" textAnchor="middle" fontSize="12" className="fill-foreground">Q</text>
      <text x="267" y="67" textAnchor="middle" fontSize="12" className="fill-foreground">W</text>
      {heat!==0&&<path d={heat>0?arrow(10,101,90):arrow(101,10,90)} fill="none" className="stroke-primary" strokeWidth={1.5+Math.abs(heat)/500}/>}
      {work!==0&&<path d={work>0?arrow(219,310,90):arrow(310,219,90)} fill="none" className="stroke-foreground" strokeWidth={1.5+Math.abs(work)/500}/>}
      <text x="53" y="116" textAnchor="middle" fontSize="11" className="fill-foreground">{fmt.format(heat)} J</text>
      <text x="267" y="116" textAnchor="middle" fontSize="11" className="fill-foreground">{fmt.format(work)} J</text>
      <text x="160" y="160" textAnchor="middle" fontSize="12" className="fill-foreground">ΔU = Q − W</text>
    </svg>
    <dl className="grid grid-cols-2 gap-3 rounded-md bg-muted p-3 text-sm tabular-nums">
      <div><dt>{t('appliedSimulator.energyChange')}</dt><dd className="font-semibold" aria-live="polite">ΔU = {fmt.format(result.deltaU)} J</dd></div>
      <div><dt>{t('appliedSimulator.balance')}</dt><dd className="font-semibold">{t(result.deltaU>0?'appliedSimulator.increase':result.deltaU<0?'appliedSimulator.decrease':'appliedSimulator.unchanged')}</dd></div>
    </dl>
    <p className="text-xs text-muted-foreground">{t('appliedSimulator.firstLawNotice')}</p>
  </section>;
}
export function AppliedSimulator({value}:{value:unknown}) {
  const kind=parseAppliedSimulator(value);
  if(kind==='bayes') return <Bayes/>;
  if(kind==='series_circuit') return <Circuit/>;
  if(kind==='first_law') return <FirstLaw/>;
  return null;
}
