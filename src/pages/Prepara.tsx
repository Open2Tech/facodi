import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, GraduationCap, Landmark, Search, Target } from 'lucide-react';
import { StaticPageSeo } from '@/components/layout/StaticPageSeo';
import { usePublicCourses } from '@/features/courses/queries/useCourses';
import { useSchoolStarterRecommendations } from '@/features/sequences/useSequences';
import { usePreparationGoal } from '@/features/preparation/usePreparationGoal';
import { NativeSelect } from '@/components/ui/native-select';
import { Button } from '@/components/ui/button';
import type { PreparationKnowledgeLevel } from '@/entities/preparation/preparation';

type PreparationMode = 'enem' | 'vestibulares' | 'portugal' | 'concursos';

const INEP_ENEM = 'https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem';
const INEP_PROVAS = 'https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos';
const IAVE = 'https://iave.pt';
const DGES = 'https://www.dges.gov.pt';
const FUVEST = 'https://www.fuvest.br/vestibular-da-usp/';
const UNICAMP = 'https://www.comvest.unicamp.br';
const UNESP = 'https://vestibular.unesp.br';
const UERJ = 'https://www.vestibular.uerj.br';
const ITA = 'https://www.ita.br/vestibular';
const IME = 'https://vestibular.ime.eb.br';
const CPNU = 'https://www.gov.br/gestao/pt-br/concursonacional';

const PREPARATION_TARGETS = [
  { key: 'enem', label: 'ENEM', slug: 'ensino-medio-brasil', goalType: 'enem' },
  { key: 'fuvest', label: 'FUVEST', slug: null, goalType: 'vestibular' },
  { key: 'unicamp', label: 'Vestibular da Unicamp', slug: null, goalType: 'vestibular' },
  { key: 'unesp', label: 'Vestibular da Unesp', slug: null, goalType: 'vestibular' },
  { key: 'uerj', label: 'Vestibular da UERJ', slug: null, goalType: 'vestibular' },
  { key: 'ita', label: 'Vestibular do ITA', slug: null, goalType: 'vestibular' },
  { key: 'ime', label: 'Vestibular do IME', slug: null, goalType: 'vestibular' },
  { key: 'portugal', label: 'Exames nacionais — Portugal', slug: 'ensino-secundario-portugal', goalType: 'national_exam' },
  { key: 'cpnu', label: 'CPNU', slug: null, goalType: 'public_exam' },
] as const;

