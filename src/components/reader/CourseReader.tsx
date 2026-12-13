import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleDot, ExternalLink, LogIn } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ShareAchievementButton } from '@/components/share/ShareAchievementButton';
import { StudyNotesReview } from '@/components/notes/StudyNotesReview';
import { StudyNotesAction } from '@/components/notes/StudyNotesAction';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import { useSaveCommunityReview } from '@/features/courses/queries/useCommunityReviewResults';
import { useCommunityProgress } from '@/features/courses/queries/useCommunityProgress';
import { PageState } from '@/components/layout/PageState';
import { Button } from '@/components/ui/button';
import { AcademicSource } from '@/components/course/AcademicSource';
import { PageSeo } from '@/components/layout/PageSeo';
import { YouTubePlayer } from '@/components/resource/YouTubePlayer';
import { CourseReview } from './CourseReview';
import { LessonCheckpoint } from './LessonCheckpoint';
import { ExoDocumentationGallery } from './ExoDocumentationGallery';
import { readExoDocumentationScreens } from '@/entities/course/exoDocumentationScreens';
import { DocumentationScreens } from './DocumentationScreens';
import { OdooScreenFigure } from './OdooScreenFigure';
import { TeachingFigure } from './TeachingFigure';
import { useLinkedCatalogAssets } from '@/features/courses/queries/useLinkedCatalogAssets';
import { useModule } from '@/features/modules/useModules';
import type { LearningObject } from '@/entities/course/course.types';
import { lessonNumber, readerPath, readFigure, readCheckpoint, readOdooScreen, readerReferences, readDocumentationScreens, readVisualCheckpoint } from '@/entities/course/lessonReader';
import { youtubeIdFromUrl } from '@/entities/course/video';
import type { StudyModuleDetail } from '@/entities/module/module.api';
import { stringList } from '@/shared/lib/text';
import { safeExternalUrl } from '@/shared/lib/navigation';
import { resourceMeta } from '@/shared/seo/seo';
import * as stylex from '@stylexjs/stylex';
import { NativeSelect } from '@/components/ui/native-select';

const actionStyles = stylex.create({
  pushEnd: { marginInlineStart: 'auto' },
});

function shortTitle(title: string) { return title.replace(/^\d+\s*·\s*/, ''); }

