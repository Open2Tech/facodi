import { ArrowRight, BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { CurricularUnitLink } from './CurricularUnitLink';
import { ExploredMark } from './CourseMap';

export interface CurriculumRowCoverage {
  video_count: number;
  reading_count: number;
  playlist_count?: number;
  guide_count?: number;
}

export function CourseCurriculumRow({ courseSlug, unit, coverage, coverageReady, explored, credits, studyTarget }: {
  courseSlug: string;
  unit: { slug: string; title: string; code: string | null };
  coverage?: CurriculumRowCoverage;
  coverageReady: boolean;
  explored: boolean;
  credits?: string | null;
  studyTarget?: string | null;
}) {
  const { t } = useTranslation();
  const { state } = useLocation();
  const media = coverageReady ? coverage : undefined;
  const hasMedia = Boolean(media && (media.video_count > 0 || media.reading_count > 0
    || (media.playlist_count ?? 0) > 0 || (media.guide_count ?? 0) > 0));
  return <li className="min-w-0">
    <CurricularUnitLink courseSlug={courseSlug} unitSlug={unit.slug} state={state}
      className="group flex min-h-14 items-start justify-between gap-3 px-2 py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <span className="min-w-0 flex-1">
        <span className="break-words font-medium group-hover:underline group-hover:underline-offset-4">{unit.title}</span>
        {hasMedia && <span className="ml-2 inline-flex h-5 w-5 items-center justify-center border border-foreground bg-brand-mint align-middle text-brand-ink" title={t('course.hasResource')}>
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">{t('course.hasResource')}</span>
        </span>}
        {explored && <ExploredMark />}
        {unit.code && <span className="block font-mono text-xs text-muted-foreground">{unit.code}</span>}
        {studyTarget && <span className="mt-1 block break-words text-xs text-muted-foreground"><span className="font-medium">{t('unit.progression.studyTarget')}:</span> {studyTarget}</span>}
        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {!!media?.video_count && <span>{t('unit.videoChip', { count: media.video_count })}</span>}
          {!!media?.playlist_count && <span>{t('course.playlistChip', { count: media.playlist_count })}</span>}
          {!!media?.guide_count && <span>{t('course.guideChip', { count: media.guide_count })}</span>}
        </span>
      </span>
      <span className="max-w-[40%] shrink-0 text-right">
        {credits && <span className="block break-words font-mono text-xs tabular-nums text-muted-foreground">{credits}</span>}
        <ArrowRight className="ml-auto mt-1 h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </span>
    </CurricularUnitLink>
  </li>;
}