export default function Prepara() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const preparation = usePreparationGoal();
  const [mode, setMode] = useState<PreparationMode>('enem');
  const [search, setSearch] = useState('');
  const [targetKey, setTargetKey] = useState<(typeof PREPARATION_TARGETS)[number]['key']>('enem');
  const [targetDate, setTargetDate] = useState('');
  const [weeklyMinutes, setWeeklyMinutes] = useState(300);
  const [knowledgeLevel, setKnowledgeLevel] = useState<PreparationKnowledgeLevel>('starting');
  const [priorityAreas, setPriorityAreas] = useState('');
  const courses = usePublicCourses();
  const recommendations = useSchoolStarterRecommendations(true);
  const brSequences = (recommendations.data ?? []).filter(item => item.country === 'BR' && item.itemCount > 0).slice(0, 8);
  const ptSequences = (recommendations.data ?? []).filter(item => item.country === 'PT' && item.itemCount > 0).slice(0, 8);
  const brCourse = courses.data?.find(course => course.slug === 'ensino-medio-brasil');
  const ptCourse = courses.data?.find(course => course.slug === 'ensino-secundario-portugal');
  useEffect(() => {
    if (!preparation.data) return;
    const goal = preparation.data;
    const target = PREPARATION_TARGETS.find(item => item.slug === goal.targetSlug || item.label === goal.targetLabel);
    setTargetKey(target?.key ?? 'enem');
    setTargetDate(goal.targetDate ?? '');
    setWeeklyMinutes(goal.weeklyMinutes);
    setKnowledgeLevel(goal.knowledgeLevel);
    setPriorityAreas(goal.priorityAreas.join(', '));
  }, [preparation.data]);
  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const term = search.trim();
    navigate(term ? `/sequences?search=${encodeURIComponent(term)}` : '/sequences');
  };
  const submitGoal = (event: FormEvent) => {
    event.preventDefault();
    const target = PREPARATION_TARGETS.find(item => item.key === targetKey) ?? PREPARATION_TARGETS[0];
    preparation.save.mutate({
      goalType: target.goalType,
      targetSlug: target.slug,
      targetLabel: target.label,
      targetDate: targetDate || null,
      weeklyMinutes,
      knowledgeLevel,
      priorityAreas: priorityAreas.split(',').map(area => area.trim()).filter(Boolean).slice(0, 10),
    });
  };
  const modes: PreparationMode[] = ['enem', 'vestibulares', 'portugal', 'concursos'];
  return <>
    <StaticPageSeo path="/prepara" />
    <section className="border border-foreground bg-ink text-ink-foreground" aria-labelledby="prepara-title">
      <div className="grid h-1.5 grid-cols-4" aria-hidden="true">
        <span className="bg-primary" /><span className="bg-brand-cyan" /><span className="bg-brand-mint" /><span className="bg-brand-pink" />
      </div>
      <div className="grid gap-8 px-6 py-9 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
        <div>
          <span className="inline-flex border border-primary/60 px-2 py-1 font-mono text-xs uppercase tracking-[0.08em] text-primary">{t('prepara.identity')}</span>
          <h1 id="prepara-title" className="mt-5 max-w-3xl text-4xl font-semibold leading-[0.98] tracking-[-0.04em] sm:text-6xl">
            {t('prepara.title')}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-foreground/80">{t('prepara.description')}</p>
        </div>
        <form role="search" onSubmit={submitSearch} className="flex border border-ink-foreground/40 bg-brand-paper text-brand-ink">
          <label className="sr-only" htmlFor="prepara-search">{t('prepara.searchPlaceholder')}</label>
          <input id="prepara-search" type="search" value={search} onChange={event => setSearch(event.target.value)}
            placeholder={t('prepara.searchPlaceholder')} className="h-12 min-w-0 flex-1 bg-transparent px-4 outline-none placeholder:text-brand-ink/55" />
          <button type="submit" aria-label={t('prepara.searchButton')} className="grid w-12 shrink-0 place-items-center border-l border-brand-ink bg-primary text-brand-ink hover:brightness-95">
            <Search className="h-5 w-5" aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>

    <nav aria-label={t('prepara.modeLabel')} className="mt-6 grid grid-cols-2 border border-foreground bg-foreground lg:grid-cols-4" style={{ gap: '1px' }}>
      {modes.map(item => <button key={item} type="button" aria-pressed={mode === item}
        onClick={() => setMode(item)}
        className={`min-h-14 px-4 text-left text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-ring ${mode === item ? 'bg-primary text-brand-ink' : 'bg-card hover:bg-muted'}`}>
        {t(`prepara.modes.${item}`)}
      </button>)}
    </nav>

    <section aria-labelledby="preparation-goal-title" className="mt-6 border border-foreground bg-card">
      <div className="flex flex-col gap-5 px-5 py-5 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 id="preparation-goal-title" className="text-xl font-semibold">{t('preparationGoal.title')}</h2>
          <p className="mt-2 max-w-prose text-sm text-muted-foreground">{t('preparationGoal.description')}</p>
        </div>
        {!preparation.signedIn && <Button asChild><Link to="/login?next=%2Fprepara">{t('preparationGoal.signIn')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link></Button>}
      </div>
      {preparation.signedIn && <form onSubmit={submitGoal} className="grid gap-4 border-t border-foreground px-5 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <label className="grid gap-2 text-sm font-semibold">
          {t('preparationGoal.target')}
          <NativeSelect value={targetKey} onChange={event => setTargetKey(event.target.value as typeof targetKey)} aria-label={t('preparationGoal.target')}>
            {PREPARATION_TARGETS.map(target => <option key={target.key} value={target.key}>{target.label}</option>)}
          </NativeSelect>
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          {t('preparationGoal.targetDate')}
          <input type="date" value={targetDate} onChange={event => setTargetDate(event.target.value)}
            className="h-11 border border-foreground bg-background px-3" />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          {t('preparationGoal.weeklyTime')}
          <NativeSelect value={String(weeklyMinutes)} onChange={event => setWeeklyMinutes(Number(event.target.value))} aria-label={t('preparationGoal.weeklyTime')}>
            {[150, 300, 450, 600, 900].map(minutes => <option key={minutes} value={minutes}>{minutes / 60} h/semana</option>)}
          </NativeSelect>
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          {t('preparationGoal.knowledgeLevel')}
          <NativeSelect value={knowledgeLevel} onChange={event => setKnowledgeLevel(event.target.value as PreparationKnowledgeLevel)} aria-label={t('preparationGoal.knowledgeLevel')}>
            {(['starting', 'developing', 'advanced'] as const).map(level => <option key={level} value={level}>{t(`preparationGoal.levels.${level}`)}</option>)}
          </NativeSelect>
        </label>
        <label className="grid gap-2 text-sm font-semibold sm:col-span-2 lg:col-span-3">
          {t('preparationGoal.priorityAreas')}
          <input type="text" value={priorityAreas} onChange={event => setPriorityAreas(event.target.value)}
            placeholder={t('prepara.areas.math')} className="h-11 border border-foreground bg-background px-3" />
        </label>
        <div className="flex items-end">
          <button type="submit" disabled={preparation.save.isPending} className="min-h-11 w-full border border-brand-ink bg-primary px-4 text-sm font-semibold text-brand-ink hover:brightness-95 disabled:cursor-wait disabled:opacity-60">
            {preparation.save.isPending ? t('preparationGoal.saving') : t('preparationGoal.save')}
          </button>
        </div>
        {preparation.save.isError && <p role="alert" className="sm:col-span-2 lg:col-span-4 text-sm text-correction">{preparation.save.error.message}</p>}
        {preparation.save.isSuccess && <p role="status" className="sm:col-span-2 lg:col-span-4 text-sm font-semibold">{t('preparationGoal.saved')}</p>}
      </form>}
    </section>

    {mode === 'enem' && <section className="mt-8" aria-labelledby="enem-title">
      <div className="grid gap-px border border-foreground bg-foreground lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,.65fr)]">
        <div className="bg-brand-cyan px-6 py-8 text-brand-ink sm:px-8 sm:py-10">
          <div className="flex items-start justify-between gap-5">
            <div>
              <h2 id="enem-title" className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t('prepara.enem.title')}</h2>
              <p className="mt-3 max-w-prose leading-relaxed text-brand-ink/85">{t('prepara.enem.description')}</p>
            </div>
            <Target className="h-10 w-10 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div className="mt-7 flex flex-wrap gap-2">
            {['languages', 'humanities', 'naturalSciences', 'math', 'writing'].map(area => <span key={area}
              className="border border-brand-ink/40 bg-brand-paper px-3 py-2 text-sm font-semibold">{t(`prepara.areas.${area}`)}</span>)}
          </div>
          {brCourse && <Link to={`/courses/${encodeURIComponent(brCourse.slug)}`}
            className="mt-8 inline-flex min-h-11 items-center gap-2 border border-brand-ink bg-brand-ink px-4 text-sm font-semibold text-brand-cyan">
            {t('prepara.openBrCourse')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>}
        </div>
        <aside className="bg-card px-6 py-8 sm:px-8" aria-label={t('prepara.officialSources')}>
          <h3 className="flex items-center gap-2 text-xl font-semibold"><Landmark className="h-5 w-5" aria-hidden="true" />INEP</h3>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('prepara.enem.sourceNotice')}</p>
          <ul className="mt-5 divide-y divide-input border-y border-input">
            <li><a href={INEP_ENEM} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-2 py-3 text-sm font-semibold underline underline-offset-4">{t('prepara.officialExamPage')}<ArrowUpRight className="ml-auto h-4 w-4" aria-hidden="true" /></a></li>
            <li><a href={INEP_PROVAS} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-2 py-3 text-sm font-semibold underline underline-offset-4">{t('prepara.previousPapers')}<ArrowUpRight className="ml-auto h-4 w-4" aria-hidden="true" /></a></li>
          </ul>
        </aside>
      </div>

      <div className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-foreground pb-4">
          <div><h3 className="text-2xl font-semibold">{t('prepara.availableSequences')}</h3><p className="mt-2 max-w-prose text-sm text-muted-foreground">{t('prepara.sequenceNotice')}</p></div>
          <Link to="/sequences" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('prepara.browseSequences')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
        {recommendations.isPending ? <div aria-hidden="true" className="mt-5 min-h-40" />
          : recommendations.isError ? <p className="mt-5 text-sm text-muted-foreground">{recommendations.error.message}</p>
          : brSequences.length ? <ul className="mt-5 grid gap-px border border-foreground bg-foreground sm:grid-cols-2">
            {brSequences.map(item => <li key={item.id} className="bg-card p-5">
              <Link to={`/sequences/${encodeURIComponent(item.slug)}`} className="group flex min-h-24 flex-col justify-between gap-4">
                <span className="flex items-start gap-3"><BookOpen className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><span className="font-semibold group-hover:underline group-hover:underline-offset-4">{item.title}</span></span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">{t('prepara.lessonCount', { count: item.itemCount })}</span>
              </Link>
            </li>)}
          </ul> : <p className="mt-5 text-sm text-muted-foreground">{t('prepara.noSequences')}</p>}
      </div>
    </section>}

    {mode === 'vestibulares' && <section className="mt-8 border border-foreground" aria-labelledby="vestibulares-title">
      <div className="bg-brand-mint px-6 py-8 text-brand-ink sm:px-8">
        <h2 id="vestibulares-title" className="text-3xl font-semibold">{t('prepara.vestibulares.title')}</h2>
        <p className="mt-3 max-w-prose text-brand-ink/85">{t('prepara.vestibulares.description')}</p>
      </div>
      <ul className="grid gap-px bg-foreground md:grid-cols-2 xl:grid-cols-3">
        {[
          ['FUVEST', FUVEST, 'fuvest'],
          ['Unicamp', UNICAMP, 'unicamp'],
          ['Unesp', UNESP, 'unesp'],
          ['UERJ', UERJ, 'uerj'],
          ['ITA', ITA, 'ita'],
          ['IME', IME, 'ime'],
        ].map(([title, href, key]) => <li key={key} className="bg-card p-6">
          <h3 className="text-xl font-semibold">{title}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{t(`prepara.vestibulares.${key}`)}</p>
          <a href={href} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('prepara.officialPage')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>
        </li>)}
      </ul>
      <div className="border-t border-foreground px-6 py-5 text-sm text-muted-foreground">{t('prepara.sourceNotice')}</div>
    </section>}

    {mode === 'portugal' && <section className="mt-8" aria-labelledby="portugal-title">
      <div className="grid gap-px border border-foreground bg-foreground lg:grid-cols-[1fr_1fr]">
        <div className="bg-brand-cyan px-6 py-8 text-brand-ink sm:px-8">
          <h2 id="portugal-title" className="text-3xl font-semibold">{t('prepara.portugal.title')}</h2>
          <p className="mt-3 max-w-prose text-brand-ink/85">{t('prepara.portugal.description')}</p>
          {ptCourse && <Link to={`/courses/${encodeURIComponent(ptCourse.slug)}`} className="mt-6 inline-flex min-h-11 items-center gap-2 border border-brand-ink bg-brand-ink px-4 text-sm font-semibold text-brand-cyan">{t('prepara.openPtCourse')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>}
        </div>
        <div className="bg-card px-6 py-8 sm:px-8">
          <h3 className="text-xl font-semibold">{t('prepara.officialSources')}</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <a href={IAVE} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-between border border-foreground px-4 text-sm font-semibold hover:bg-muted">IAVE<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>
            <a href={DGES} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-between border border-foreground px-4 text-sm font-semibold hover:bg-muted">DGES<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>
          </div>
        </div>
      </div>
      {!!ptSequences.length && <ul className="mt-6 grid gap-px border border-foreground bg-foreground sm:grid-cols-2">
        {ptSequences.map(item => <li key={item.id} className="bg-card p-5"><Link to={`/sequences/${encodeURIComponent(item.slug)}`} className="flex min-h-20 items-start gap-3 font-semibold hover:underline hover:underline-offset-4"><GraduationCap className="h-5 w-5 shrink-0" aria-hidden="true" />{item.title}</Link></li>)}
      </ul>}
    </section>}

    {mode === 'concursos' && <section className="mt-8 border border-foreground" aria-labelledby="concursos-title">
      <div className="grid gap-8 px-6 py-8 sm:px-8 lg:grid-cols-[1fr_20rem]">
        <div>
          <h2 id="concursos-title" className="text-3xl font-semibold">{t('prepara.concursos.title')}</h2>
          <p className="mt-3 max-w-prose text-muted-foreground">{t('prepara.concursos.description')}</p>
        </div>
        <a href={CPNU} target="_blank" rel="noopener noreferrer" className="flex min-h-20 items-center justify-between border border-foreground bg-primary px-5 text-brand-ink">
          <span><span className="block text-sm font-semibold">CPNU</span><span className="mt-1 block text-xs">{t('prepara.concursos.official')}</span></span><ArrowUpRight className="h-5 w-5" aria-hidden="true" />
        </a>
      </div>
      <div className="grid gap-px border-t border-foreground bg-foreground sm:grid-cols-2 lg:grid-cols-4">
        {['administrative', 'technology', 'education', 'management'].map(area => <Link key={area} to={`/resources?area=${area}`}
          className="flex min-h-36 flex-col justify-between bg-card p-5 hover:bg-muted">
          <Landmark className="h-6 w-6" aria-hidden="true" />
          <span className="mt-8 font-semibold">{t(`prepara.concursos.areas.${area}`)}</span>
          <span className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">{t('prepara.browseResources')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
        </Link>)}
      </div>
      <div className="border-t border-foreground px-6 py-5 text-sm text-muted-foreground"><CalendarDays className="mr-2 inline h-4 w-4" aria-hidden="true" />{t('prepara.concursos.notice')}</div>
    </section>}

    <section className="mt-10 border-t border-foreground pt-8" aria-labelledby="my-progress-title">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><h2 id="my-progress-title" className="text-2xl font-semibold">{t('prepara.progressTitle')}</h2><p className="mt-2 max-w-prose text-sm text-muted-foreground">{t('prepara.progressDescription')}</p></div>
        <Link to="/my" className="inline-flex min-h-11 items-center gap-2 self-start border border-foreground px-4 py-2 text-sm font-semibold hover:bg-muted">{t('prepara.progressCta')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>
      </div>
    </section>
  </>;
}
