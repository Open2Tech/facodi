import { BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Optional short explanation for any published study module. */
export function ModuleConceptNote({ note }: { note?: string | null }) {
  const { t } = useTranslation();
  if (!note?.trim()) return null;
  return <section aria-labelledby="module-concept" className="mt-10 border border-input border-t-4 border-t-brand-mint bg-card p-6 sm:p-8">
    <h2 id="module-concept" tabIndex={-1} className="flex items-center gap-3 scroll-mt-28 text-xl font-semibold">
      <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
      {t('studyModules.conceptNote')}
    </h2>
    <p className="mt-4 whitespace-pre-wrap leading-relaxed">{note}</p>
  </section>;
}
