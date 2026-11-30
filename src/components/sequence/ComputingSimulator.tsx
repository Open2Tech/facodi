import {useId,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {bubbleSortFrames,searchFrames,insertionSortFrames,parseComputingSimulator} from '@/entities/sequence/computingSimulator';

const datasets={mixed:[6,3,8,2,5,1],sorted:[1,2,3,4,5,6],reversed:[6,5,4,3,2,1],duplicates:[4,2,4,1,2,1]} as const;
type Dataset=keyof typeof datasets;
const datasetKeys=Object.keys(datasets) as Dataset[];

function BubbleSort() {
  const {t}=useTranslation();
  const id=useId();
  const [dataset,setDataset]=useState<Dataset>('mixed'),[step,setStep]=useState(0);
  const frames=bubbleSortFrames(datasets[dataset]);
  const frame=frames[step];
  const maxStep=frames.length-1;
  const status=frame.done?'done':frame.compared?(frame.swapped?'swapped':'kept'):'initial';
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-base font-semibold">{t('computingSimulator.bubbleSort')}</h2>
    <p id={id+'-help'} className="text-sm text-muted-foreground">{t('computingSimulator.bubbleSortHelp')}</p>
    <label htmlFor={id+'-dataset'} className="block text-sm font-medium">{t('computingSimulator.dataset')}</label>
    <select id={id+'-dataset'} value={dataset} onChange={e=>{const next=datasetKeys.find(k=>k===e.target.value);if(next){setDataset(next);setStep(0);}}}
      className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {datasetKeys.map(key=><option key={key} value={key}>{t('computingSimulator.'+key)}</option>)}
    </select>
    <svg role="img" aria-labelledby={id+'-title'} aria-describedby={id+'-help'} viewBox="0 0 320 180" className="mx-auto w-full max-w-xl rounded-md bg-background">
      <line x1="12" x2="308" y1="150" y2="150" className="stroke-muted-foreground"/>
      {frame.values.map((value,index)=>{
        const x=18+index*49,h=value*14;
        const active=frame.compared?.includes(index);
        return <g key={index}><rect x={x} y={150-h} width="38" height={h} rx="2" className={active?'fill-primary stroke-foreground':'fill-muted stroke-muted-foreground'} strokeWidth={active?2:1}/>
          <text x={x+19} y={145-h} textAnchor="middle" fontSize="12" className="fill-foreground">{value}</text>
          <text x={x+19} y="167" textAnchor="middle" fontSize="10" className="fill-muted-foreground">{index}</text></g>;
      })}
    </svg>
    <p className="text-sm font-mono tabular-nums">[{frame.values.join(', ')}]</p>
    <div className="grid grid-cols-2 gap-3 rounded-md bg-muted p-3 text-sm tabular-nums">
      <div><p>{t('computingSimulator.comparisons')}</p><p className="font-semibold" data-testid="sort-comparisons">{frame.comparisons}</p></div>
      <div><p>{t('computingSimulator.swaps')}</p><p className="font-semibold" data-testid="sort-swaps">{frame.swaps}</p></div>
    </div>
    <p role="status" className="text-sm font-medium">{t('computingSimulator.'+status)}{frame.compared?' ('+frame.compared.join(', ')+')':''}</p>
    <label htmlFor={id+'-step'} className="flex justify-between gap-2 text-sm font-medium">{t('computingSimulator.step')}<span aria-hidden="true">{step}/{maxStep}</span></label>
    <input id={id+'-step'} type="range" min={0} max={maxStep} value={step} onChange={e=>setStep(Number(e.target.value))} className="h-9 w-full cursor-pointer accent-primary focus-visible:ring-2 focus-visible:ring-ring"/>
    <div className="flex flex-wrap gap-2">
      {([{key:'previous',action:()=>setStep(s=>Math.max(0,s-1)),disabled:step===0},{key:'next',action:()=>setStep(s=>Math.min(maxStep,s+1)),disabled:step===maxStep},{key:'reset',action:()=>setStep(0),disabled:step===0}] as const).map(control=>
        <button key={control.key} type="button" disabled={control.disabled} onClick={control.action} className="min-h-11 border border-input px-3 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">{t('computingSimulator.'+control.key)}</button>)}
    </div>
    <p className="text-xs text-muted-foreground">{t('computingSimulator.bubbleSortNotice')}</p>
  </section>;
}
function SearchAlgorithms() {
  const {t}=useTranslation();
  const id=useId();
  const values=[2,4,6,8,10,12,14,16];
  const [target,setTarget]=useState(16),[step,setStep]=useState(0);
  const methods=['linear','binary'] as const;
  const traces=methods.map(method=>searchFrames(values,target,method));
  const maxStep=Math.max(...traces.map(trace=>trace.length-1));
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 className="text-base font-semibold">{t('computingSimulator.searchAlgorithms')}</h2>
    <p className="text-sm text-muted-foreground">{t('computingSimulator.searchAlgorithmsHelp')}</p>
    <label htmlFor={id+'-target'} className="flex justify-between gap-2 text-sm font-medium">{t('computingSimulator.target')}<span aria-hidden="true">{target}</span></label>
    <input id={id+'-target'} type="range" min={0} max={18} value={target} onChange={e=>{setTarget(Number(e.target.value));setStep(0);}} className="h-9 w-full cursor-pointer accent-primary focus-visible:ring-2 focus-visible:ring-ring"/>
    {methods.map((method,i)=>{
      const trace=traces[i],frame=trace[Math.min(step,trace.length-1)];
      return <section key={method} aria-label={t('computingSimulator.'+method)} className="space-y-2 border border-input p-3">
        <h3 className="text-sm font-semibold">{t('computingSimulator.'+method)}</h3>
        <div className="grid grid-cols-8 gap-1">
          {values.map((v,j)=><div key={v} className={'min-w-0 rounded-sm border px-0 py-2 text-center text-xs tabular-nums sm:text-sm '+(frame.result===j?'border-primary bg-primary text-primary-foreground':frame.probe===j?'border-primary bg-muted font-bold ring-2 ring-primary':j<frame.low||j>frame.high?'border-input opacity-40':'border-input bg-background')} aria-label={String(v)}>{v}</div>)}
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-xs">
          <span>{t('computingSimulator.comparisons')}: <strong data-testid={method+'-comparisons'}>{frame.comparisons}</strong></span>
          <span role="status">{frame.done?(frame.result===null?t('computingSimulator.notFound'):t('computingSimulator.found',{index:frame.result})):frame.probe===null?t('computingSimulator.initial'):t('computingSimulator.probing',{index:frame.probe})}</span>
        </div>
      </section>;
    })}
    <label htmlFor={id+'-step'} className="flex justify-between gap-2 text-sm font-medium">{t('computingSimulator.step')}<span aria-hidden="true">{step}/{maxStep}</span></label>
    <input id={id+'-step'} type="range" min={0} max={maxStep} value={step} onChange={e=>setStep(Number(e.target.value))} className="h-9 w-full cursor-pointer accent-primary focus-visible:ring-2 focus-visible:ring-ring"/>
    <div className="flex flex-wrap gap-2">
      {([{key:'previous',action:()=>setStep(s=>Math.max(0,s-1)),disabled:step===0},{key:'next',action:()=>setStep(s=>Math.min(maxStep,s+1)),disabled:step===maxStep},{key:'reset',action:()=>setStep(0),disabled:step===0}] as const).map(control=>
        <button key={control.key} type="button" disabled={control.disabled} onClick={control.action} className="min-h-11 border border-input px-3 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">{t('computingSimulator.'+control.key)}</button>)}
    </div>
    <p className="text-xs text-muted-foreground">{t('computingSimulator.searchNotice')}</p>
  </section>;
}
const comparisonDatasets={...datasets,nearly_sorted:[2,1,3,4,5,6]} as const;
type ComparisonDataset=keyof typeof comparisonDatasets;
const comparisonDatasetKeys=Object.keys(comparisonDatasets) as ComparisonDataset[];

function SortComparison() {
  const {t}=useTranslation();
  const id=useId();
  const [dataset,setDataset]=useState<ComparisonDataset>('nearly_sorted'),[step,setStep]=useState(0);
  const methods=['bubble','insertion'] as const;
  const traces=[bubbleSortFrames(comparisonDatasets[dataset]),insertionSortFrames(comparisonDatasets[dataset])];
  const maxStep=Math.max(...traces.map(trace=>trace.length-1));
  return <section className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 className="text-base font-semibold">{t('computingSimulator.sortComparison')}</h2>
    <p className="text-sm text-muted-foreground">{t('computingSimulator.sortComparisonHelp')}</p>
    <label htmlFor={id+'-dataset'} className="block text-sm font-medium">{t('computingSimulator.dataset')}</label>
    <select id={id+'-dataset'} value={dataset} onChange={e=>{const next=comparisonDatasetKeys.find(k=>k===e.target.value);if(next){setDataset(next);setStep(0);}}}
      className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {comparisonDatasetKeys.map(key=><option key={key} value={key}>{t('computingSimulator.'+key)}</option>)}
    </select>
    {methods.map((method,index)=>{
      const trace=traces[index],frame=trace[Math.min(step,trace.length-1)];
      return <section key={method} aria-label={t('computingSimulator.'+method)} className="space-y-2 border border-input p-3">
        <h3 className="text-sm font-semibold">{t('computingSimulator.'+method)}</h3>
        <div className="grid grid-cols-6 items-end gap-1">
          {frame.values.map((v,j)=><div key={j} className="min-w-0 text-center text-xs tabular-nums">
            <span>{v}</span><div style={{height:v*9}} className={'mt-1 rounded-sm border '+(frame.compared?.includes(j)?'border-foreground bg-primary':'border-input bg-muted')}/></div>)}
        </div>
        <p className="font-mono text-xs tabular-nums">[{frame.values.join(', ')}]</p>
        <div className="flex flex-wrap gap-3 text-xs">
          <span>{t('computingSimulator.comparisons')}: <strong data-testid={method+'-comparisons'}>{frame.comparisons}</strong></span>
          <span>{t('computingSimulator.swaps')}: <strong data-testid={method+'-swaps'}>{frame.swaps}</strong></span>
        </div>
        <p role="status" className="text-xs font-medium">{t('computingSimulator.'+(frame.done?'done':frame.compared?(frame.swapped?'swapped':'kept'):'initial'))}{frame.compared?' ('+frame.compared.join(', ')+')':''}</p>
      </section>;
    })}
    <label htmlFor={id+'-step'} className="flex justify-between gap-2 text-sm font-medium">{t('computingSimulator.step')}<span aria-hidden="true">{step}/{maxStep}</span></label>
    <input id={id+'-step'} type="range" min={0} max={maxStep} value={step} onChange={e=>setStep(Number(e.target.value))} className="h-9 w-full cursor-pointer accent-primary focus-visible:ring-2 focus-visible:ring-ring"/>
    <div className="flex flex-wrap gap-2">
      {([{key:'previous',action:()=>setStep(s=>Math.max(0,s-1)),disabled:step===0},{key:'next',action:()=>setStep(s=>Math.min(maxStep,s+1)),disabled:step===maxStep},{key:'reset',action:()=>setStep(0),disabled:step===0}] as const).map(control=>
        <button key={control.key} type="button" disabled={control.disabled} onClick={control.action} className="min-h-11 border border-input px-3 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">{t('computingSimulator.'+control.key)}</button>)}
    </div>
    <p className="text-xs text-muted-foreground">{t('computingSimulator.sortComparisonNotice')}</p>
  </section>;
}
export function ComputingSimulator({value}:{value:unknown}) {
  const kind=parseComputingSimulator(value);
  return kind==='bubble_sort'?<BubbleSort/>:kind==='search_algorithms'?<SearchAlgorithms/>:kind==='sort_comparison'?<SortComparison/>:null;
}
