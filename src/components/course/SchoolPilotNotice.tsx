import { useTranslation } from 'react-i18next';

type SchoolPilotCourse = { school: string | null; slug: string; metadata: unknown };

export function isSchoolMathPilot(course: SchoolPilotCourse) {
  const metadata = course.metadata;
  return course.school === 'FACODI Escola'
    && ['ensino-secundario-portugal','ensino-medio-brasil'].includes(course.slug)
    && metadata != null && typeof metadata === 'object' && !Array.isArray(metadata)
    && 'school_release_scope' in metadata
    && metadata.school_release_scope === 'original_school_math_pilot';
}

export function SchoolPilotNotice({ course, compact = false }: { course: SchoolPilotCourse; compact?: boolean }) {
  const { t } = useTranslation();
  if (!isSchoolMathPilot(course)) return null;
  return compact
    ? <p className="mt-2 text-sm text-muted-foreground">{t('schoolPathways.pilotLabel')}</p>
    : <aside aria-label={t('schoolPathways.pilotLabel')} className="mt-5 border-l-2 border-input bg-card p-4">
        <p className="font-semibold">{t('schoolPathways.pilotLabel')}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t('schoolPathways.pilotNotice')}</p>
      </aside>;
}
