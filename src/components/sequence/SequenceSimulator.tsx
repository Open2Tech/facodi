import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parseSimulator, quadraticSamples, vectorSum, populationSamples, linearTransform } from '@/entities/sequence/simulator';

function Parameter({ label, value, min, max, step = 1, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void;
}) {
  const id = useId();
  return <div className="space-y-1">
    <label htmlFor={id} className="flex justify-between gap-2 text-sm font-medium"><span>{label}</span><span aria-hidden="true" className="tabular-nums">{value}</span></label>
    <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))}
      className="h-9 w-full cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"/>
  </div>;
}

function Quadratic() {
  const { t } = useTranslation();
  const id = useId();
  const [a, setA] = useState(1);
  const [h, setH] = useState(0);
  const [k, setK] = useState(0);
  const samples = quadraticSamples(a,h,k);
  const extent = Math.max(4, ...samples.map(([,y]) => Math.abs(y)));
  const x = (v: number) => 160 + v * 30;
  const y = (v: number) => 110 - 90 * v / extent;
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id + '-title'} className="text-base font-semibold">{t('sequences.simQuadratic')}</h2>
    <p id={id + '-help'} className="text-sm text-muted-foreground">{t('sequences.simQuadraticHelp')}</p>
    <div className="grid gap-4 sm:grid-cols-3">
      <Parameter label="a" value={a} min={-2} max={2} step={0.5} onChange={setA}/>
      <Parameter label="h" value={h} min={-2} max={2} step={0.5} onChange={setH}/>
      <Parameter label="k" value={k} min={-4} max={4} step={0.5} onChange={setK}/>
    </div>
    <svg role="img" aria-labelledby={id + '-title'} aria-describedby={id + '-help'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {[-4,-2,0,2,4].map(v => <g key={v}><line x1={x(v)} x2={x(v)} y1={20} y2={200} className="stroke-muted-foreground" opacity=".16"/><text x={x(v)} y={214} textAnchor="middle" fontSize="10" className="fill-muted-foreground">{v}</text></g>)}
      {[-1,-0.5,0,0.5,1].map(v => <g key={v}><line x1={40} x2={280} y1={y(v*extent)} y2={y(v*extent)} className="stroke-muted-foreground" opacity=".16"/><text x={34} y={y(v*extent)+3} textAnchor="end" fontSize="10" className="fill-muted-foreground">{Number((v*extent).toPrecision(3))}</text></g>)}
      <path d="M40 110 H280 M160 20 V200" fill="none" className="stroke-foreground" strokeWidth="1.2"/>
      <polyline points={samples.map(([px,py]) => `${x(px)},${y(py)}`).join(' ')} fill="none" className="stroke-primary" strokeWidth="2.5" strokeLinejoin="round"/>
      {a !== 0 && <circle cx={x(h)} cy={y(k)} r="4" className="fill-background stroke-foreground" strokeWidth="2"/>}
      <text x="292" y="106" fontSize="11" className="fill-foreground">x</text><text x="168" y="17" fontSize="11" className="fill-foreground">y</text>
    </svg>
    <div className="space-y-1 rounded-md bg-muted p-3 text-sm">
      <p className="font-mono">f(x) = {a}(x − ({h}))² + ({k})</p>
      <p>{a === 0 ? t('sequences.simConstant') : t('sequences.simVertex', {h,k})}</p>
      <p className="text-xs text-muted-foreground">{t('sequences.simAutoScale')}</p>
    </div>
  </section>;
}

