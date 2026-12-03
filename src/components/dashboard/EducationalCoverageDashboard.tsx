import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowUpRight, RefreshCcw } from 'lucide-react';
import { useEducationalCoverage, useEducationalCoverageUnit, useResourceMaintenance } from '@/features/courses/queries/useEducationalCoverage';
import { gapFilters, matchesGap, priority, summarizeCoverage, materialTypes, materialCount, summarizeMaterialType, summarizeOutcomeEvidence, summarizeAlignment, summarizeResourceHealth, type GapFilter, type CoverageUnit, maintenanceStatuses, maintenanceTypes, maintenancePageSize, safeMaintenanceUrl, coverageUnitPath, reviewedModality, choiceGuidance, summarizeChoiceGuidance, coverageProfile, baselineState, baselineMissing, summarizeBaselines, baselineStates, type MaintenanceStatus, type MaintenanceType } from '@/entities/knowledgeFactory/educationalCoverage';
import { downloadCoverageCsv } from '@/entities/knowledgeFactory/educationalCoverageExport';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { learningActionClass } from '@/components/layout/learningActionClass';
import { managementHeading, managementTableRegion } from '@/components/layout/managementLayout';
import { formSelectClass } from '@/components/auth/formSelectClass';
import { PageState } from '@/components/layout/PageState';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const pageSize = 40;
const selectClass = formSelectClass;
const numberKeys = ['materials', 'av', 'editorial', 'structured', 'outcomes'] as const;