function Lesson({ detail }: { detail: Pick<StudyModuleDetail, 'module' | 'items'> }) {
  const { module, items } = detail;
  const { t } = useTranslation(undefined, { lng: module.language });
  const videos = items.filter(item => item.object_type === 'video' && youtubeIdFromUrl(item.source_url));
  const [videoIndex, setVideoIndex] = useState(0);
  const video = videos[videoIndex];
  const videoId = youtubeIdFromUrl(video?.source_url);
  const metadata = module.metadata && typeof module.metadata === 'object' && !Array.isArray(module.metadata) ? module.metadata : {};
  const figure = readFigure(module.metadata);
  const checkpoint = readCheckpoint(module.metadata);
  const visualCheckpoint = readVisualCheckpoint(module.metadata);
  const screen = readOdooScreen(module.metadata);
  const documentationScreens = readDocumentationScreens(module.metadata);
  const references = new Map<string, { label: string; source?: StudyModuleDetail['items'][number] }>(
    readerReferences(module.metadata, module.source_url).map(url => [url, { label: new URL(url).hostname + new URL(url).pathname }]),
  );
  for (const item of items) {
    if (item.object_type !== 'external_resource') continue;
    const url = safeExternalUrl(item.source_url);
    if (url && (item.source_first === true || references.get(url)?.source?.source_first !== true)) {
      references.set(url, { label: item.title, source: item });
    }
  }
  const exoScreens = readExoDocumentationScreens(module.metadata, module.language);
  return <div className="space-y-7">
    <p className="max-w-prose text-lg leading-relaxed">{module.description}</p>
    {figure && <TeachingFigure figure={figure} language={module.language} />}
    {typeof metadata.suggested_deliverable === 'string' && <section><h3 className="mb-2 text-xl font-bold">{t('reader.workflow')}</h3><p className="max-w-prose leading-relaxed">{metadata.suggested_deliverable}</p>
      {screen && <OdooScreenFigure screen={screen} language={module.language} />}
    </section>}
    <DocumentationScreens key={`${module.id}-documentation`} screens={documentationScreens} language={module.language} />
    <ExoDocumentationGallery key={`${module.id}-exo`} screens={exoScreens} language={module.language} />
    {visualCheckpoint && (screen || documentationScreens.length > 0 || exoScreens.length > 0) && <section className="space-y-2">
      <h3 className="text-lg font-semibold">{module.language === 'pt' ? 'Desafio visual' : 'Visual challenge'}</h3>
      <p className="text-sm text-muted-foreground">{module.language === 'pt' ? 'Consulta as capturas e as respetivas legendas antes de responder.' : 'Review the screenshots and their captions before answering.'}</p>
      <LessonCheckpoint key={module.id + '-visual'} checkpoint={visualCheckpoint} language={module.language} />
    </section>}
    {video && videoId && <section className="space-y-3">
      <h3 className="text-xl font-bold">{t('reader.watch')}</h3>
      {videos.length > 1 && <NativeSelect aria-label={t('reader.watch')} value={videoIndex} onChange={e => setVideoIndex(Number(e.target.value))}>
        {videos.map((v, i) => <option key={v.id} value={i}>{v.title} · {v.language.toUpperCase()}</option>)}
      </NativeSelect>}
      <YouTubePlayer key={videoId} videoId={videoId} title={video.title} thumbnail={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} />
      <p className="text-sm text-muted-foreground"><a href={video.source_url!} target="_blank" rel="noreferrer" className="underline">{video.title}</a> · {video.language.toUpperCase()}{video.description && <> · {video.description}</>}</p>
    </section>}
    {typeof metadata.activity_prompt === 'string' && <section className="border border-foreground bg-card p-5">
      <h3 className="text-xl font-bold">{t('reader.practice')}</h3><p className="my-3 leading-relaxed">{metadata.activity_prompt}</p>
      {typeof metadata.self_review_criteria === 'string' && <details className="border-t border-input pt-3"><summary className="cursor-pointer py-1 font-semibold">{t('reader.answer')}</summary><p className="mt-3">{metadata.self_review_criteria}</p></details>}
    </section>}
    {checkpoint && <LessonCheckpoint key={module.id} checkpoint={checkpoint} language={module.language} />}
    {references.size > 0 && <section className="border-t border-input pt-4">
      <h3 className="mb-2 text-sm font-semibold">{t('reader.source')}</h3>
      <ul className="space-y-2">
        {Array.from(references, ([url, { label, source }]) => <li key={url} className="space-y-1">
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-start gap-2 text-sm underline underline-offset-4">
            <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span><ExternalLink size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          </a>
          <AcademicSource metadata={source} language={module.language} compact />
        </li>)}
      </ul>
    </section>}
  </div>;
}

