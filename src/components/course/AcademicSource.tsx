import { BookOpenCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { readAcademicSource } from '@/entities/course/academicSource';

export function AcademicSource({ metadata, compact = false, language }: { metadata: unknown; compact?: boolean; language?: string }) {
  const { t } = useTranslation(undefined, { lng: language });
  const source = readAcademicSource(metadata);
  if (!source) return null;
  const attribution = [source.author, source.publisher, source.year].filter(Boolean).join(' · ');
  return <div className={compact ? 'space-y-1' : 'mt-4 border-l-2 border-primary pl-3'}>
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
      <BookOpenCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
      {t(`academicSource.kinds.${source.kind}`)}
    </span>
    {attribution && <p className="break-words text-xs leading-relaxed text-muted-foreground">{attribution}</p>}
    {!compact && source.originalLinkOnly && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t('academicSource.originalLinkNotice')}</p>}
  </div>;
}
