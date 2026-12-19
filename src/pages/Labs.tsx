import { FormulaReferences } from '@/components/course/FormulaReference';
import { useFormulaReferences } from '@/features/modules/useModules';
import { PageState } from '@/components/layout/PageState';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, FlaskConical, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StaticPageSeo } from '@/components/layout/StaticPageSeo';
import { LAB_AREAS, LAB_KINDS, LAB_MODELS, isLabKind, filterLabKinds, type LabArea } from '@/entities/sequence/labCatalog';
import { LabSimulator } from '@/components/sequence/LabSimulator';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/utils';
import { NativeSelect } from '@/components/ui/native-select';

export default function Labs() {
  const {t}=useTranslation();
  const references = useFormulaReferences();
  const {user,loading}=useAuth();
  const userId=!loading&&!user?.is_anonymous?user?.id:undefined;
  const [params,setParams]=useSearchParams();
  const requested=params.get('model');
  const selected=isLabKind(requested)?requested:null;
  const [query,setQuery]=useState('');
  const [area,setArea]=useState<LabArea|'all'>('all');
  const visible=filterLabKinds(query,area,t);
  const visibleAreas=LAB_AREAS.filter(item=>visible.some(kind=>LAB_MODELS[kind].area===item));
  const clearFilters=()=>{setQuery('');setArea('all');};
  const experiment=useRef<HTMLElement>(null);
  const moveToExperiment=useRef(false);
  useEffect(()=>{
    if (!selected || !moveToExperiment.current) return;
    moveToExperiment.current=false;
    experiment.current?.focus({preventScroll:true});
    experiment.current?.scrollIntoView({block:'start'});
  },[selected]);
  return <>
    <StaticPageSeo path="/labs" />
    <header className="border-t-4 border-t-brand-cyan pt-6">
      <Link to="/resources" className="text-sm font-semibold underline underline-offset-4">{t('resources.title')}</Link>
      <div className="mt-4 flex items-center gap-3">
        <FlaskConical className="h-8 w-8 shrink-0 text-foreground" aria-hidden="true"/>
        <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.03em] [text-wrap:balance] sm:text-5xl">{t('labs.title')}</h1>
      </div>
      <p className="mt-3 max-w-prose text-lg text-muted-foreground">{t('labs.description')}</p>
      <p className="mt-3 font-mono text-sm text-muted-foreground">{t('labs.count',{count:LAB_KINDS.length})}</p>
      <a href="#lab-formulas" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">{t('formulaReference.title')}</a>
    </header>
    <div className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <nav aria-label={t('labs.choose')} className="min-w-0 space-y-5">
        <div className="space-y-3 border border-input bg-card p-3">
          <label htmlFor="lab-search" className="block text-sm font-semibold">{t('labs.searchLabel')}</label>
          <div className="relative">
            <Search aria-hidden="true" className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground"/>
            <input id="lab-search" type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder={t('labs.searchPlaceholder')} maxLength={120} className="min-h-11 w-full border border-input bg-background py-2 pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"/>
          </div>
          <label htmlFor="lab-area" className="block text-sm font-semibold">{t('labs.areaFilter')}</label>
          <NativeSelect id="lab-area" value={area} onChange={event=>{const next=LAB_AREAS.find(item=>item===event.target.value);setArea(next??'all');}}>
            <option value="all">{t('labs.allAreas')}</option>
            {LAB_AREAS.map(item=><option key={item} value={item}>{t('labs.areas.'+item)}</option>)}
          </NativeSelect>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground" aria-live="polite">{t('labs.searchCount',{count:visible.length,total:LAB_KINDS.length})}</p>
            {(query||area!=='all')&&<button type="button" onClick={clearFilters} className="min-h-11 text-sm font-semibold underline underline-offset-4">{t('labs.clearFilters')}</button>}
          </div>
        </div>
        {!visible.length&&<p className="border border-input bg-card p-4 text-sm text-muted-foreground">{t('labs.noMatches')}</p>}
        {selected&&!visible.includes(selected)&&<p className="text-sm text-muted-foreground">{t('labs.selectedOutsideFilters')}</p>}
        {visibleAreas.map(area=><section key={area}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{t('labs.areas.'+area)}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {visible.filter(kind=>LAB_MODELS[kind].area===area).map(kind=><li key={kind}>
              <button type="button" aria-pressed={selected===kind} onClick={()=>{if (kind===selected) {experiment.current?.focus(); experiment.current?.scrollIntoView({block:'start'}); return;} moveToExperiment.current=true; setParams({model:kind});}}
                className={cn('flex min-h-12 w-full items-center justify-between gap-3 border border-input px-3 py-2 text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',selected===kind?'border-primary bg-primary text-primary-foreground':'bg-card hover:bg-muted')}>
                {t(LAB_MODELS[kind].title)}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true"/>
              </button>
            </li>)}
          </ul>
        </section>)}
      </nav>
      <section ref={experiment} tabIndex={-1} aria-label={t('labs.experiment')} className="min-w-0 scroll-mt-24 outline-none">
        {selected?<LabSimulator key={selected} kind={selected} userId={userId}/>:<div className="border border-input bg-card p-6 sm:p-9">
          <h2 className="text-xl font-semibold">{t('labs.choose')}</h2>
          <p className="mt-3 text-muted-foreground">{t('labs.start')}</p>
        </div>}
        <p className="mt-5 text-sm text-muted-foreground">{t('labs.notice')}</p>
        <Link to="/sequences" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">{t('sequences.title')}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
      </section>
    </div>
    <section id="lab-formulas" aria-labelledby="lab-formulas-heading" className="mt-12 scroll-mt-24 border-t border-input pt-8">
      <h2 id="lab-formulas-heading" className="mb-4 text-2xl font-semibold">{t('formulaReference.title')}</h2>
      {references.isPending ? <PageState compact loading /> : references.isError
        ? <PageState compact title={t('common.error')} retry={() => void references.refetch()} />
        : <FormulaReferences references={references.data} showLinks />}
    </section>
  </>;
}