function Vectors() {
  const { t } = useTranslation();
  const id = useId();
  const [ux,setUx] = useState(2), [uy,setUy] = useState(1);
  const [vx,setVx] = useState(1), [vy,setVy] = useState(2);
  const sum = vectorSum(ux,uy,vx,vy);
  const x = (v: number) => 160 + 13*v, y = (v: number) => 110 - 13*v;
  const arrows = [{x1:0,y1:0,x2:ux,y2:uy,key:'u'},{x1:ux,y1:uy,x2:sum.x,y2:sum.y,key:'v'},{x1:0,y1:0,x2:sum.x,y2:sum.y,key:'r'}];
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('sequences.simVectors')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('sequences.simVectorsHelp')}</p>
    <div className="grid grid-cols-2 gap-4">
      <Parameter label="uₓ" value={ux} min={-3} max={3} onChange={setUx}/>
      <Parameter label="uᵧ" value={uy} min={-3} max={3} onChange={setUy}/>
      <Parameter label="vₓ" value={vx} min={-3} max={3} onChange={setVx}/>
      <Parameter label="vᵧ" value={vy} min={-3} max={3} onChange={setVy}/>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      <defs><marker id={id+'-arrow'} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" className="fill-foreground"/></marker></defs>
      {Array.from({length:13},(_,i)=>i-6).map(v => <g key={v}><line x1={x(v)} x2={x(v)} y1={y(-6)} y2={y(6)} className="stroke-muted-foreground" opacity=".16"/><line x1={x(-6)} x2={x(6)} y1={y(v)} y2={y(v)} className="stroke-muted-foreground" opacity=".16"/></g>)}
      <path d="M75 110 H245 M160 25 V195" className="stroke-foreground" fill="none"/>
      {arrows.map(p=>p.x1===p.x2&&p.y1===p.y2 ? null : <line key={p.key} x1={x(p.x1)} y1={y(p.y1)} x2={x(p.x2)} y2={y(p.y2)} className={p.key==='r'?'stroke-primary':'stroke-foreground'} strokeWidth={p.key==='r'?3:1.7} strokeDasharray={p.key==='v'?'4 3':undefined} markerEnd={`url(#${id}-arrow)`}/>)}
      <circle cx={x(sum.x)} cy={y(sum.y)} r="4" className="fill-background stroke-primary" strokeWidth="2"/>
      <text x="250" y="108" fontSize="11" className="fill-foreground">x</text><text x="166" y="22" fontSize="11" className="fill-foreground">y</text>
      <text x="82" y="210" textAnchor="middle" fontSize="10" className="fill-muted-foreground">−6</text><text x="238" y="210" textAnchor="middle" fontSize="10" className="fill-muted-foreground">6</text>
    </svg>
    <div className="space-y-1 rounded-md bg-muted p-3 text-sm tabular-nums">
      <p>u = ({ux}, {uy}); v = ({vx}, {vy})</p>
      <p className="font-semibold">u + v = ({sum.x}, {sum.y})</p>
      <p>‖u + v‖ ≈ {Number(sum.magnitude.toFixed(4))}</p>
      <p className="text-xs text-muted-foreground">{t('sequences.simVectorLegend')}</p>
    </div>
  </section>;
}

function Population() {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [rate,setRate] = useState(0.15);
  const [capacity,setCapacity] = useState(300);
  const {exponential,logistic} = populationSamples(rate,capacity);
  const max = Math.max(capacity,...exponential.map(([,v])=>v));
  const x = (v:number)=>42+254*v/20, y = (v:number)=>181-150*v/max;
  const fmt = new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:1});
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('sequences.simPopulation')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('sequences.simPopulationHelp')}</p>
    <div className="grid gap-4 sm:grid-cols-2">
      <Parameter label={t('sequences.simGrowthRate')} value={rate} min={0} max={0.3} step={0.05} onChange={setRate}/>
      <Parameter label={t('sequences.simCapacity')} value={capacity} min={100} max={1000} step={50} onChange={setCapacity}/>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {[0,0.25,0.5,0.75,1].map(v=><g key={v}><line x1={42} x2={296} y1={y(v*max)} y2={y(v*max)} className="stroke-muted-foreground" opacity=".15"/><text x={37} y={y(v*max)+3} textAnchor="end" fontSize="9" className="fill-muted-foreground">{Math.round(v*max)}</text></g>)}
      {[0,5,10,15,20].map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1={31} y2={181} className="stroke-muted-foreground" opacity=".15"/><text x={x(v)} y={196} textAnchor="middle" fontSize="10" className="fill-muted-foreground">{v}</text></g>)}
      <path d="M42 31 V181 H296" fill="none" className="stroke-foreground"/>
      <line x1={42} x2={296} y1={y(capacity)} y2={y(capacity)} className="stroke-muted-foreground" strokeDasharray="2 3"/>
      <polyline points={exponential.map(([a,b])=>`${x(a)},${y(b)}`).join(' ')} fill="none" className="stroke-foreground" strokeDasharray="6 4" strokeWidth="2"/>
      <polyline points={logistic.map(([a,b])=>`${x(a)},${y(b)}`).join(' ')} fill="none" className="stroke-primary" strokeWidth="2.5"/>
      <text x="169" y="212" textAnchor="middle" fontSize="11" className="fill-foreground">t</text><text x="42" y="18" fontSize="11" className="fill-foreground">N(t)</text>
    </svg>
    <div className="rounded-md bg-muted p-3 text-sm tabular-nums">
      <p>N(0) = 50</p>
      <p>{t('sequences.simExponential')}: {fmt.format(exponential[40][1])}</p>
      <p>{t('sequences.simLogistic')}: {fmt.format(logistic[40][1])}</p>
      <p className="mt-2 text-xs text-muted-foreground">{t('sequences.simPopulationLegend')}</p>
    </div>
  </section>;
}

