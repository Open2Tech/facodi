import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type LearningActionKind = 'primary' | 'secondary' | 'link';

/** Contextual study actions use the existing Button system with readable,
 * wrapping labels and a consistent touch target, including native links.
 */
export function learningActionClass(kind: LearningActionKind = 'primary', className?: string) {
  const variant = kind === 'primary' ? 'default' : kind === 'secondary' ? 'outline' : 'link';
  return cn(
    buttonVariants({ variant }),
    'h-auto min-h-11 max-w-full whitespace-normal px-4 py-2 text-left text-sm font-semibold normal-case tracking-normal [overflow-wrap:anywhere]',
    kind === 'link' && 'justify-start border-0 px-0 text-foreground underline outline-none shadow-none hover:text-foreground',
    className
  );
}
