import {useId,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {conditionalProbability,seriesCircuit,firstLaw,descriptiveStats,idealGas,marketEquilibrium,breakEven,parseAppliedSimulator} from '@/entities/sequence/appliedSimulator';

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
function DescriptiveStatistics() {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [values,setValues]=useState([10,20,30,40,50]);
  const result=descriptiveStats(values)!;
  const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:2});
  const x=(n:number)=>22+276*n/100;
  const measures=[['mean',result.mean],['median',result.median],['range',result.range],['variance',result.variance],['stdDeviation',result.standardDeviation]] as const;
  const stacked=values.map((value,index)=>({value,level:values.slice(0,index).filter(v=>v===value).length}));
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('appliedSimulator.descriptiveStats')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('appliedSimulator.descriptiveStatsHelp')}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {values.map((value,index)=><Parameter key={index} label={t('appliedSimulator.observation',{number:index+1})} value={value} min={0} max={100} step={5} onChange={n=>setValues(old=>old.map((v,i)=>i===index?n:v))}/>)}
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 180" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {[0,25,50,75,100].map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1="20" y2="145" className="stroke-muted-foreground" opacity=".15"/><text x={x(v)} y="163" textAnchor="middle" fontSize="10" className="fill-muted-foreground">{v}</text></g>)}
      <line x1="22" x2="298" y1="145" y2="145" className="stroke-foreground"/>
      <line x1={x(result.mean)} x2={x(result.mean)} y1="20" y2="145" className="stroke-primary" strokeWidth="2.5"/>
      <line x1={x(result.median)} x2={x(result.median)} y1="20" y2="145" className="stroke-foreground" strokeWidth="1.5" strokeDasharray="5 4"/>
      {stacked.map(({value,level},index)=><circle key={index} cx={x(value)} cy={133-20*level} r="6" className="fill-background stroke-foreground" strokeWidth="2"/>)}
    </svg>
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      <span><span className="mr-1 inline-block w-5 border-t-2 border-primary" aria-hidden="true"/>{t('appliedSimulator.mean')}</span>
      <span><span className="mr-1 inline-block w-5 border-t-2 border-dashed border-foreground" aria-hidden="true"/>{t('appliedSimulator.median')}</span>
    </div>
    <p className="text-sm tabular-nums">{t('appliedSimulator.sorted')}: {result.sorted.join(', ')}</p>
    <dl className="grid grid-cols-2 gap-3 rounded-md bg-muted p-3 text-sm tabular-nums sm:grid-cols-3" aria-live="polite">
      {measures.map(([key,value])=><div key={key}><dt>{t('appliedSimulator.'+key)}</dt><dd className="font-semibold">{fmt.format(value)}</dd></div>)}
    </dl>
    <button type="button" onClick={()=>setValues([10,20,30,40,50])} className="min-h-11 border border-input px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t('appliedSimulator.resetObservations')}</button>
    <p className="text-xs text-muted-foreground">{t('appliedSimulator.descriptiveStatsNotice')}</p>
  </section>;
}
function IdealGas() {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [amount,setAmount]=useState(1),[temperature,setTemperature]=useState(300),[volume,setVolume]=useState(20);
  const result=idealGas(amount,temperature,volume)!;
  const maxP=idealGas(amount,temperature,5)!.pressure;
  const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:2});
  const x=(v:number)=>52+246*(v-5)/45;
  const y=(p:number)=>160-132*p/maxP;
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('appliedSimulator.idealGas')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('appliedSimulator.idealGasHelp')}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <Parameter label={t('appliedSimulator.gasAmount')} value={amount} min={0.5} max={3} step={0.5} suffix=" mol" onChange={setAmount}/>
      <Parameter label={t('appliedSimulator.gasTemperature')} value={temperature} min={250} max={600} step={10} suffix=" K" onChange={setTemperature}/>
      <Parameter label={t('appliedSimulator.gasVolume')} value={volume} min={5} max={50} step={5} suffix=" L" onChange={setVolume}/>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 200" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {[0,.25,.5,.75,1].map(v=><g key={v}>
        <line x1="52" x2="298" y1={y(v*maxP)} y2={y(v*maxP)} className="stroke-muted-foreground" opacity=".15"/>
        <text x="47" y={y(v*maxP)+4} textAnchor="end" fontSize="10" className="fill-muted-foreground">{fmt.format(v*maxP)}</text>
      </g>)}
      {[5,10,20,30,40,50].map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1="28" y2="160" className="stroke-muted-foreground" opacity=".15"/><text x={x(v)} y="177" textAnchor="middle" fontSize="10" className="fill-muted-foreground">{v}</text></g>)}
      <path d="M52 28 V160 H298" fill="none" className="stroke-foreground"/>
      <polyline points={Array.from({length:91},(_,i)=>{const v=5+i/2;return x(v)+','+y(idealGas(amount,temperature,v)!.pressure);}).join(' ')} className="stroke-primary" strokeWidth="2.5" fill="none"/>
      <path d={`M${x(volume)} 160 V${y(result.pressure)} H52`} className="stroke-muted-foreground" strokeDasharray="4 4" fill="none"/>
      <circle cx={x(volume)} cy={y(result.pressure)} r="5" className="fill-background stroke-foreground" strokeWidth="2"/>
      <text x="52" y="16" fontSize="11" className="fill-foreground">P (kPa)</text>
      <text x="298" y="193" textAnchor="end" fontSize="11" className="fill-foreground">V (L)</text>
    </svg>
    <dl className="rounded-md bg-muted p-3 text-sm tabular-nums" aria-live="polite">
      <dt>{t('appliedSimulator.gasPressure')}</dt><dd className="font-semibold">{fmt.format(result.pressure)} kPa</dd>
    </dl>
    <p className="font-mono text-sm">PV = nRT; R ≈ 8.31446 J/(mol·K)</p>
    <p className="text-xs text-muted-foreground">{t('appliedSimulator.idealGasNotice')}</p>
  </section>;
}
function MarketEquilibrium() {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [a,setA]=useState(100),[b,setB]=useState(20),[price,setPrice]=useState(60);
  const result=marketEquilibrium(a,b,price)!;
  const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:2});
  const x=(q:number)=>44+252*q/120;
  const y=(p:number)=>168-144*p/120;
  const status=result.excessDemand>0?'shortage':result.excessDemand<0?'surplus':'marketBalanced';
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('appliedSimulator.marketEquilibrium')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('appliedSimulator.marketEquilibriumHelp')}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <Parameter label={t('appliedSimulator.demandIntercept')} value={a} min={60} max={120} step={10} onChange={setA}/>
      <Parameter label={t('appliedSimulator.supplyIntercept')} value={b} min={0} max={40} step={10} onChange={setB}/>
      <Parameter label={t('appliedSimulator.marketPrice')} value={price} min={0} max={120} step={5} onChange={setPrice}/>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 206" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {[0,30,60,90,120].map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1="24" y2="168" className="stroke-muted-foreground" opacity=".15"/><line x1="44" x2="296" y1={y(v)} y2={y(v)} className="stroke-muted-foreground" opacity=".15"/><text x={x(v)} y="185" textAnchor="middle" fontSize="10" className="fill-muted-foreground">{v}</text><text x="38" y={y(v)+4} textAnchor="end" fontSize="10" className="fill-muted-foreground">{v}</text></g>)}
      <path d="M44 24 V168 H296" fill="none" className="stroke-foreground"/>
      <line x1={x(0)} y1={y(a)} x2={x(a)} y2={y(0)} className="stroke-primary" strokeWidth="2.5"/>
      <line x1={x(0)} y1={y(b)} x2={x(120-b)} y2={y(120)} className="stroke-foreground" strokeWidth="2.5" strokeDasharray="7 4"/>
      <line x1="44" x2="296" y1={y(price)} y2={y(price)} className="stroke-muted-foreground" strokeDasharray="2 3"/>
      <circle cx={x(result.demand)} cy={y(price)} r="4" className="fill-background stroke-primary" strokeWidth="2"/>
      <rect x={x(result.supply)-3} y={y(price)-3} width="6" height="6" className="fill-background stroke-foreground" strokeWidth="1.5"/>
      <circle cx={x(result.equilibriumQuantity)} cy={y(result.equilibriumPrice)} r="5" className="fill-primary stroke-background" strokeWidth="2"/>
      <text x="44" y="15" fontSize="11" className="fill-foreground">P</text><text x="306" y="185" textAnchor="end" fontSize="11" className="fill-foreground">Q</text>
    </svg>
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      <span><span className="mr-1 inline-block w-5 border-t-2 border-primary" aria-hidden="true"/>{t('appliedSimulator.marketDemand')}</span>
      <span><span className="mr-1 inline-block w-5 border-t-2 border-dashed border-foreground" aria-hidden="true"/>{t('appliedSimulator.marketSupply')}</span>
    </div>
    <dl className="grid grid-cols-2 gap-3 rounded-md bg-muted p-3 text-sm tabular-nums" aria-live="polite">
      <div><dt>{t('appliedSimulator.equilibriumPrice')}</dt><dd className="font-semibold">{fmt.format(result.equilibriumPrice)}</dd></div>
      <div><dt>{t('appliedSimulator.equilibriumQuantity')}</dt><dd className="font-semibold">{fmt.format(result.equilibriumQuantity)}</dd></div>
      <div><dt>{t('appliedSimulator.marketDemand')}</dt><dd className="font-semibold">{fmt.format(result.demand)}</dd></div>
      <div><dt>{t('appliedSimulator.marketSupply')}</dt><dd className="font-semibold">{fmt.format(result.supply)}</dd></div>
      <div className="col-span-2"><dt>{t('appliedSimulator.marketBalance')}</dt><dd className="font-semibold">{t('appliedSimulator.'+status)}{result.excessDemand!==0?': '+fmt.format(Math.abs(result.excessDemand)):''}</dd></div>
    </dl>
    <p className="font-mono text-sm">Qd = max(0, {a} − P); Qs = max(0, P − {b})</p>
    <p className="text-xs text-muted-foreground">{t('appliedSimulator.marketNotice')}</p>
  </section>;
}
function BreakEven() {
  const {t,i18n}=useTranslation();
  const id=useId();
  const [fixed,setFixed]=useState(600),[price,setPrice]=useState(20),[variable,setVariable]=useState(10),[quantity,setQuantity]=useState(80);
  const result=breakEven(fixed,price,variable,quantity)!;
  const money=new Intl.NumberFormat(i18n.resolvedLanguage,{style:'currency',currency:'EUR',maximumFractionDigits:0});
  const number=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:2});
  const top=Math.max(price*200,fixed+variable*200);
  const x=(q:number)=>64+234*q/200;
  const y=(v:number)=>160-132*v/top;
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('appliedSimulator.breakEven')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('appliedSimulator.breakEvenHelp')}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <Parameter label={t('appliedSimulator.fixedCosts')} value={fixed} min={100} max={2000} step={100} suffix=" €" onChange={setFixed}/>
      <Parameter label={t('appliedSimulator.unitPrice')} value={price} min={5} max={50} step={5} suffix=" €" onChange={setPrice}/>
      <Parameter label={t('appliedSimulator.variableCost')} value={variable} min={0} max={50} step={5} suffix=" €" onChange={setVariable}/>
      <Parameter label={t('appliedSimulator.salesVolume')} value={quantity} min={0} max={200} step={10} onChange={setQuantity}/>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 200" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {[0,.25,.5,.75,1].map(f=><g key={f}><line x1="64" x2="298" y1={y(f*top)} y2={y(f*top)} className="stroke-muted-foreground" opacity=".15"/><text x="58" y={y(f*top)+4} fontSize="10" textAnchor="end" className="fill-muted-foreground">{number.format(f*top)}</text></g>)}
      {[0,50,100,150,200].map(q=><text key={q} x={x(q)} y="177" textAnchor="middle" fontSize="10" className="fill-muted-foreground">{q}</text>)}
      <path d="M64 28 V160 H298" fill="none" className="stroke-foreground"/>
      <line x1={x(0)} y1={y(0)} x2={x(200)} y2={y(price*200)} className="stroke-primary" strokeWidth="2.5"/>
      <line x1={x(0)} y1={y(fixed)} x2={x(200)} y2={y(fixed+variable*200)} className="stroke-foreground" strokeWidth="2.5" strokeDasharray="7 4"/>
      <line x1={x(quantity)} x2={x(quantity)} y1="28" y2="160" className="stroke-muted-foreground" strokeDasharray="2 3"/>
      {result.threshold!==null&&result.threshold<=200&&<circle cx={x(result.threshold)} cy={y(price*result.threshold)} r="5" className="fill-background stroke-primary" strokeWidth="2"/>}
      <text x="64" y="16" fontSize="11" className="fill-foreground">€</text><text x="298" y="193" textAnchor="end" fontSize="11" className="fill-foreground">Q</text>
    </svg>
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      <span><span className="mr-1 inline-block w-5 border-t-2 border-primary" aria-hidden="true"/>{t('appliedSimulator.salesRevenue')}</span>
      <span><span className="mr-1 inline-block w-5 border-t-2 border-dashed border-foreground" aria-hidden="true"/>{t('appliedSimulator.totalCosts')}</span>
    </div>
    <dl className="grid grid-cols-2 gap-3 rounded-md bg-muted p-3 text-sm tabular-nums" aria-live="polite">
      {([{label:'salesRevenue',value:result.revenue},{label:'totalCosts',value:result.totalCost},{label:'unitContribution',value:result.contribution},{label:'operatingResult',value:result.profit}]).map(metric=><div key={metric.label}><dt>{t('appliedSimulator.'+metric.label)}</dt><dd className="font-semibold">{money.format(metric.value)}</dd></div>)}
      <div className="col-span-2"><dt>{t('appliedSimulator.breakEvenQuantity')}</dt><dd className="font-semibold">{result.threshold===null?t('appliedSimulator.noBreakEven'):number.format(result.threshold)}</dd></div>
      {result.minimumUnits!==null&&<div className="col-span-2"><dt>{t('appliedSimulator.minimumSales')}</dt><dd className="font-semibold">{number.format(result.minimumUnits)}</dd></div>}
    </dl>
    {result.threshold!==null&&result.threshold>200&&<p className="text-sm text-muted-foreground">{t('appliedSimulator.breakEvenOutside')}</p>}
    <p className="font-mono text-sm">Q* = F/(P − CVu)</p>
    <p className="text-xs text-muted-foreground">{t('appliedSimulator.breakEvenNotice')}</p>
  </section>;
}
export function AppliedSimulator({value}:{value:unknown}) {
  const kind=parseAppliedSimulator(value);
  if(kind==='bayes') return <Bayes/>;
  if(kind==='series_circuit') return <Circuit/>;
  if(kind==='first_law') return <FirstLaw/>;
  if(kind==='descriptive_stats') return <DescriptiveStatistics/>;
  if(kind==='ideal_gas') return <IdealGas/>;
  if(kind==='market_equilibrium') return <MarketEquilibrium/>;
  if(kind==='break_even') return <BreakEven/>;
  return null;
}
