import { groupReadingsByPriority } from '@/entities/course/readingPriority';
import { AcademicSource } from '@/components/course/AcademicSource';
import { readGuidedAssessment, studyDescription, resolveAssessmentReferences, readAssessmentVideo, assessmentVideoPath } from '@/entities/module/guidedAssessment';
import { StudyReferenceText } from '@/components/course/StudyReferenceText';
import { ModuleFormativeQuiz } from '@/components/course/ModuleFormativeQuiz';
import { parseFormativeQuiz } from '@/entities/module/formativeQuiz';
import { ModuleConceptNote } from '@/components/course/ModuleConceptNote';
import { ModuleSelfReview } from '@/components/course/ModuleSelfReview';
import { ModuleStudyEstimate } from '@/components/course/ModuleStudyEstimate';
import { ModuleCurricularProgress } from '@/components/course/ModuleCurricularProgress';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { LearningDetailHeader, LearningSectionHeading } from '@/components/layout/LearningDetailHeader';
import { useEffect, useState } from 'react';
import { StudySectionIndex } from '@/components/layout/StudySectionIndex';
import { SectionLink } from '@/components/layout/SectionLink';
import { ArrowLeft, ArrowRight, BookOpen, BookOpenCheck, ChevronRight, ClipboardList, GraduationCap, Link2 } from 'lucide-react';
import { readerAlias } from '@/entities/course/lessonReader';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useModule, useModuleContext } from '@/features/modules/useModules';
import { moduleResourcePath, type StudyModuleDetail } from '@/entities/module/module.api';
import { unitPath } from '@/entities/course/course.paths';
import { LearningContext } from '@/components/learning/LearningPathGuide';
import { PageState } from '@/components/layout/PageState';
import { PageSeo, NoIndex } from '@/components/layout/PageSeo';
import { ShareButton } from '@/components/share/ShareButton';
import { StudyNotesAction } from '@/components/notes/StudyNotesAction';
import { resourceMeta } from '@/shared/seo/seo';
import { TypeBadge } from '@/components/catalog/TypeBadge';
import { plainText, stringList } from '@/shared/lib/text';
import { catalogReturnLinkState, catalogReturnPath } from '@/shared/lib/navigation';

const GROUPS = ['module','topic','playlist','video','document','external_resource'] as const;
type LearningItem = StudyModuleDetail['items'][number];

function metaText(metadata: StudyModuleDetail['module']['metadata'], key: string) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;
  const value = metadata[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}


function FormulaReference({ metadata }: { metadata: StudyModuleDetail['module']['metadata'] }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [copied, setCopied] = useState('');
  const raw = metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata.formulas : null;
  const formulas = (Array.isArray(raw) ? raw : []).flatMap(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const { id, title, category, latex, notes } = item;
    return typeof id === 'string' && typeof title === 'string' && typeof category === 'string' && typeof latex === 'string'
      ? [{ id, title, category, latex, notes: typeof notes === 'string' ? notes : '' }] : [];
  });
  if (!formulas.length) return null;
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const categories = [...new Set(formulas.map(item => item.category))];
  const visible = formulas.filter(item => (!category || item.category === category) && normalize(item.title + ' ' + item.category + ' ' + item.notes).includes(normalize(search)));
  return <section aria-labelledby="module-formulas" className="mt-10 border-t border-input pt-9">
    <LearningSectionHeading id="module-formulas">Fórmulas úteis</LearningSectionHeading>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-semibold">Pesquisar fórmulas<input type="search" value={search} onChange={event => setSearch(event.target.value)} className="mt-1 block min-h-11 w-full border border-input bg-background px-3" /></label>
      <label className="text-sm font-semibold">Categoria<NativeSelect value={category} onChange={event => setCategory(event.target.value)} className="mt-1 block min-h-11 w-full border border-input bg-background px-3"><option value="">Todas</option>{categories.map(value => <option key={value}>{value}</option>)}</NativeSelect></label>
    </div>
    <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">{visible.length} / {formulas.length} fórmulas</p>
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">{visible.map(item => <li key={item.id} className="min-w-0 border border-input bg-card p-4">
      <p className="text-xs text-muted-foreground">{item.category}</p><h3 className="mt-1 font-semibold">{item.title}</h3>
      <code className="mt-3 block whitespace-pre-wrap break-words text-sm">{item.latex}</code>
      {item.notes && <p className="mt-3 text-sm text-muted-foreground">{item.notes}</p>}
      <button type="button" className="mt-3 min-h-11 text-sm font-semibold underline" onClick={async () => { try { await navigator.clipboard.writeText(item.latex); setCopied(item.id); } catch { setCopied('error'); } }}>{copied === item.id ? 'Copiado' : 'Copiar LaTeX'}</button>
    </li>)}</ul>
    {!visible.length && <p className="mt-4 text-sm">Nenhuma fórmula encontrada.</p>}
    {copied === 'error' && <p role="status">Não foi possível copiar. Selecione a expressão manualmente.</p>}
  </section>;
}

