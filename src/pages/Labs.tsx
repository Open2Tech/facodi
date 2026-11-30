import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, FlaskConical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageSeo } from '@/components/layout/PageSeo';
import { staticPageMeta } from '@/shared/seo/seo';
import { LAB_AREAS, LAB_KINDS, LAB_MODELS, isLabKind } from '@/entities/sequence/labCatalog';
import { LabSimulator } from '@/components/sequence/LabSimulator';
import { cn } from '@/lib/utils';

export default function Labs() {
  const {t}=useTranslation();
  const [params,setParams]=useSearchParams();
  const requested=params.get('model');
  const selected=isLabKind(requested)?requested:null;
  const experiment=useRef<HTMLElement>(null);
  const moveToExperiment=useRef(false);
  useEffect(()=>{
    if (!selected || !moveToExperiment.current) return;
    moveToExperiment.current=false;
    experiment.current?.focus({preventScroll:true});
    experiment.current?.scrollIntoView({block:'start'});
  },[selected]);
  return <>
    <PageSeo {...staticPageMeta('/labs',{title:t('labs.title'),description:t('labs.description')})}/>
    <header className="border-t-4 border-t-brand-cyan pt-6">
      <Link to="/resources" className="text-sm font-semibold underline underline-offset-4">{t('resources.title')}</Link>
      <div className="mt-4 flex items-center gap-3">
        <FlaskConical className="h-8 w-8 shrink-0 text-primary" aria-hidden="true"/>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{t('labs.title')}</h1>
      </div>
      <p className="mt-3 max-w-prose text-lg text-muted-foreground">{t('labs.description')}</p>
      <p className="mt-3 font-mono text-sm text-muted-foreground">{t('labs.count',{count:LAB_KINDS.length})}</p>
    </header>
    <div className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <nav aria-label={t('labs.choose')} className="min-w-0 space-y-5">
        {LAB_AREAS.map(area=><section key={area}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{t('labs.areas.'+area)}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {LAB_KINDS.filter(kind=>LAB_MODELS[kind].area===area).map(kind=><li key={kind}>
              <button type="button" aria-pressed={selected===kind} onClick={()=>{if (kind===selected) {experiment.current?.focus(); experiment.current?.scrollIntoView({block:'start'}); return;} moveToExperiment.current=true; setParams({model:kind});}}
                className={cn('flex min-h-12 w-full items-center justify-between gap-3 border border-input px-3 py-2 text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',selected===kind?'border-primary bg-primary text-primary-foreground':'bg-card hover:bg-muted')}>
                {t(LAB_MODELS[kind].title)}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true"/>
              </button>
            </li>)}
          </ul>
        </section>)}
      </nav>
      <section ref={experiment} tabIndex={-1} aria-label={t('labs.experiment')} className="min-w-0 scroll-mt-24 outline-none">
        {selected?<LabSimulator key={selected} kind={selected}/>:<div className="border border-input bg-card p-6 sm:p-9">
          <h2 className="text-xl font-semibold">{t('labs.choose')}</h2>
          <p className="mt-3 text-muted-foreground">{t('labs.start')}</p>
        </div>}
        <p className="mt-5 text-sm text-muted-foreground">{t('labs.notice')}</p>
        <Link to="/sequences" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">{t('sequences.title')}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
      </section>
    </div>
  </>;
}
