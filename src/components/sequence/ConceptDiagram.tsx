import { ArrowDown, ArrowRight } from 'lucide-react';

import { parseConceptDiagram } from '@/entities/sequence/conceptDiagram';

/** A responsive relationship map rather than an inaccessible force-directed canvas. */
export function ConceptDiagram({ value }: { value: unknown }) {
  const diagram = parseConceptDiagram(value);
  if (!diagram) return null;
  return <figure className="my-6 min-w-0 border border-input bg-card p-4 sm:p-5">
    <h2 className="mb-4 text-base font-semibold break-words">{diagram.title}</h2>
    <ul className="grid gap-3 lg:grid-cols-2">
      {diagram.relations.map((relation, index) => <li key={index}
        className="grid min-w-0 items-center gap-2 border-b border-input pb-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_minmax(0,1fr)]">
        <span className="min-w-0 break-words border border-input border-l-4 border-l-primary bg-background px-3 py-2 text-center text-sm font-medium">{relation.from}</span>
        <span className="flex min-w-0 flex-col items-center gap-1 break-words text-center text-xs text-muted-foreground">
          {relation.label}
          <ArrowRight aria-hidden="true" className="hidden h-5 w-5 text-primary sm:block"/>
          <ArrowDown aria-hidden="true" className="h-5 w-5 text-primary sm:hidden"/>
        </span>
        <span className="min-w-0 break-words border border-input border-l-4 border-l-primary bg-background px-3 py-2 text-center text-sm font-medium">{relation.to}</span>
      </li>)}
    </ul>
    {diagram.caption && <figcaption className="mt-4 border-t border-input pt-3 text-sm leading-relaxed text-muted-foreground">{diagram.caption}</figcaption>}
  </figure>;
}