export default function CourseReader({ course, editions }: { course: LearningObject; editions: Record<string, string> }) {
  const { t } = useTranslation(undefined, { lng: course.language });
  const source = safeExternalUrl(course.source_url);
  const outcomes = stringList(course.objectives);
  const [params, changeParams] = useSearchParams();
  const outline = useLinkedCatalogAssets(course.id, 'module');
  const modules = outline.data ?? [];
  const location = useLocation();
  const progress = useCommunityProgress(course.id, modules.map(module => module.id));
  const reviewSave = useSaveCommunityReview(progress.userId, course.id);
  const number = lessonNumber(params.get('lesson'), modules.length);
  const active = modules[number - 1];
  const { module: lesson, contents: lessonContents } = useModule(active?.slug ?? '');
  const titleRef = useRef<HTMLHeadingElement>(null);
  const attemptedStart = useRef(new Set<string>());
  const start = progress.start.mutate;
  const loadedId = lessonContents.isSuccess ? lesson.data?.id : undefined;
  const activeId = active?.id;
  const hasStarted = !!activeId && progress.byId.has(activeId);
  useEffect(() => {
    if (!progress.signedIn || !progress.isSuccess || !activeId || loadedId !== activeId || hasStarted) return;
    const key = progress.userId + ':' + activeId;
    if (attemptedStart.current.has(key)) return;
    attemptedStart.current.add(key);
    start(activeId);
  }, [progress.signedIn, progress.userId, progress.isSuccess, activeId, loadedId, hasStarted, start]);
  const completed = !!activeId && progress.byId.get(activeId)?.status === 'completed';
  const previousSlug = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (active && previousSlug.current && previousSlug.current !== active.slug) {
      titleRef.current?.focus({ preventScroll: true });
      titleRef.current?.scrollIntoView({ block: 'start' });
    }
    previousSlug.current = active?.slug;
  }, [active]);
  function navigateTo(n: number) {
    changeParams(previous => { const next = new URLSearchParams(previous); next.set('lesson', String(n)); return next; });
  }
  return <article lang={course.language} className="pb-8">
    <PageSeo {...resourceMeta(course, null, {resources:t('nav.resources'), type:t('reader.course')})} />
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-input pb-5">
      <div className="min-w-0"><div className="flex items-center gap-3"><span className="shrink-0 rounded border border-foreground bg-brand-mint p-2 text-brand-ink"><BookOpen aria-hidden="true" /></span><h1 className="min-w-0 max-w-xl text-xl font-semibold [overflow-wrap:anywhere]">{course.title}</h1></div>
        <details className="mt-2 max-w-prose text-sm"><summary className="cursor-pointer py-1 underline underline-offset-4">{t('reader.about')}</summary>
          <p className="mt-2">{t('reader.training')}</p>
          <ul className="my-3 list-disc space-y-1 pl-5">{outcomes.map(outcome => <li key={outcome}>{outcome}</li>)}</ul>
          {source && <a href={source} target="_blank" rel="noreferrer" className="font-medium underline">{t('reader.syllabus')}</a>}
        </details></div>
      <nav aria-label={t('reader.editions')} className="flex min-w-0 flex-wrap gap-3">{Object.entries(editions).filter(([lang])=>lang!==course.language).map(([lang,slug])=><Link key={lang} lang={lang} to={readerPath(slug,number)} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{new Intl.DisplayNames([lang],{type:'language'}).of(lang)}</Link>)}</nav>
    </header>
    {modules.length > 0 && <section aria-label={t('sequences.yourProgress')} className="mb-5 border border-input bg-card px-4 py-3">
      {!progress.signedIn ? <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted-foreground">{t('sequences.guest')}</p>
        <Link to={`/login?next=${encodeURIComponent(location.pathname + location.search + location.hash)}`} className="inline-flex items-center gap-2 font-semibold underline underline-offset-4"><LogIn size={16} aria-hidden="true" />{t('sequences.signIn')}</Link>
      </div> : progress.isError ? <p role="alert" className="text-sm">{t('sequences.loadFailed')} <button type="button" className="font-semibold underline" onClick={() => void progress.refetch()}>{t('common.retry')}</button></p>
        : !progress.isSuccess ? <p role="status" className="text-sm text-muted-foreground">{t('common.loading')}</p>
        : <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <SequenceProgress className="min-w-0 flex-1 basis-48" completed={progress.completed} total={modules.length} label={t('sequences.progressLabel', { title: course.title })} />
          {progress.nextLesson !== null && progress.nextLesson !== number && <Link className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4" to={readerPath(course.slug, progress.nextLesson)}>{t('sequences.continue', { title: shortTitle(modules[progress.nextLesson - 1].title) })}<ArrowRight size={16} aria-hidden="true" /></Link>}
          <p className="basis-full text-xs text-muted-foreground">{t('sequences.selfReported')}</p>
          {progress.completed === modules.length && <ShareAchievementButton title={course.title} path={`/resources/${encodeURIComponent(course.slug)}`} lessons={modules.length} kind="community" />}
          {progress.start.isError && !hasStarted && <p role="alert" className="basis-full text-xs">{t('sequences.saveFailed')} <button type="button" className="underline" onClick={() => activeId && start(activeId)}>{t('common.retry')}</button></p>}
        </div>}
    </section>}
    {modules.length > 0 && <CourseReview key={course.id + ':' + progress.userId} modules={modules} courseSlug={course.slug} language={course.language} onFinished={progress.signedIn ? summary => reviewSave.mutate(summary) : undefined} saveStatus={reviewSave.status} onReset={reviewSave.reset} />}
    {outline.isError ? <PageState level="h2" title={t('common.error')} retry={() => void outline.refetch()} />
      : outline.isPending ? <PageState loading /> : !active ? <PageState level="h2" title={t('common.notFound')} /> : <div className="grid items-start gap-6 lg:grid-cols-[minmax(13rem,18rem)_minmax(0,1fr)] lg:gap-10">
        <aside className="hidden rounded-lg border border-input bg-card lg:block">
          <h2 className="border-b border-input px-4 py-3 font-semibold">{t('reader.contents')}</h2>
          <ol className="max-h-[70vh] overflow-auto p-2">{modules.map((m,i)=><li key={m.id}>
            <Link to={readerPath(course.slug,i+1)} aria-current={i+1===number?'step':undefined}
              className="flex min-h-11 min-w-0 items-baseline gap-3 rounded px-3 py-2 text-sm [overflow-wrap:anywhere] hover:bg-muted aria-[current=step]:bg-brand-mint aria-[current=step]:font-semibold aria-[current=step]:text-brand-ink">
              <span className="shrink-0 font-mono text-xs">{String(i+1).padStart(2,'0')}</span>{shortTitle(m.title)}{progress.byId.get(m.id)?.status === 'completed' ? <Check className="ml-auto h-4 w-4 shrink-0" aria-label={t('sequences.completed')} /> : progress.byId.has(m.id) ? <CircleDot className="ml-auto h-3.5 w-3.5 shrink-0" aria-label={t('sequences.started')} /> : null}</Link></li>)}</ol>
        </aside>
        <div className="min-w-0">
          <label className="mb-4 grid gap-2 text-sm font-semibold lg:hidden">{t('reader.contents')}
            <NativeSelect value={number} onChange={e=>navigateTo(Number(e.target.value))}>
              {modules.map((m,i)=><option value={i+1} key={m.id}>{progress.byId.get(m.id)?.status === 'completed' ? '✓ ' : progress.byId.has(m.id) ? '• ' : ''}{m.title}</option>)}
            </NativeSelect></label>
          <p className="mb-2 font-mono text-xs uppercase tracking-wide text-muted-foreground">{t('reader.position',{number,total:modules.length})}</p>
          <h2 ref={titleRef} tabIndex={-1} className="mb-4 scroll-mt-36 text-2xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-3xl md:text-4xl">{shortTitle(active.title)}</h2>
          {lessonContents.isSuccess && lesson.data?.id === active.id && <div className="mb-5"><StudyNotesAction key={active.id} scope="module" resource={{ id: active.id, slug: active.slug, title: active.title, type: 'module', href: readerPath(course.slug, number) }} /></div>}
          {lesson.isError ? <PageState level="h2" title={t('common.error')} retry={()=>void lesson.refetch()} />
            : lesson.isPending ? <PageState loading />
            : !lesson.data ? <PageState level="h2" title={t('common.notFound')} />
            : <>
              <Lesson key={lesson.data.id} detail={{ module: lesson.data, items: lessonContents.data ?? [] }} />
              {lessonContents.isError && <PageState compact level="h3" title={t('common.error')} retry={()=>void lessonContents.refetch()} />}
              {lessonContents.isPending && <PageState compact loading />}
            </>}
          {progress.signedIn && progress.isSuccess && lessonContents.isSuccess && lesson.data?.id === active.id && <div className="mt-6 flex items-center gap-3">
            <Button type="button" aria-pressed={completed} disabled={progress.toggle.isPending}
              layout="contextual" variant="outline"
              onClick={() => progress.toggle.mutate({ moduleId: active.id, completed: !completed }, { onError: () => toast.error(t('sequences.saveFailed')) })}>
              <Check size={16} aria-hidden="true" />{completed ? t('sequences.completed') : t('sequences.markComplete')}
            </Button>
          </div>}
          <nav aria-label={t('reader.contents')} className="mt-8 flex flex-wrap justify-between gap-3 border-t border-input pt-5">
            {number>1 && <Button asChild layout="contextual" variant="outline"><Link to={readerPath(course.slug,number-1)}><ArrowLeft size={16} aria-hidden="true" />{t('reader.previous')}</Link></Button>}
            {number<modules.length && <Button asChild layout="contextual" xstyle={actionStyles.pushEnd}><Link to={readerPath(course.slug,number+1)}>{t('reader.next')}<ArrowRight size={16} aria-hidden="true" /></Link></Button>}
          </nav>
        </div>
      </div>}
    {modules.length > 0 && <div className="mt-8"><StudyNotesReview kind="course" resources={modules.map((module, index) => ({ id: module.id, title: module.title, path: readerPath(course.slug, index + 1), scope: 'module' }))} /></div>}
  </article>;
}
