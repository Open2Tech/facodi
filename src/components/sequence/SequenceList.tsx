import { ArrowRight } from 'lucide-react';
import { LearningCardTitle, learningRowFocus } from '@/components/layout/LearningCard';
import { cn } from '@/lib/utils';
import { VideoThumbnail } from '@/components/resource/VideoCard';
import { SequenceLink } from './SequenceLink';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { SequenceDirectoryEntry } from '@/entities/sequence/sequence';
import { plainText } from '@/shared/lib/text';

/** Ruled list of editorial sequences; the lesson count and linked unit codes are the scanning cues. */
/** `showUnits` is off inside a unit page, where the list is already filtered to that unit. */
export function SequenceList({ sequences, headingLevel = 2, showUnits = true }: { sequences: SequenceDirectoryEntry[]; headingLevel?: 2 | 3 | 4; showUnits?: boolean }) {
  const { t } = useTranslation();
  const location = useLocation();
  const state = location.pathname === '/sequences' ? { catalogReturn: location.pathname + location.search + location.hash } : undefined;
  const Heading = headingLevel === 2 ? 'h2' : headingLevel === 3 ? 'h3' : 'h4';
  return <ul className="divide-y divide-input border-y border-input">
    {sequences.map(sequence => <li key={sequence.id}>
      <SequenceLink sequenceSlug={sequence.slug} to={`/sequences/${encodeURIComponent(sequence.slug)}`} state={state}
        className={cn('group grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-2 py-5 hover:bg-brand-pink/15 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,auto)] sm:gap-x-6 sm:px-3', learningRowFocus)}>
        <span className="self-start border border-input"><VideoThumbnail info={{ youtubeId: null, thumbnail: 'cover' in sequence && typeof sequence.cover === 'string' ? sequence.cover : null, durationSeconds: null, uploadDate: null, channel: null, reviewScope: null, fullReviewed: false, licenseVerified: false }} /></span>
        <span className="min-w-0">
          <LearningCardTitle as={Heading} className="text-lg">{sequence.title}</LearningCardTitle>
          {sequence.description && <span className="mt-1 line-clamp-2 max-w-prose text-sm text-muted-foreground">{plainText(sequence.description)}</span>}
        </span>
        <span className="col-start-2 flex min-w-0 flex-wrap items-center gap-4 text-sm sm:col-start-auto sm:flex-col sm:items-end sm:justify-center sm:gap-1.5">
          {'itemCount' in sequence && typeof sequence.itemCount === 'number' && <span className="max-w-full break-words border border-foreground/30 bg-brand-pink px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-brand-ink">{t('sequences.lessons', { count: sequence.itemCount })}</span>}
          {showUnits && !!sequence.unitCodes.length && <span className="font-mono text-xs text-muted-foreground">{t('sequences.unitCount', { count: sequence.unitCodes.length })}</span>}
          <ArrowRight className="hidden h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none sm:block" aria-hidden="true" />
        </span>
      </SequenceLink>
    </li>)}
  </ul>;
}
