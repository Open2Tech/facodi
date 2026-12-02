import { ArrowUpRight } from 'lucide-react';
import type { UnitOutcome } from '@/entities/course/course.types';
import { readOutcomePractice } from '@/entities/course/outcomePractice';

export function UnitOutcomeItem({ outcome, index }: { outcome: UnitOutcome; index: number }) {
  const practice = readOutcomePractice(outcome.metadata);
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
          {practice.guidance && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{practice.guidance}</p>}
        </div>}
      </div>
    </li>
  );
}
