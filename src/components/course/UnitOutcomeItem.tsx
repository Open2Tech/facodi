import { OutcomeFormativeReview } from '@/components/course/OutcomeFormativeReview';
import { readOutcomeFormativeReview } from '@/entities/course/outcomeFormativeReview';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { UnitOutcome } from '@/entities/course/course.types';
import { readOutcomePractice, readOutcomeVideo } from '@/entities/course/outcomePractice';

export function UnitOutcomeItem({ outcome, index, context, school = false }: { outcome: UnitOutcome; index: number; school?: boolean; context?: { courseSlug: string; unitSlug: string; knownSequences: ReadonlySet<string> } }) {
  const { t } = useTranslation();
  const practice = readOutcomePractice(outcome.metadata);
  const review = readOutcomeFormativeReview(outcome.metadata);
  const guidance = review?.guidance ?? practice?.guidance;
  const video = context ? readOutcomeVideo(outcome.metadata, context.courseSlug, context.unitSlug, context.knownSequences) : null;
  return (
    <li className="flex items-start gap-4 border-b border-input pb-3 text-sm leading-relaxed">
      <span className="shrink-0 font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
      <div className="min-w-0 flex-1">
        <p>{outcome.statement}</p>
        {practice && <div className="mt-2 border-l border-input pl-3">
          <a href={practice.href} target="_blank" rel="noopener noreferrer"
            className="inline-flex max-w-full items-start gap-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:underline">
            <span className="break-words">{practice.title}</span>
            <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
          {video && <div className="mt-2">
            <p className="text-xs font-medium text-muted-foreground">{t('studyModules.assessmentVideo')}</p>
            <Link to={video.href} className="inline-flex max-w-full items-start gap-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:underline">
              <span className="break-words">{video.title}</span>
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>}
          {guidance && <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted-foreground">{guidance}</p>}
          {review && <OutcomeFormativeReview key={JSON.stringify([outcome.id, review])} review={review} outcomeId={outcome.id} school={school} />}
        </div>}
      </div>
    </li>
  );
}
