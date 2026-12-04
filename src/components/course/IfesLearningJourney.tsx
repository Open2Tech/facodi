import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageState } from '@/components/layout/PageState';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { ArrowRight, ListVideo } from 'lucide-react';
import { IfesStudyProgressPanel } from '@/components/course/IfesStudyProgressPanel';
import { publicLearningRows } from '@/entities/course/publicLearning.api';
import { unitPath } from '@/entities/course/course.paths';


const unitSchema = z.object({
  unit_code: z.string().nullable().optional(),
  unit_title: z.string(),
  unit_slug: z.string(),
  study_module_slug: z.string().nullable().optional(),
  study_topic_count: z.number(),
  reading_count: z.number(),
  video_count: z.number(),
  playlist_count: z.number(),
});
const yearSchema = z.object({
  school_year: z.number(),
  year_title: z.string(),
  year_description: z.string().nullable().optional(),
  unit_count: z.number(),
  units: z.array(unitSchema),
  interdisciplinary_projects: z.array(z.object({
    title: z.string(),
    slug: z.string(),
    challenge: z.string().nullable().optional(),
  })),
});
const playlistSchema = z.object({
  playlist_slug: z.string(),
  playlist_title: z.string(),
  item_count: z.number(),
  guide_slug: z.string().nullable().optional(),
  connected_curricular_units: z.array(z.object({ year: z.number() })),
});

export function IfesLearningJourney({ courseSlug, courseCode }: { courseSlug: string; courseCode: string }) {
  const { t } = useTranslation();
  const [preferredYear, setPreferredYear] = useState<number | null>(null);
  const years = useQuery({
    queryKey: ['facodi', courseCode, 'study-years'],
    queryFn: ({ signal }) => publicLearningRows('get_public_course_year_journey_v1', {
      p_course_code: courseCode, p_school_year: null,
    }, yearSchema, signal),
    staleTime: 5 * 60_000,
  });
  const playlists = useQuery({
    queryKey: ['facodi', courseCode, 'creator-playlists'],
    queryFn: ({ signal }) => publicLearningRows('list_public_course_creator_playlists_v1', {
      p_course_code: courseCode, p_year: null, p_creator_handle: null,
    }, playlistSchema, signal),
    staleTime: 5 * 60_000,
  });

  const availableYears = [...new Set((years.data ?? []).map(year => year.school_year)
    .filter(year => Number.isInteger(year) && year > 0))].sort((a, b) => a - b);
  const selectedYear = preferredYear !== null && availableYears.includes(preferredYear) ? preferredYear : availableYears[0];
  const current = years.data?.find(year => year.school_year === selectedYear);
  const yearPlaylists = playlists.data?.filter(playlist =>
    playlist.connected_curricular_units.some(unit => unit.year === selectedYear)) ?? [];

  return <section aria-labelledby="ifes-learning-heading" className="mb-12 border-t border-foreground pt-10">
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div className="max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{t('yearJourney.eyebrow')}</p>
        <h2 id="ifes-learning-heading" className="mt-2 text-3xl font-semibold tracking-[-0.02em]">{t('yearJourney.title')}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {t(courseCode === 'IFES-CAR-ADM-INT-2026' ? 'yearJourney.ifesDescription' : 'yearJourney.description')}
        </p>
      </div>
      <Link to="/sequences" className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4">
        {t('yearJourney.allSequences')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>

    {availableYears.length > 0 && <div role="group" aria-label={t('yearJourney.yearLabel')} className="mt-7 flex flex-wrap gap-2">
      {availableYears.map(year => <button type="button" key={year}
        aria-pressed={selectedYear === year}
        onClick={() => setPreferredYear(year)}
        className={selectedYear === year
          ? 'border border-foreground bg-foreground px-5 py-2 text-sm font-semibold text-background'
          : 'border border-input px-5 py-2 text-sm font-semibold transition-colors hover:border-foreground'}>
        {t('yearJourney.year', { year })}
      </button>)}
    </div>}

    {years.isPending && <PageState compact loading />}
    {years.isError && <PageState compact description={t('yearJourney.loadError')} retry={() => void years.refetch()} />}
    {years.isSuccess && !availableYears.length && <PageState compact description={t('yearJourney.empty')} />}
    {current && <div className="mt-7">
      <h3 className="text-xl font-semibold">{current.year_title}</h3>
      {current.year_description && <p className="mt-2 max-w-prose text-sm text-muted-foreground">{current.year_description}</p>}
      <p className="mt-2 font-mono text-xs text-muted-foreground">{t('yearJourney.unitCount', { count: current.unit_count })}</p>
      <IfesStudyProgressPanel courseSlug={courseSlug} courseCode={courseCode} units={current.units} />
      {!!current.interdisciplinary_projects.length && <div className="mt-8 border border-foreground bg-muted/30 p-5">
        <h4 className="font-semibold">{t('yearJourney.projects')}</h4>
        <ul className="mt-3 space-y-3">
          {current.interdisciplinary_projects.map(project => <li key={project.slug}>
            <Link className="inline-flex items-center gap-2 font-semibold underline underline-offset-4" to={`/resources/${encodeURIComponent(project.slug)}`}>
              {project.title} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {project.challenge && <p className="mt-1 text-sm text-muted-foreground">{project.challenge}</p>}
          </li>)}
        </ul>
      </div>}
      <div className="mt-9">
        <h4 className="inline-flex items-center gap-2 text-lg font-semibold">
          <ListVideo className="h-5 w-5" aria-hidden="true" /> {t('yearJourney.playlists')}
        </h4>
        {playlists.isPending && <PageState compact loading />}
        {playlists.isError && <PageState compact description={t('yearJourney.playlistError')} retry={() => void playlists.refetch()} />}
        {playlists.isSuccess && !yearPlaylists.length && <PageState compact description={t('yearJourney.playlistEmpty')} />}
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {yearPlaylists.map(playlist => <li key={playlist.playlist_slug}>
            <Link to={`/sequences/${encodeURIComponent(playlist.playlist_slug)}`}
              className="group flex h-full flex-col border border-input p-4 transition-colors hover:border-foreground">
              <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{playlist.playlist_title}</span>
              <span className="mt-2 font-mono text-xs text-muted-foreground">
                {t('yearJourney.videoCount', { count: playlist.item_count })}{playlist.guide_slug ? ' · ' + t('yearJourney.guide') : ''}
              </span>
              <span className="mt-auto inline-flex items-center gap-2 pt-4 text-sm font-semibold">{t('yearJourney.openSequence')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
            </Link>
          </li>)}
        </ul>
      </div>
    </div>}
  </section>;
}
