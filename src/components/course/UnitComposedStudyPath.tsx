import { useMySequences } from '@/features/sequences/useSequences';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import { confirmedUnitProgress } from '@/entities/course/unitSequenceProgress';
import { UnitResumeLearning } from './UnitResumeLearning';
import { classroomChapterClass, UnitClassroom, UnitClassroomChapter } from './UnitClassroom';
import { SequenceLink } from '@/components/sequence/SequenceLink';
import { ArrowRight, BookOpenCheck, ListVideo, PlayCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { SequenceSummary } from '@/entities/sequence/sequence';
import type { ComposedStudyPath } from '@/entities/course/composedStudyPath';
import { moduleInUnitPath, sequenceInUnitPath } from '@/entities/course/course.paths';
import type { LinkedCatalogAsset } from '@/features/courses/queries/useLinkedCatalogAssets';

/** Curriculum -> thematic sections -> existing editorial playlists.
 * Each playlist retains its own course-independent media, progress and public URL.
 */
export function UnitComposedStudyPath({
  config, sequences, modules, courseSlug, unitSlug, authored = true,
}: {
  config: ComposedStudyPath;
  courseSlug?: string;
  unitSlug?: string;
  authored?: boolean;
  sequences: SequenceSummary[];
  modules: LinkedCatalogAsset[];
}) {
  const { t, i18n } = useTranslation();
  const locale = (['pt', 'en', 'es', 'fr'] as const)
    .find(candidate => i18n.language.toLowerCase().startsWith(candidate)) ?? 'pt';
  const bySlug = new Map(sequences.map(item => [item.slug, item]));
  const first = config.sections[0]?.sequenceSlugs[0];
  const overview = useMySequences(100);
  const items = overview.isSuccess ? overview.data?.items ?? [] : [];
  const confirmed = confirmedUnitProgress(sequences, items);
  const progressFor = (slug: string) => {
    const row = confirmed.get(slug);
    return row && <SequenceProgress className="mt-2" completed={row.completed} total={row.total}
      label={t('sequences.progressLabel', { title: bySlug.get(slug)?.title ?? row.title })} />;
  };
  const href = (slug: string) => courseSlug && unitSlug ? sequenceInUnitPath(slug, courseSlug, unitSlug) : '/sequences/' + encodeURIComponent(slug);
  return <UnitClassroom eyebrow={authored ? t('composedPath.eyebrow') : undefined}
    title={t(authored ? 'composedPath.title' : 'sequences.forUnit')}
    description={t(authored ? 'composedPath.description' : 'composedPath.progressNotice')}>
    {authored && first && <SequenceLink sequenceSlug={first} to={href(first)}
      className="mt-6 inline-flex items-center gap-2 border border-foreground bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90">
      <PlayCircle className="h-4 w-4" aria-hidden="true" />{t('composedPath.start')}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </SequenceLink>}
    <UnitResumeLearning items={[...confirmed.values()]} slugs={[...config.sections.flatMap(section => section.sequenceSlugs), ...config.supplementarySequenceSlugs]}
      courseSlug={courseSlug} unitSlug={unitSlug} />
    <ol className="mt-7 space-y-5">
      {config.sections.map((section, index) => !authored && section.sequenceSlugs.length === 1 ? <li key={section.id} className={classroomChapterClass}>
        <SequenceLink sequenceSlug={section.sequenceSlugs[0]} to={href(section.sequenceSlugs[0])} className="group flex min-h-16 items-center gap-4 p-4 sm:p-5 hover:bg-brand-cyan/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ListVideo className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1"><span className="block font-semibold group-hover:underline group-hover:underline-offset-4">{section.labels[locale]}</span><span className="mt-1 block text-xs text-muted-foreground">{t('composedPath.lessonCount', { count: bySlug.get(section.sequenceSlugs[0])?.itemCount ?? 0 })}</span></span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </SequenceLink>
        {confirmed.has(section.sequenceSlugs[0]) && <div className="px-4 pb-4 sm:px-5">{progressFor(section.sequenceSlugs[0])}</div>}
      </li> : <UnitClassroomChapter key={section.id} number={index + 1} initiallyOpen={index === 0}
        title={section.labels[locale]} detail={t('composedPath.sequenceCount', { count: section.sequenceSlugs.length })}>
        <ul className="divide-y divide-input">
          {section.sequenceSlugs.map(slug => {
            const sequence = bySlug.get(slug);
            if (!sequence) return null;
            return <li key={slug}>
              <SequenceLink sequenceSlug={slug} to={href(slug)} className="group flex items-center justify-between gap-4 py-3 text-sm hover:bg-muted/40">
                <span className="min-w-0">
                  <span className="block font-semibold group-hover:underline group-hover:underline-offset-4">{sequence.title}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{t('composedPath.lessonCount', { count: sequence.itemCount })}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </SequenceLink>
              {confirmed.has(slug) && <div className="pb-3">{progressFor(slug)}</div>}
            </li>;
          })}
        </ul>
      </UnitClassroomChapter>)}
    </ol>
    {authored && <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{t('composedPath.progressNotice')}</p>}

    {!!config.guideModuleSlugs.length && <div className="mt-8 border-t border-input pt-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold"><BookOpenCheck className="h-5 w-5" aria-hidden="true" />{t('composedPath.guides')}</h3>
      <ul className="mt-4 space-y-3">
        {config.guideModuleSlugs.map(slug => {
          const module = modules.find(module => module.slug === slug);
          return module && <li key={slug}>
            <Link to={moduleInUnitPath(slug, courseSlug, unitSlug)}
              className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4">
              {module.title}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </li>;
        })}
      </ul>
    </div>}

    {!!config.supplementarySequenceSlugs.length && <div className="mt-8 border-t border-input pt-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold"><ListVideo className="h-5 w-5" aria-hidden="true" />{t('composedPath.extra')}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{t('composedPath.extraDescription')}</p>
      <ul className="mt-4 space-y-3">
        {config.supplementarySequenceSlugs.map(slug => {
          const sequence = bySlug.get(slug);
          return sequence && <li key={slug}>
            <SequenceLink sequenceSlug={slug} to={href(slug)}
              className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4">
              {sequence.title}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </SequenceLink>
            {confirmed.has(slug) && <div className="max-w-md pb-2">{progressFor(slug)}</div>}
          </li>;
        })}
      </ul>
    </div>}
  </UnitClassroom>;
}
