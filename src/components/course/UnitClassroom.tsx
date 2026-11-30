import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

export function UnitClassroom({ title, eyebrow, description, children, busy = false }: {
  title: string; eyebrow?: string; description?: string; children: ReactNode; busy?: boolean;
}) {
  return <section id="unit-study-path" tabIndex={-1} aria-labelledby="unit-classroom-title"
    aria-busy={busy || undefined} className="scroll-mt-28 border-t border-foreground pt-9">
    {eyebrow && <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{eyebrow}</p>}
    <h2 id="unit-classroom-title" className="mt-2 text-2xl font-semibold tracking-tight">{title}</h2>
    {description && <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">{description}</p>}
    {children}
  </section>;
}

export const classroomChapterClass = 'min-w-0 border border-input border-l-4 border-l-brand-cyan bg-card';

export function UnitClassroomChapter({ number, title, detail, children, initiallyOpen = true }: {
  number: number; title: string; detail: string; children: ReactNode; initiallyOpen?: boolean;
}) {
  return <li className={classroomChapterClass}>
    <details open={initiallyOpen} className="group/chapter">
      <summary className="flex min-h-16 cursor-pointer list-none items-start gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center border border-foreground font-mono text-sm tabular-nums">{number}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold leading-snug">{title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <ArrowRight className="mt-2 h-4 w-4 shrink-0 transition-transform group-open/chapter:rotate-90" aria-hidden="true" />
      </summary>
      <div className="border-t border-input px-4 sm:px-5">{children}</div>
    </details>
  </li>;
}