function LinearTransformation() {
  const {t} = useTranslation();
  const id = useId();
  const [a,setA] = useState(1), [b,setB] = useState(0);
  const [c,setC] = useState(0), [d,setD] = useState(1);
  const {corners,determinant} = linearTransform(a,b,c,d);
  const x = (v:number)=>160+19*v, y = (v:number)=>110-19*v;
  const polygon = (points: number[][])=>points.map(([u,v])=>`${x(u)},${y(v)}`).join(' ');
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('sequences.simLinear')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('sequences.simLinearHelp')}</p>
    <div className="grid grid-cols-2 gap-4">
      <Parameter label="a₁₁" value={a} min={-2} max={2} step={0.5} onChange={setA}/>
      <Parameter label="a₁₂" value={b} min={-2} max={2} step={0.5} onChange={setB}/>
      <Parameter label="a₂₁" value={c} min={-2} max={2} step={0.5} onChange={setC}/>
      <Parameter label="a₂₂" value={d} min={-2} max={2} step={0.5} onChange={setD}/>
    </div>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      {Array.from({length:9},(_,i)=>i-4).map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1={y(-4)} y2={y(4)} className="stroke-muted-foreground" opacity=".18"/><line x1={x(-4)} x2={x(4)} y1={y(v)} y2={y(v)} className="stroke-muted-foreground" opacity=".18"/></g>)}
      <path d="M77 110 H243 M160 27 V193" className="stroke-foreground" fill="none"/>
      <polygon points={polygon([[0,0],[1,0],[1,1],[0,1]])} className="stroke-foreground" strokeDasharray="4 3" fill="none"/>
      <polygon points={polygon(corners)} className="stroke-primary fill-primary" fillOpacity=".18" strokeWidth="2.5"/>
      {corners.map(([u,v],i)=><circle key={i} cx={x(u)} cy={y(v)} r="2.5" className="fill-primary"/>)}
      <text x="249" y="108" fontSize="11" className="fill-foreground">x</text><text x="166" y="23" fontSize="11" className="fill-foreground">y</text>
      <text x={x(-4)} y="207" textAnchor="middle" fontSize="10" className="fill-muted-foreground">−4</text><text x={x(4)} y="207" textAnchor="middle" fontSize="10" className="fill-muted-foreground">4</text>
    </svg>
    <div className="rounded-md bg-muted p-3 space-y-1 text-sm tabular-nums">
      <p>T(x,y) = ({a}x + ({b})y, {c}x + ({d})y)</p>
      <p>det(A) = {determinant}</p>
      <p>{t('sequences.simAreaFactor')}: {Math.abs(determinant)}</p>
      <p>{t(determinant===0?'sequences.simSingular':determinant<0?'sequences.simReversed':'sequences.simPreserved')}</p>
      <p className="text-xs text-muted-foreground">{t('sequences.simLinearLegend')}</p>
    </div>
  </section>;
}

export function SequenceSimulator({ value }: { value: unknown }) {
  const kind = parseSimulator(value);
  if (kind === 'quadratic') return <Quadratic/>;
  if (kind === 'vector_sum') return <Vectors/>;
  if (kind === 'population') return <Population/>;
  if (kind === 'linear_transform') return <LinearTransformation/>;
  return null;
}
