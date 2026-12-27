import type { Json } from '@/integrations/supabase/types';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cultureCountryLabel, cultureWorkFacts } from '@/entities/culture/culture';
import { formatDuration } from '@/entities/course/video';

export function CultureWorkFacts({ metadata }: { metadata: Json | null }) {
  const { t, i18n } = useTranslation();
  const facts = cultureWorkFacts(metadata);
  if (!facts) return null;
  const facetLink = (key: 'country' | 'collection', value: string) => '/cultura?' + new URLSearchParams({ [key]: value }).toString();
  const linkClass = 'underline underline-offset-4 break-words';
  return <section aria-label={t('culture.workFacts.title')} className="w-full space-y-3 border-t border-input pt-3 text-sm">
    <h2 className="font-semibold">{t('culture.workFacts.title')}</h2>
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {facts.director && <div><dt className="text-muted-foreground">{t('culture.workFacts.director')}</dt><dd className="break-words">{facts.director}</dd></div>}
      {facts.year && <div><dt className="text-muted-foreground">{t('culture.workFacts.productionYear')}</dt><dd>{facts.year}</dd></div>}
      {facts.workYear && facts.workYear !== facts.year && <div><dt className="text-muted-foreground">{t('culture.workFacts.workYear')}</dt><dd>{facts.workYear}</dd></div>}
      {facts.publicationYear && <div><dt className="text-muted-foreground">{t('culture.workFacts.publicationYear')}</dt><dd>{facts.publicationYear}</dd></div>}
      {facts.company && <div><dt className="text-muted-foreground">{t('culture.workFacts.company')}</dt><dd className="break-words">{facts.company}</dd></div>}
      {facts.institution && <div><dt className="text-muted-foreground">{t('culture.workFacts.institution')}</dt><dd className="break-words">{facts.institution}</dd></div>}
      {facts.exhibition && <div><dt className="text-muted-foreground">{t('culture.workFacts.exhibition')}</dt><dd className="break-words">{facts.exhibition}</dd></div>}
      {facts.countries.length > 0 && <div><dt className="text-muted-foreground">{t('culture.discovery.country')}</dt><dd className="flex flex-wrap gap-x-3 gap-y-1">
        {facts.countries.map(code => <Link className={linkClass} key={code} to={facetLink('country', code)}>{cultureCountryLabel(code, i18n.language)}</Link>)}
      </dd></div>}
      {facts.studio && <div><dt className="text-muted-foreground">{t('culture.workFacts.studio')}</dt><dd>{cultureCountryLabel(facts.studio, i18n.language)}</dd></div>}
      {facts.collection && <div><dt className="text-muted-foreground">{t('culture.discovery.collection')}</dt><dd><Link className={linkClass} to={facetLink('collection', facts.collection)}>{facts.collection}</Link></dd></div>}
      {facts.runtime && <div><dt className="text-muted-foreground">{t('culture.workFacts.runtime')}</dt><dd>
        {formatDuration(facts.runtime.seconds)} · <a className={linkClass} href={facts.runtime.source} target="_blank" rel="noopener noreferrer">{t('catalog.source')}</a>
        <p className="text-xs text-muted-foreground">{t('culture.workFacts.runtimeScope')}</p>
      </dd></div>}
    </dl>
  </section>;
}