export default function ModuleDetails() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const location = useLocation();
  const { module: query, contents } = useModule(slug);
  const context = useModuleContext(query.data?.id);
  const ready = Boolean(query.data);
  const anchorReady = location.hash === '#module-curricular-context' ? ready && context.isSuccess : ready;
  useEffect(() => {
    if (!anchorReady || !location.hash.startsWith('#module-')) return;
    const frame = requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [anchorReady, location.hash, slug]);

  if (query.isPending) return <PageState loading />;
  if (query.error) return <PageState title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} />;
  if (!query.data) return <><NoIndex /><PageState title={t('common.notFound')} description={t('common.notFoundDescription')} /></>;

  const module = query.data;
  const items = contents.data ?? [];
  const units = context.data ?? [];
  const objectives = [...new Set(stringList(module.objectives).map(objective => objective.trim()))];
  const catalog = catalogReturnPath(location.state, '/resources?type=module');
  const catalogType = new URL(catalog, 'https://internal.invalid').searchParams.get('type');
  const alias = readerAlias(module.metadata);
  if (alias) return <Navigate replace to={alias + (new URLSearchParams(location.search).get('notes') === 'module' ? '&notes=module' : '')} />;
  const activity = metaText(module.metadata,'activity_prompt');
  const deliverable = metaText(module.metadata,'suggested_deliverable');
  const guidedAssessment = readGuidedAssessment(module.metadata);
  const guidedVideo = readAssessmentVideo(module.metadata);
  const guidedReferences = guidedAssessment ? resolveAssessmentReferences(guidedAssessment, items) : [];
  const selfReview = [metaText(module.metadata,'self_review_criteria'), guidedAssessment?.review].filter((value): value is string => Boolean(value)).filter((value, index, values) => values.indexOf(value) === index).join('\n\n');
  const workedSolution = metaText(module.metadata,'worked_solution');
  const conceptNote = metaText(module.metadata,'concept_note');
  const formativeQuiz = parseFormativeQuiz(module.metadata);
  const grouped = GROUPS.map(type => ({
    type, items: items.filter(item => item.object_type === type),
  })).filter(group => group.items.length > 0);
  const known = new Set<string>(GROUPS);
  const other = items.filter(item => !known.has(item.object_type));
  if (other.length) {
    const references = grouped.find(group => group.type === 'external_resource');
    if (references) references.items.push(...other);
    else grouped.push({ type: 'external_resource', items: other });
  }

  return <article>
    <PageSeo {...resourceMeta({ ...module, object_type: 'module' }, null, { resources: t('nav.resources'), type: t('objectTypes.module') })} />
    <nav aria-label={t('unit.breadcrumb')} className="mb-8 text-sm">
      <ol className="flex flex-wrap items-center gap-2 text-muted-foreground [&>li]:min-w-0 [&>li]:max-w-full [&>li]:[overflow-wrap:anywhere]">
        <li><Link to={catalog} state={catalogReturnLinkState(location.state, '/resources?type=module')} className="inline-flex items-center gap-1 underline underline-offset-4">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t(catalogType === 'module' ? 'studyModules.title' : 'nav.resources')}
        </Link></li>
        <li aria-hidden="true"><ChevronRight className="h-4 w-4" /></li>
        <li aria-current="page" className="text-foreground">{module.title}</li>
      </ol>
    </nav>
    <LearningDetailHeader kind="module" title={module.title} beforeTitle={<><div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 border border-foreground bg-brand-mint px-3 py-1.5 text-xs font-semibold uppercase text-brand-ink">
          <BookOpenCheck className="h-4 w-4" aria-hidden="true" />{t('objectTypes.module')}
        </span>
        {contents.isSuccess && <span className="font-mono text-xs text-muted-foreground">{t('studyModules.resourceCount',{count:items.length})}</span>}
      </div></>}>
      {module.description && <p className="mt-5 max-w-3xl text-lg leading-relaxed text-muted-foreground">
        {plainText(studyDescription(module.description, guidedAssessment))}
      </p>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button asChild layout="contextual"><SectionLink hash="#module-materials">
          <BookOpen className="h-4 w-4" aria-hidden="true" />{t('studyModules.materials')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
        </SectionLink></Button>
        <ShareButton title={module.title} /><StudyNotesAction scope="module" resource={{ id: module.id, slug: module.slug, title: module.title, type: 'module', href: `/modules/${encodeURIComponent(module.slug)}` }} /></div>
    </LearningDetailHeader>
    {contents.isSuccess && <ModuleCurricularProgress module={module} units={units} />}
    <StudySectionIndex label={t('studyModules.title')} sections={[
      { hash: '#module-objectives', label: t('resource.objectives'), icon: BookOpenCheck, visible: objectives.length > 0 },
      { hash: '#module-concept', label: t('studyModules.conceptNote'), icon: BookOpen, visible: Boolean(conceptNote) },
      { hash: '#module-practice', label: t('studyModules.practice'), icon: ClipboardList, visible: Boolean(activity || deliverable || selfReview || workedSolution || guidedAssessment) },
      { hash: '#module-quiz', label: t('studyModules.quiz.title'), icon: ClipboardList, visible: Boolean(formativeQuiz) },
      { hash: '#module-materials', label: t('studyModules.materials'), icon: BookOpen, count: contents.isSuccess ? items.length : undefined },
      { hash: '#module-curricular-context', label: t('studyModules.linkedUnits'), icon: GraduationCap, count: units.length, visible: units.length > 0 },
    ]} />
    {!!objectives.length && <section aria-labelledby="module-objectives" className="mt-10 border-t border-input pt-9">
      <LearningSectionHeading id="module-objectives">{t('resource.objectives')}</LearningSectionHeading>
      <ol className="mt-4 space-y-3">
        {objectives.map((objective, index) => <li key={objective} className="flex items-start gap-4 leading-relaxed">
          <span aria-hidden="true" className="shrink-0 font-mono text-sm text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
          <span className="min-w-0 break-words">{objective}</span>
        </li>)}
      </ol>
    </section>}
    <FormulaReference key={module.id} metadata={module.metadata} />
    <ModuleConceptNote note={conceptNote} />
    {(activity || deliverable || selfReview || workedSolution || guidedAssessment) && <section aria-labelledby="module-practice" className="mt-10 border border-foreground border-t-4 border-t-primary bg-card p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center border border-foreground bg-primary text-brand-ink" aria-hidden="true">
          <ClipboardList className="h-5 w-5" />
        </span>
        <h2 id="module-practice" tabIndex={-1} className="scroll-mt-28 text-2xl font-semibold">{t('studyModules.practice')}</h2>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{t('studyModules.practiceNotice')}</p>
      <ModuleStudyEstimate metadata={module.metadata} />
      <dl className="mt-6 space-y-5">
        {activity && <div><dt className="text-sm font-semibold">{t('studyModules.activity')}</dt><dd className="mt-1 whitespace-pre-wrap leading-relaxed"><StudyReferenceText text={activity} /></dd></div>}
        {deliverable && <div><dt className="text-sm font-semibold">{t('studyModules.deliverable')}</dt><dd className="mt-1 whitespace-pre-wrap leading-relaxed"><StudyReferenceText text={deliverable} /></dd></div>}
      </dl>
      {guidedAssessment && <section aria-labelledby="module-guided-assessment" className="mt-6 border-t border-input pt-5">
        <h3 id="module-guided-assessment" className="font-semibold">{t('studyModules.guidedAssessment')}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t('studyModules.guidedAssessmentNotice')}</p>
        <p className="mt-3 whitespace-pre-wrap leading-relaxed"><StudyReferenceText text={guidedAssessment.attempt} /></p>
        {guidedVideo && context.isSuccess && <div className="mt-4 border border-input p-3">
          <p className="text-xs font-semibold text-muted-foreground">{t('studyModules.assessmentVideo')}</p>
          <Link to={assessmentVideoPath(guidedVideo, units, location.search)} state={location.state} className="mt-1 inline-flex items-start gap-2 text-sm font-medium underline underline-offset-4"><span className="break-words">{guidedVideo.title}</span><ArrowRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /></Link>
        </div>}
        {!!guidedReferences.length && <ul aria-label={t('studyModules.assessmentReferences')} className="mt-4 space-y-2">
          {guidedReferences.map(item => <li key={item.id}><Link to={moduleResourcePath(item.object_type, item.slug)} className="inline-flex items-start gap-2 text-sm font-medium underline underline-offset-4"><span className="break-words">{item.title}</span><ArrowRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /></Link></li>)}
        </ul>}
      </section>}
      <ModuleSelfReview key={module.id} criteria={selfReview} solution={workedSolution} />
    </section>}
    {formativeQuiz && <ModuleFormativeQuiz key={module.id} quiz={formativeQuiz} />}
    <section aria-labelledby="module-materials" className="mt-10 border-t border-input pt-9">
      <LearningSectionHeading id="module-materials">{t('studyModules.materials')}</LearningSectionHeading>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">{t('studyModules.materialsDescription')}</p>
      {contents.isPending ? <PageState compact loading /> : contents.isError
        ? <PageState compact level="h3" title={t('common.error')} description={contents.error.message} retry={() => void contents.refetch()} />
        : grouped.length ? <div className="mt-9 space-y-9">
        {grouped.map(group => <section key={group.type} aria-label={t(`objectTypes.${group.type}`,{defaultValue:group.type})}>
          <h3 className="mb-4 text-lg font-semibold">{t(`studyModules.groupTitles.${group.type}`,{defaultValue:t(`objectTypes.${group.type}`,{defaultValue:group.type})})}
            <span className="ml-2 font-mono text-sm font-normal text-muted-foreground">({group.items.length})</span>
          </h3>
          {(group.type === 'external_resource' ? groupReadingsByPriority(group.items) : [{ priority: undefined, items: group.items }]).map(subgroup => <div key={subgroup.priority ?? 'legacy'} className="mt-4">
            {subgroup.priority && <h4 className="mb-2 text-sm font-semibold">{t(`unitReadings.priority.${subgroup.priority}`)}</h4>}
          <ol className="divide-y divide-input border-y border-input">
            {subgroup.items.map((item: LearningItem) => <li key={item.id}>
              <Link className="group flex min-h-12 items-start justify-between gap-3 px-2 py-4 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:gap-4"
                to={moduleResourcePath(item.object_type,item.slug)}>
                <div className="min-w-0 flex-1 space-y-1">
                  <span className="block break-words font-semibold group-hover:underline group-hover:underline-offset-4">{item.title}</span>
                  {item.description && <span className="line-clamp-2 block text-sm leading-relaxed text-muted-foreground">{plainText(item.description)}</span>}
                  {(item.object_type === 'external_resource' || item.object_type === 'document') && <AcademicSource metadata={item} compact />}
                  <TypeBadge type={item.object_type}
                    label={t(`objectTypes.${item.object_type}`,{defaultValue:item.object_type})}
                    className="mt-2" />
                </div>
                <Link2 className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </li>)}
          </ol>
          </div>)}
        </section>)}
      </div> : <PageState level="h3" title={t('studyModules.noMaterials')} description={t('studyModules.noMaterialsText')} />}
    </section>
    {context.error && <PageState compact level="h3" title={t('common.error')} description={context.error.message} retry={() => void context.refetch()} />}
    {!!units.length && <section aria-labelledby="module-curricular-context" className="mt-10 border-y border-input py-7">
      <h2 id="module-curricular-context" tabIndex={-1} className="scroll-mt-28 text-lg font-semibold">{t('studyModules.linkedUnits')}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{t('studyModules.linkedUnitsDescription')}</p>
      <ul className="mt-4 flex flex-wrap gap-3">
        {units.map(unit => <li key={unit.id}>
          <Link to={unitPath(unit.courses.slug,unit.slug)} className="inline-flex items-center gap-2 border border-foreground bg-card px-4 py-2 text-sm font-semibold transition-colors hover:bg-brand-orange hover:text-brand-ink">
            {unit.title}<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </li>)}
      </ul>
    </section>}
    <LearningContext focus="module" />
    <p className="mt-12 max-w-4xl border-t border-input pt-6 text-sm leading-relaxed text-muted-foreground">
      {t('studyModules.disclaimer')}
    </p>
  </article>;
}