export default function EducationalCoverageDashboard() {
  const { t, i18n } = useTranslation();
  const query = useEducationalCoverage();
  const [course, setCourse] = useState('');
  const [institution, setInstitution] = useState('');
  const [gap, setGap] = useState<GapFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const data = query.data;
  const courses = useMemo(() => (data?.courses ?? []).filter(c => !institution || c.institution === institution), [data, institution]);
  const scope = useMemo(() => (data?.units ?? []).filter(u => (!institution || u.institution === institution) && (!course || u.course_slug === course)), [data, course, institution]);
  const totals = summarizeCoverage(scope);
  const baselines = summarizeBaselines(scope);
  const choices = summarizeChoiceGuidance(scope);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return scope.filter(u => matchesGap(u, gap) && (!term || [u.unit_title, u.unit_code, u.course_title].some(v => v.toLocaleLowerCase().includes(term))))
      .sort((a,b) => priority(a)-priority(b) || a.materials-b.materials || a.unit_title.localeCompare(b.unit_title));
  }, [scope, gap, search]);
  const activePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize)-1));
  const fmt = (n: number) => new Intl.NumberFormat(i18n.language).format(n);
  const percent = (n: number, d: number) => d ? new Intl.NumberFormat(i18n.language,{style:'percent',maximumFractionDigits:1}).format(n/d) : '—';
  const reset = () => { setCourse(''); setInstitution(''); setGap('all'); setSearch(''); setPage(0); };
  const filter = (value: GapFilter) => { setGap(value); setPage(0); };
  const metrics = [
    { key:'covered', value:totals.covered, denom:totals.measured, filter:'covered' },
    { key:'empty', value:totals.empty, denom:totals.measured, filter:'empty' },
    { key:'av', value:totals.av, denom:totals.measured, filter:'av' },
    { key:'editorial', value:totals.editorial, denom:totals.measured, filter:'editorial' },
    { key:'structured', value:totals.structured, denom:totals.measured, filter:'structured' },
    { key:'outcomes', value:totals.outcomes, denom:totals.total, filter:'outcomes' },
  ] as const;
  const inventory = data?.inventory ?? [];
  const evidence = summarizeOutcomeEvidence(scope);
  const alignment = summarizeAlignment(scope);
  const health = summarizeResourceHealth(scope);
  const matrix = useMemo(() => courses.filter(c => !course || c.course_slug === course).map(c => {
    const rows = scope.filter(u => u.course_slug === c.course_slug);
    return { course: c, total: rows.length, cells: materialTypes.map(type => summarizeMaterialType(rows,type)) };
  }), [courses, course, scope]);
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="ghost" className={learningActionClass('link')} asChild><Link to="/dashboard"><ArrowLeft aria-hidden="true"/>{t('nav.dashboard')}</Link></Button>
      <Button variant="outline" className={learningActionClass('secondary')} asChild><Link to="/dashboard?view=knowledge-factory">Control Tower<ArrowUpRight aria-hidden="true"/></Link></Button>
    </div>
    <header className="border border-foreground border-t-4 border-t-brand-cyan bg-card p-4 sm:p-8">
      <p className="text-sm font-semibold text-muted-foreground">FACODI · Educational Coverage Center</p>
      <h1 className="mt-2 min-w-0 text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{t('coverage.title')}</h1>
      <p className="mt-3 max-w-prose text-muted-foreground">{t('coverage.description')}</p>
      {data && <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <time dateTime={data.generated_at}>{t('coverage.observed')}: {new Date(data.generated_at).toLocaleString(i18n.language)}</time>
        <Button size="sm" variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCcw aria-hidden="true"/>{t('coverage.refresh')}</Button>
      </div>}
    </header>
    {query.isPending ? <PageState loading/> : query.error || !data ? <PageState level="h2" title={t('common.error')} description={query.error?.message} retry={() => void query.refetch()}/> : <>
      <section className="space-y-4" aria-labelledby="coverage-scope">
        <h2 id="coverage-scope" className={managementHeading}>{t('coverage.scope')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 space-y-1 text-sm font-medium"><span>{t('coverage.institution')}</span><select className={selectClass} value={institution} onChange={e => {setInstitution(e.target.value); setCourse(''); setPage(0);}}>
            <option value="">{t('coverage.all')}</option>{[...new Set(data.courses.map(c=>c.institution).filter(Boolean))].sort().map(v=><option key={v}>{v}</option>)}
          </select></label>
          <label className="min-w-0 space-y-1 text-sm font-medium"><span>{t('coverage.course')}</span><select className={selectClass} value={course} onChange={e => {setCourse(e.target.value);setPage(0);}}>
            <option value="">{t('coverage.all')}</option>{courses.map(c=><option key={c.course_slug} value={c.course_slug}>{c.course_title}</option>)}
          </select></label>
        </div>
        <p className="text-sm text-muted-foreground">{t('coverage.scopeSummary',{total:fmt(totals.total),measured:fmt(totals.measured),unmeasured:fmt(totals.unmeasured)})}</p>
        <div className="grid gap-3 min-[380px]:grid-cols-2 lg:grid-cols-3">
          {metrics.map(m => <button key={m.key} type="button" onClick={()=>filter(m.filter)} className="min-w-0 border border-border bg-card p-4 text-left [overflow-wrap:anywhere] hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            <span className="block text-sm text-muted-foreground">{t('coverage.metric.'+m.key)}</span>
            <span className="mt-2 block text-2xl font-semibold tabular-nums">{fmt(m.value)} <span className="text-sm font-normal text-muted-foreground">{percent(m.value,m.denom)}</span></span>
            <progress className="mt-3 h-2 w-full accent-brand-cyan" max={m.denom || 1} value={m.value} aria-label={t('coverage.metric.'+m.key)}/>
            <span className="mt-1 block text-xs text-muted-foreground">{t('coverage.filter.'+m.filter)}</span>
          </button>)}
        </div>
        <p className="text-sm text-muted-foreground">{t('coverage.definition')}</p>
      </section>
      <section className="space-y-3" aria-labelledby="coverage-courses">
        <h2 id="coverage-courses" className={managementHeading}>{t('coverage.courses')}</h2>
        <Table containerProps={managementTableRegion('coverage-courses')}>
          <TableHeader><TableRow><TableHead>{t('coverage.course')}</TableHead><TableHead className="text-right">{t('coverage.total')}</TableHead><TableHead className="text-right">{t('coverage.metric.covered')}</TableHead><TableHead className="text-right">{t('coverage.metric.editorial')}</TableHead><TableHead className="text-right">{t('coverage.metric.structured')}</TableHead><TableHead className="text-right">{t('coverage.metric.empty')}</TableHead></TableRow></TableHeader>
          <TableBody>{courses.map(c=>({c,s:summarizeCoverage(data.units.filter(u=>u.course_slug===c.course_slug))})).sort((a,b)=>b.s.empty-a.s.empty || a.c.course_title.localeCompare(b.c.course_title)).map(({c,s})=><TableRow key={c.course_slug}>
            <TableCell><button type="button" className={learningActionClass('link')} onClick={()=>{setCourse(c.course_slug);setPage(0);}}>{c.course_title}</button></TableCell>
            <TableCell className="text-right tabular-nums">{fmt(s.total)}</TableCell>
            <TableCell className="text-right tabular-nums">{percent(s.covered,s.measured)}</TableCell>
            <TableCell className="text-right tabular-nums">{percent(s.editorial,s.measured)}</TableCell>
            <TableCell className="text-right tabular-nums">{percent(s.structured,s.measured)}</TableCell>
            <TableCell className="text-right tabular-nums">{fmt(s.empty)}</TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </section>
      <section className="space-y-4" aria-labelledby="coverage-material-types">
        <h2 id="coverage-material-types" className={managementHeading}>{t('coverage.materialMatrix')}</h2>
        <p className="text-sm text-muted-foreground">{t('coverage.materialMatrixDescription')}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {materialTypes.map(type => {
            const s = summarizeMaterialType(scope,type);
            return <button key={type} type="button" onClick={()=>filter(type)} className="min-w-0 border border-border bg-card p-4 text-left [overflow-wrap:anywhere] hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
              <span className="block text-sm font-medium">{t('coverage.types.'+type)}</span>
              <span className="mt-2 block text-2xl font-semibold tabular-nums">{percent(s.covered,s.measured)}</span>
              <progress className="mt-2 h-2 w-full accent-brand-cyan" max={s.measured||1} value={s.covered} aria-label={t('coverage.types.'+type)}/>
              <span className="block text-xs text-muted-foreground">{t('coverage.typeCounts',{covered:fmt(s.covered),missing:fmt(s.missing),unknown:fmt(s.unknown)})}</span>
            </button>;
          })}
        </div>
        <Table containerProps={managementTableRegion('coverage-material-types')}>
          <TableHeader><TableRow><TableHead>{t('coverage.course')}</TableHead><TableHead className="text-right">{t('coverage.total')}</TableHead>{materialTypes.map(type=><TableHead key={type} className="text-right">{t('coverage.types.'+type)}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{matrix.map(row=><TableRow key={row.course.course_slug}>
            <TableCell className="font-medium">{row.course.course_title}</TableCell><TableCell className="text-right tabular-nums">{fmt(row.total)}</TableCell>
            {row.cells.map((cell,i)=><TableCell key={materialTypes[i]} className="text-right">
              <button type="button" className={learningActionClass('link', 'inline-flex flex-col items-end justify-center gap-0 text-right tabular-nums')} onClick={()=>{setCourse(row.course.course_slug);filter(materialTypes[i]);}} aria-label={row.course.course_title+' · '+t('coverage.filter.'+materialTypes[i])}>
                {percent(cell.covered,cell.measured)}<span className="block text-xs text-muted-foreground">{fmt(cell.covered)}/{fmt(cell.measured)} · {fmt(cell.associations)}</span>
              </button>
            </TableCell>)}
          </TableRow>)}</TableBody>
        </Table>
      </section>
      <section className="space-y-4" aria-labelledby="coverage-baselines">
        <h2 id="coverage-baselines" className={managementHeading}>{t('coverage.baselines.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('coverage.baselines.description')}</p>
        <p className="text-sm font-medium">{t('coverage.baselines.evaluated',{evaluated:fmt(baselines.evaluated),total:fmt(scope.length),met:fmt(baselines.states.met)})}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {baselineStates.map(state=><button key={state} type="button" onClick={()=>filter(`baseline_${state}`)} className="min-w-0 border border-border bg-card p-4 text-left [overflow-wrap:anywhere] hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            <span className="block text-sm font-medium">{t('coverage.baselines.state.'+state)}</span>
            <span className="mt-2 block text-2xl font-semibold tabular-nums">{fmt(baselines.states[state])}</span>
          </button>)}
        </div>
        {choices.total>0&&<div className="space-y-2 border border-border bg-card p-4">
          <h3 className="font-semibold">{t('coverage.baselines.choiceGuidance.title')}</h3>
          <p className="text-sm">{t('coverage.baselines.choiceGuidance.summary',{guided:fmt(choices.guided),total:fmt(choices.total),withMaterials:fmt(choices.withMaterials)})}</p>
          <p className="text-sm text-muted-foreground">{t('coverage.baselines.choiceGuidance.notice')}</p>
          <Button size="sm" variant="outline" onClick={()=>filter('baseline_choice')}>{t('coverage.filter.baseline_choice')}</Button>
        </div>}
        <Table containerProps={managementTableRegion('coverage-baselines')}>
          <TableHeader><TableRow><TableHead>{t('coverage.baselines.profileTitle')}</TableHead><TableHead>{t('coverage.baselines.criteria')}</TableHead><TableHead className="text-right">{t('coverage.total')}</TableHead><TableHead className="text-right">{t('coverage.baselines.state.met')}</TableHead><TableHead className="text-right">{t('coverage.baselines.state.below')}</TableHead><TableHead className="text-right">{t('coverage.baselines.unassessed')}</TableHead></TableRow></TableHeader>
          <TableBody>{baselines.profiles.map(p=><TableRow key={p.profile}><TableCell className="font-medium">{t('coverage.baselines.profile.'+p.profile)}</TableCell><TableCell className="min-w-40 text-sm">{t('coverage.baselines.rules.'+p.profile)}</TableCell><TableCell className="text-right tabular-nums">{fmt(p.total)}</TableCell><TableCell className="text-right tabular-nums">{fmt(p.met)}</TableCell><TableCell className="text-right tabular-nums">{fmt(p.below)}</TableCell><TableCell className="text-right tabular-nums">{fmt(p.unassessed)}</TableCell></TableRow>)}</TableBody>
        </Table>
      </section>
      <section className="space-y-4" aria-labelledby="coverage-outcome-evidence">
        <h2 id="coverage-outcome-evidence" className={managementHeading}>{t('coverage.evidenceTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('coverage.evidenceDescription',{total:fmt(evidence.total),measured:fmt(evidence.measured),unknown:fmt(evidence.unknown)})}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(['official','teacher_validated','editorial_proposal','unclassified'] as const).map(key=>{
            const target = key==='official'?'outcome_official':key==='teacher_validated'?'outcome_teacher':key==='unclassified'?'outcome_unclassified':null;
            const content = <><span className="block text-sm font-medium">{t('coverage.evidence.'+key)}</span><span className="mt-2 block text-2xl font-semibold tabular-nums">{evidence.measured ? fmt(evidence[key]) : '—'}</span><span className="block text-xs text-muted-foreground">{percent(evidence[key],evidence.measured)}</span></>;
            return target ? <button type="button" key={key} className="border border-border bg-card p-4 text-left [overflow-wrap:anywhere] hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" onClick={()=>filter(target)}>{content}<span className="mt-2 block text-xs">{t('coverage.filter.'+target)}</span></button> : <div key={key} className="border border-border bg-card p-4">{content}</div>;
          })}
        </div>
        <p className="border-l-4 border-brand-cyan pl-3 text-sm text-muted-foreground">{t('coverage.alignment.validationNotice')}</p>
      </section>
      <section className="space-y-4" aria-labelledby="coverage-alignment">
        <h2 id="coverage-alignment" className={managementHeading}>{t('coverage.alignment.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('coverage.alignment.description')}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {([
            ['found',alignment.matched,'alignment_found'],
            ['missing',alignment.withoutCandidates,'alignment_missing'],
            ['unknown',alignment.unknown,'alignment_unknown'],
          ] as const).map(([label,value,target])=><button type="button" key={label} onClick={()=>filter(target)} className="border border-border bg-card p-4 text-left [overflow-wrap:anywhere] hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            <span className="block text-sm font-medium">{t('coverage.alignment.'+label)}</span>
            <span className="mt-2 block text-2xl font-semibold tabular-nums">{fmt(value)}</span>
          </button>)}
          <div className="border border-border bg-card p-4"><span className="block text-sm font-medium">{t('coverage.alignment.pairs')}</span><span className="mt-2 block text-2xl font-semibold tabular-nums">{fmt(alignment.pairs)}</span></div>
        </div>
        <p className="text-sm text-muted-foreground">{t('coverage.alignment.summary',{measured:fmt(alignment.measured),total:fmt(alignment.total),rate:percent(alignment.matched,alignment.measured),units:fmt(alignment.unitsWithCandidates)})}</p>
      </section>
      <section className="space-y-4" aria-labelledby="coverage-resource-health">
        <h2 id="coverage-resource-health" className={managementHeading}>{t('coverage.health.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('coverage.health.description',{days:data.resource_health?.stale_days??14})}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {([['attention','health_attention'],['unchecked','health_unchecked'],['stale','health_stale'],['unknown','health_unknown']] as const).map(([key,target])=>
            <button type="button" key={key} className="border border-border bg-card p-4 text-left [overflow-wrap:anywhere] hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" onClick={()=>filter(target)}>
              <span className="block text-sm font-medium">{t('coverage.filter.'+target)}</span><span className="mt-2 block text-2xl font-semibold tabular-nums">{fmt(health[key])}</span>
            </button>)}
        </div>
        <p className="text-sm text-muted-foreground">{t('coverage.health.global')}</p>
        {!data.resource_health?<p className="text-sm text-muted-foreground">{t('coverage.health.unavailable')}</p>:<Table containerProps={managementTableRegion('coverage-resource-health')}>
          <TableHeader><TableRow><TableHead>{t('coverage.health.type')}</TableHead>{['total','checked','positive','review','inconclusive','other','unchecked','stale','latest_evidence'].map(key=><TableHead className="text-right" key={key}>{t('coverage.health.'+key)}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{data.resource_health.types.map(h=><TableRow key={h.object_type}><TableCell className="font-medium">{t('coverage.types.'+h.object_type)}</TableCell>
            {(['total','checked','positive','review','inconclusive','other','unchecked','stale'] as const).map(key=><TableCell className="text-right tabular-nums" key={key}>{fmt(h[key])}{key==='checked'&&<span className="block text-xs text-muted-foreground">{percent(h.checked,h.total)}</span>}</TableCell>)}
            <TableCell className="text-right">{h.latest_evidence?<time dateTime={h.latest_evidence}>{new Date(h.latest_evidence).toLocaleDateString(i18n.language)}</time>:'—'}</TableCell>
          </TableRow>)}</TableBody>
        </Table>}
        {data.youtube_oembed&&<div className="space-y-3 border border-border bg-card p-4">
          <h3 className="font-semibold">{t('coverage.oembed.title')}</h3>
          <p className="text-sm text-muted-foreground">{t('coverage.oembed.description')}</p>
          <p className="text-sm font-medium">{t('coverage.oembed.scope',{inScope:fmt(data.youtube_oembed.in_scope),total:fmt(data.youtube_oembed.total)})}</p>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{(['available','not_checked','unverified','outside_scope','unavailable_response','other','review_required','overdue'] as const).map(key=><div key={key} className="border border-border p-3"><dt className="text-xs text-muted-foreground">{t('coverage.oembed.state.'+key)}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{fmt(data.youtube_oembed![key])}</dd></div>)}</dl>
        </div>}
        {data.youtube_scope_readiness&&<div className="space-y-3 border border-border bg-card p-4">
          <h3 className="font-semibold">{t('coverage.readiness.title')}</h3>
          <p className="text-sm text-muted-foreground">{t('coverage.readiness.description')}</p>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{(['outside_scope','registry_confirmed','youtube_candidates','tube_candidates','uncorroborated','native_conflict','registry_conflict'] as const).map(key=><div key={key} className="border border-border p-3"><dt className="text-xs text-muted-foreground">{t('coverage.readiness.'+key)}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{fmt(data.youtube_scope_readiness![key])}</dd></div>)}</dl>
        </div>}
        {data.youtube_audit_worker&&<div className="space-y-3 border border-border bg-card p-4">
          <h3 className="font-semibold">{t('coverage.auditWorker.title')}</h3>
          <p className="text-sm text-muted-foreground">{t('coverage.auditWorker.description',{hours:data.youtube_audit_worker.window_hours})}</p>
          <p className="text-sm font-medium">{t(data.youtube_audit_worker.active?'coverage.auditWorker.active':'coverage.auditWorker.inactive')}</p>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{(['runs','succeeded','failed','other'] as const).map(key=><div key={key} className="border border-border p-3"><dt className="text-xs text-muted-foreground">{t('coverage.auditWorker.'+key)}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{fmt(data.youtube_audit_worker![key])}</dd></div>)}</dl>
          <p className="text-sm">{t('coverage.auditWorker.latest_success')}: {data.youtube_audit_worker.latest_success?<time dateTime={data.youtube_audit_worker.latest_success}>{new Date(data.youtube_audit_worker.latest_success).toLocaleString(i18n.language)}</time>:'—'}</p>
        </div>}
        {data.youtube_audit_backlog&&<div className="space-y-3 border border-border bg-card p-4">
          <h3 className="font-semibold">{t('coverage.auditBacklog.title')}</h3>
          <p className="text-sm text-muted-foreground">{t('coverage.auditBacklog.description')}</p>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{(['total','never_checked','identity_changed','due','observed_last_24h','observed_last_7d'] as const).map(key=><div key={key} className="border border-border p-3"><dt className="text-xs text-muted-foreground">{t('coverage.auditBacklog.'+key)}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{fmt(data.youtube_audit_backlog![key])}</dd></div>)}</dl>
          <p className="text-sm">{t('coverage.auditBacklog.oldest_due_at')}: {data.youtube_audit_backlog.oldest_due_at?<time dateTime={data.youtube_audit_backlog.oldest_due_at}>{new Date(data.youtube_audit_backlog.oldest_due_at).toLocaleString(i18n.language)}</time>:'—'}</p>
        </div>}
        {data.external_maintenance_pilot&&<div className="space-y-3 border border-border bg-card p-4">
          <h3 className="font-semibold">{t('coverage.externalPilot.title')}</h3>
          <p className="text-sm text-muted-foreground">{t('coverage.externalPilot.description')}</p>
          <div className="grid gap-3 sm:grid-cols-3">{(['open','inactive'] as const).map(key=><div key={key} className="border border-border p-3"><p className="text-xs text-muted-foreground">{t('coverage.externalPilot.'+key)}</p><p className="mt-1 text-xl font-semibold tabular-nums">{fmt(data.external_maintenance_pilot![key])}</p></div>)}<div className="border border-border p-3"><p className="text-xs text-muted-foreground">{t('coverage.externalPilot.native.linked')}</p><p className="mt-1 text-xl font-semibold tabular-nums">{fmt(data.external_maintenance_pilot.rows.filter(r=>r.native_task).length)} / {fmt(data.external_maintenance_pilot.open)}</p></div></div>
          <p className="text-xs text-muted-foreground">{t('coverage.externalPilot.native.notice')}</p>
          {data.external_maintenance_pilot.rows.length===0?<p className="text-sm text-muted-foreground">{t('coverage.maintenance.empty')}</p>:<Table>
            <TableHeader><TableRow><TableHead>{t('coverage.maintenance.resource')}</TableHead><TableHead>{t('coverage.status')}</TableHead><TableHead className="text-right">{t('coverage.maintenance.impact')}</TableHead><TableHead>{t('coverage.health.latest_evidence')}</TableHead></TableRow></TableHeader>
            <TableBody>{data.external_maintenance_pilot.rows.map(r=>{const url=safeMaintenanceUrl(r.source_url);return <TableRow key={r.incident_key}><TableCell className="min-w-52">{url?<a className="font-medium underline underline-offset-4" href={url} target="_blank" rel="noopener noreferrer">{r.title}</a>:r.title}<span className="block text-xs text-muted-foreground font-mono">{r.incident_key.slice(0,12)}</span></TableCell><TableCell>{t('coverage.externalPilot.state.'+r.check_status)}<div className="mt-2 border-t border-border pt-2 text-xs">{r.native_task?<><a className="font-medium underline underline-offset-4" href={`https://edu-facodi.odoo.com/web#id=${r.native_task.task_id}&model=project.task&view_type=form`} target="_blank" rel="noopener noreferrer">{t('coverage.externalPilot.native.task',{id:r.native_task.task_id})}</a><span className="block">{r.native_task.stage_name}{!r.native_task.active&&` · ${t('coverage.externalPilot.native.archived')}`}</span><span className="block text-muted-foreground">{t('coverage.externalPilot.native.recorded')}: <time dateTime={r.native_task.recorded_at}>{new Date(r.native_task.recorded_at).toLocaleString(i18n.language)}</time></span></>:<span className="text-muted-foreground">{t('coverage.externalPilot.native.unlinked')}</span>}</div></TableCell><TableCell className="text-right tabular-nums">{t('coverage.maintenance.units',{count:r.affected_units})}<span className="block text-xs text-muted-foreground">{t('coverage.maintenance.courses',{count:r.affected_courses})}</span></TableCell><TableCell><time dateTime={r.checked_at}>{new Date(r.checked_at).toLocaleDateString(i18n.language)}</time></TableCell></TableRow>})}</TableBody>
          </Table>}
        </div>}
      </section>
      <ResourceMaintenanceQueue key={JSON.stringify([institution,course])} institution={institution} course={course} units={scope}/>
      <section className="space-y-3" aria-labelledby="coverage-units">
        <h2 id="coverage-units" className={managementHeading}>{t('coverage.units')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 space-y-1 text-sm font-medium"><span>{t('coverage.search')}</span><Input className="min-h-11" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} placeholder={t('coverage.search')}/></label>
          <label className="min-w-0 space-y-1 text-sm font-medium"><span>{t('coverage.gaps')}</span><select className={selectClass} value={gap} onChange={e=>filter(e.target.value as GapFilter)}>{gapFilters.map(g=><option key={g} value={g}>{t('coverage.filter.'+g)}</option>)}</select></label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3"><p aria-live="polite" className="text-sm text-muted-foreground">{t('coverage.results',{count:filtered.length})}</p><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={!filtered.length||query.isFetching} onClick={()=>downloadCoverageCsv(filtered,data.generated_at,gap)}>{t('coverageCsv.download')}</Button><Button variant="ghost" size="sm" onClick={reset}>{t('coverage.reset')}</Button></div></div>
        <p className="text-xs text-muted-foreground">{t('coverageCsv.description',{count:filtered.length})}</p>
        {!filtered.length ? <p className="border border-border p-4 text-sm text-muted-foreground">{t('coverage.noResults')}</p> : <Table containerProps={managementTableRegion('coverage-units')}>
          <TableHeader><TableRow><TableHead>{t('coverage.unit')}</TableHead>{numberKeys.map(k=><TableHead key={k} className="text-right">{t('coverage.metric.'+k)}</TableHead>)}<TableHead>{t('coverage.status')}</TableHead></TableRow></TableHeader>
          <TableBody>{filtered.slice(activePage*pageSize,(activePage+1)*pageSize).map(u=><TableRow key={u.unit_id}>
            <TableCell className="min-w-44"><Link className="font-medium underline underline-offset-4" to={coverageUnitPath(u.course_slug,u.unit_slug)}>{u.unit_title}</Link><span className="block text-xs text-muted-foreground">{u.course_title} · {u.unit_code}</span><span className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground">{materialTypes.map(type=><span key={type}>{t('coverage.types.'+type)}: {materialCount(u,type)===null?'—':fmt(materialCount(u,type)!)}</span>)}</span>{u.resource_health&&u.resource_health.total>0&&<span className="mt-1 block text-xs text-muted-foreground">{t('coverage.health.unitSummary',{checked:fmt(u.resource_health.checked),total:fmt(u.resource_health.total),attention:fmt(u.resource_health.review+u.resource_health.inconclusive+u.resource_health.other),stale:fmt(u.resource_health.stale)})}</span>}</TableCell>
            {numberKeys.map(k=><TableCell className="text-right tabular-nums" key={k}>{k!=='outcomes'&&!u.measured?'—':fmt(u[k])}{k==='outcomes'&&u.outcome_evidence&&<span className="block text-xs text-muted-foreground">{t('coverage.outcomeCell',{official:fmt(u.outcome_evidence.official),teacher:fmt(u.outcome_evidence.teacher_validated)})}</span>}{k==='outcomes'&&u.alignment&&u.alignment.total>0&&<CoverageObjectiveDetails unit={u} format={fmt}/>}</TableCell>)}
            <TableCell className="text-sm">{t('coverage.priority.'+priority(u))}{u.modality_specific&&<span className="block text-xs text-muted-foreground">{t('coverage.filter.modality')}</span>}<div className="mt-2 border-t border-border pt-2 text-xs"><span className="block font-medium">{t('coverage.baselines.state.'+baselineState(u))}</span><span className="block text-muted-foreground">{t('coverage.baselines.profile.'+coverageProfile(u))}</span>{reviewedModality(u)&&<details className="mt-1"><summary className="cursor-pointer underline underline-offset-4">{t('coverage.baselines.reviewed.title')}</summary><p className="mt-1">{t('coverage.baselines.reviewed.reason.'+reviewedModality(u)!.reason)}</p><p className="mt-1 text-muted-foreground">{t('coverage.baselines.reviewed.notice')}</p><a className="underline" href={reviewedModality(u)!.planUrl} target="_blank" rel="noopener noreferrer">{t('coverage.baselines.reviewed.plan')}</a></details>}{choiceGuidance(u)&&<details className="mt-1"><summary className="cursor-pointer underline underline-offset-4">{t('coverage.baselines.choiceGuidance.title')}</summary><p className="mt-1">{t('coverage.baselines.choiceGuidance.kind.'+choiceGuidance(u)!.kind)}</p><a className="underline" href={choiceGuidance(u)!.planUrl} target="_blank" rel="noopener noreferrer">{t('coverage.baselines.reviewed.plan')}</a><p className="mt-1 text-muted-foreground">{t('coverage.baselines.choiceGuidance.notice')}</p></details>}{baselineMissing(u).length>0&&<span className="block">{t('coverage.baselines.missing',{items:baselineMissing(u).map(k=>t('coverage.metric.'+k)).join(', ')})}</span>}</div></TableCell>
          </TableRow>)}</TableBody>
        </Table>}
        <div className="flex flex-wrap items-center justify-between gap-3"><Button variant="outline" disabled={!activePage} onClick={()=>setPage(activePage-1)}>{t('coverage.previous')}</Button><span className="text-sm text-muted-foreground">{fmt(activePage+1)} / {fmt(Math.max(1,Math.ceil(filtered.length/pageSize)))}</span><Button variant="outline" disabled={(activePage+1)*pageSize>=filtered.length} onClick={()=>setPage(activePage+1)}>{t('coverage.next')}</Button></div>
      </section>
      <section className="space-y-3" aria-labelledby="coverage-history">
        <h2 id="coverage-history" className={managementHeading}>{t('coverage.historyTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('coverage.historyDescription')}</p>
        {!data.history?.length ? <p className="text-sm text-muted-foreground">{t('coverage.historyEmpty')}</p> : <Table containerProps={managementTableRegion('coverage-history')}>
          <TableHeader><TableRow>{['date','courses','units','covered','playlist'].map(key=><TableHead key={key} className={key==='date'?'':'text-right'}>{t('coverage.history.'+key)}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{data.history.map(row=><TableRow key={row.observation_day}>
            <TableCell><time dateTime={row.observed_at}>{row.observation_day}</time></TableCell>
            <TableCell className="text-right tabular-nums">{fmt(row.courses)}</TableCell><TableCell className="text-right tabular-nums">{fmt(row.units)}</TableCell>
            <TableCell className="text-right tabular-nums">{fmt(row.covered)} · {percent(row.covered,row.units)}</TableCell>
            <TableCell className="text-right tabular-nums">{fmt(row.with_playlist)} · {percent(row.with_playlist,row.units)}</TableCell>
          </TableRow>)}</TableBody>
        </Table>}
      </section>
      <section className="space-y-3" aria-labelledby="coverage-inventory">
        <h2 id="coverage-inventory" className={managementHeading}>{t('coverage.inventory')}</h2>
        <p className="text-sm text-muted-foreground">{t('coverage.inventoryDescription')} · {fmt(inventory.reduce((s,r)=>s+r.published,0))} {t('coverage.published')}</p>
        <Table containerProps={managementTableRegion('coverage-inventory')}><TableHeader><TableRow>{['type','total','published','draft','noParent'].map(k=><TableHead key={k} className={k==='type'?'':'text-right'}>{t('coverage.'+k)}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{inventory.map(r=><TableRow key={r.object_type}><TableCell>{t('coverage.types.'+r.object_type,{defaultValue:r.object_type})}</TableCell>{[r.total,r.published,r.draft,r.no_public_parent].map((n,i)=><TableCell key={i} className="text-right tabular-nums">{fmt(n)}</TableCell>)}</TableRow>)}</TableBody>
        </Table>
      </section>
    </>}
  </div>;
}


function CoverageObjectiveDetails({unit,format}:{unit:CoverageUnit;format:(value:number)=>string}) {
  const {t}=useTranslation();
  const [open,setOpen]=useState(false);
  const query=useEducationalCoverageUnit(unit.unit_id,open);
  return <details className="mt-2 max-w-md text-left text-xs" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer py-3 font-medium underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t('coverage.alignment.details',{matched:format(unit.alignment?.matched??0),total:format(unit.alignment?.total??0)})}</summary>
    {open&&<div aria-live="polite">
      {query.isPending?<p className="mt-2 text-muted-foreground">{t('coverage.alignment.loading')}</p>:query.isError?<div className="mt-2"><p>{t('coverage.alignment.loadError')}</p><Button size="sm" variant="outline" onClick={()=>void query.refetch()}>{t('coverage.refresh')}</Button></div>:!query.data?<p className="mt-2 text-muted-foreground">{t('coverage.alignment.notAvailable')}</p>:<ul className="mt-2 space-y-3">{query.data.objectives.map(o=><li key={o.outcome_id} className="border-l-2 border-border pl-2"><p className="font-medium">{o.statement}</p><p className="text-muted-foreground">{t('coverage.alignment.candidateCount',{count:o.candidates})}</p>{o.examples.length>0&&<ul className="mt-1 space-y-1">{o.examples.map(e=><li key={e.material_id}>{e.title}<span className="block text-muted-foreground">{t('coverage.alignment.basis.'+e.basis)}</span></li>)}</ul>}</li>)}</ul>}
    </div>}
  </details>;
}

function ResourceMaintenanceQueue({institution,course,units}:{institution:string;course:string;units:readonly CoverageUnit[]}) {
  const {t,i18n}=useTranslation();
  const [open,setOpen]=useState(false);
  const [status,setStatus]=useState<MaintenanceStatus>('all');
  const [type,setType]=useState<MaintenanceType>('all');
  const [page,setPage]=useState(0);
  const query=useResourceMaintenance({institution,course,status,type,page},open);
  const unitById=useMemo(()=>new Map(units.map(u=>[u.unit_id,u])),[units]);
  const fmt=(n:number)=>new Intl.NumberFormat(i18n.language).format(n);
  return <section className="space-y-3" aria-labelledby="coverage-maintenance">
    <h2 id="coverage-maintenance" className={managementHeading}>{t('coverage.maintenance.title')}</h2>
    <p className="text-sm text-muted-foreground">{t('coverage.maintenance.description')}</p>
    <details className="border border-border bg-card p-4" onToggle={event=>setOpen(event.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t('coverage.maintenance.open')}</summary>
      {open&&<div className="mt-4 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 space-y-1 text-sm font-medium"><span>{t('coverage.status')}</span><select className={selectClass} value={status} onChange={event=>{setStatus(event.target.value as MaintenanceStatus);setPage(0);}}>{maintenanceStatuses.map(s=><option key={s} value={s}>{t('coverage.maintenance.filter.'+s)}</option>)}</select></label>
          <label className="min-w-0 space-y-1 text-sm font-medium"><span>{t('coverage.health.type')}</span><select className={selectClass} value={type} onChange={event=>{setType(event.target.value as MaintenanceType);setPage(0);}}>{maintenanceTypes.map(s=><option key={s} value={s}>{s==='all'?t('coverage.all'):t('coverage.types.'+s)}</option>)}</select></label>
        </div>
        {query.isPending?<PageState loading/>:query.error||!query.data?<PageState level="h2" title={t('common.error')} description={query.error?.message} retry={()=>void query.refetch()}/>:<>
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{t('coverage.maintenance.total',{total:fmt(query.data.total)})}</p><Button variant="outline" size="sm" onClick={()=>void query.refetch()} disabled={query.isFetching}>{t('coverage.refresh')}</Button></div>
          {query.data.rows.length===0?<p className="text-sm text-muted-foreground">{t('coverage.maintenance.empty')}</p>:<Table containerProps={managementTableRegion('coverage-maintenance')}>
            <TableHeader><TableRow><TableHead>{t('coverage.maintenance.resource')}</TableHead><TableHead>{t('coverage.status')}</TableHead><TableHead className="text-right">{t('coverage.maintenance.impact')}</TableHead><TableHead>{t('coverage.health.latest_evidence')}</TableHead></TableRow></TableHeader>
            <TableBody>{query.data.rows.map(r=>{const url=safeMaintenanceUrl(r.source_url);return <TableRow key={r.id}>
              <TableCell className="min-w-52">{url?<a className="font-medium underline underline-offset-4" href={url} target="_blank" rel="noopener noreferrer">{r.title}</a>:<span className="font-medium">{r.title}</span>}<span className="block text-xs text-muted-foreground">{t('coverage.types.'+r.object_type)}</span>
              <details className="mt-2 text-xs"><summary className="cursor-pointer underline underline-offset-4">{t('coverage.maintenance.examples')}</summary><ul className="mt-2 space-y-1">{r.examples.map(u=><li key={u.unit_id}><Link to={coverageUnitPath(u.course_slug,unitById.get(u.unit_id)?.unit_slug)} className="underline">{u.unit_title}</Link> · {u.unit_code}</li>)}</ul></details></TableCell>
              <TableCell>{t('coverage.maintenance.state.'+r.health_status)}<span className="block text-xs text-muted-foreground">{t('coverage.maintenance.priority.'+r.priority)}</span>{r.youtube_oembed&&<div className="mt-2 border-t border-border pt-2 text-xs"><span className="block font-medium">{t('coverage.oembed.row',{status:t('coverage.oembed.state.'+r.youtube_oembed.status)})}</span>{r.youtube_oembed.observed_at&&<time className="block text-muted-foreground" dateTime={r.youtube_oembed.observed_at}>{new Date(r.youtube_oembed.observed_at).toLocaleDateString(i18n.language)}</time>}{r.youtube_oembed.review_required&&<span className="block">{t('coverage.oembed.state.review_required')}</span>}</div>}</TableCell>
              <TableCell className="text-right tabular-nums">{t('coverage.maintenance.units',{count:r.unit_count})}<span className="block text-xs text-muted-foreground">{t('coverage.maintenance.courses',{count:r.course_count})}</span></TableCell>
              <TableCell>{r.checked_at?<time dateTime={r.checked_at}>{new Date(r.checked_at).toLocaleDateString(i18n.language)}</time>:'—'}</TableCell>
            </TableRow>})}</TableBody>
          </Table>}
          <div className="flex flex-wrap items-center justify-between gap-2"><Button variant="outline" disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>{t('coverage.previous')}</Button><span className="text-sm">{fmt(page+1)} / {fmt(Math.max(1,Math.ceil(query.data.total/maintenancePageSize)))}</span><Button variant="outline" disabled={(page+1)*maintenancePageSize>=query.data.total} onClick={()=>setPage(p=>p+1)}>{t('coverage.next')}</Button></div>
        </>}
      </div>}
    </details>
  </section>;
}
