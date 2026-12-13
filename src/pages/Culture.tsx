import { ArrowUpRight, Clapperboard, Film, Search } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { StaticPageSeo } from '@/components/layout/StaticPageSeo';
import { PageState } from '@/components/layout/PageState';
import { SearchInput } from '@/components/catalog/SearchInput';
import { Button } from '@/components/ui/button';
import { VideoThumbnail } from '@/components/resource/VideoCard';
import { LearningCardTitle, learningCardPrimaryLink } from '@/components/layout/LearningCard';
import { Pagination } from '@/components/course/Pagination';
import { CULTURE_THEMES, cultureCountryLabel, cultureInfo, readCultureParams, readCultureView } from '@/entities/course/culture';
import { CulturePaths } from '@/features/sequences/CulturePaths';
import { videoInfo } from '@/entities/course/video';
import { useCultureFacets, useCultureResources } from '@/features/courses/queries/useCourses';
import { cn } from '@/lib/utils';
import { plainText } from '@/shared/lib/text';

export default function Culture() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const filters = readCultureParams(params);
  const view = readCultureView(params);
  const query = useCultureResources(filters, view === 'videos');
  const facets = useCultureFacets(view === 'videos');
  const countries = [...new Set([...(facets.data?.countries ?? []), ...(filters.country ? [filters.country] : [])])];
  const collections = [...new Set([...(facets.data?.collections ?? []), ...(filters.collection ? [filters.collection] : [])])];
  const filtered = Boolean(filters.search.trim() || filters.theme || filters.country || filters.collection);
  function filter(key: 'q' | 'theme' | 'page' | 'view' | 'country' | 'collection', value: string) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== 'page') next.delete('page');
      return next;
    }, { replace: key === 'q', preventScrollReset: true });
  }
  return <div className="min-w-0 space-y-8 pb-8">
    <StaticPageSeo path="/cultura" />
    <header className="relative overflow-hidden border border-foreground border-t-4 border-t-brand-cyan bg-ink px-5 py-10 text-ink-foreground sm:p-10">
      <div aria-hidden="true" className="absolute right-0 top-0 hidden h-full w-1/4 overflow-hidden border-l border-white/15 sm:block">
        <Film className="absolute -right-10 top-4 size-48 -rotate-12 text-brand-cyan/25" />
        <div className="absolute bottom-0 h-3 w-full bg-brand-mint" />
      </div>
      <div className="relative max-w-3xl">
        <p className="mb-5 inline-flex items-center gap-2 border border-brand-cyan bg-brand-cyan px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wide text-brand-ink"><Clapperboard className="size-4" aria-hidden="true" />{t('culture.partnership')}</p>
        <h1 className="break-words text-4xl font-semibold tracking-[-0.04em] sm:text-6xl">{t('culture.title')}</h1>
        <p className="mt-5 max-w-prose text-lg leading-relaxed text-ink-foreground/90">{t('culture.description')}</p>
        <Button asChild className="mt-6 min-h-11 bg-brand-mint text-brand-ink hover:bg-brand-mint/90"><a href="https://open2.tech/tv-tube" target="_blank" rel="noopener noreferrer">{t('culture.visitTube')}<ArrowUpRight className="size-4" aria-hidden="true" /></a></Button>
      </div>
    </header>
    <nav aria-label={t('culture.paths.navigation')} className="flex flex-wrap gap-2 border-b border-input pb-4">
      <Button type="button" variant={view === 'videos' ? 'default' : 'outline'} aria-pressed={view === 'videos'} className="min-h-11" onClick={() => filter('view', '')}>{t('culture.paths.videos')}</Button>
      <Button type="button" variant={view === 'paths' ? 'default' : 'outline'} aria-pressed={view === 'paths'} className="min-h-11" onClick={() => filter('view', 'paths')}>{t('culture.paths.title')}</Button>
    </nav>
    {view === 'paths' ? <CulturePaths page={filters.page} onPage={page => filter('page', String(page))} /> : <>
    <div className="space-y-4">
      <label htmlFor="culture-search" className="block text-sm font-medium">{t('culture.search')}</label>
      <div className="relative max-w-2xl">
        <Search className="pointer-events-none absolute left-4 top-4 size-5 text-muted-foreground" aria-hidden="true" />
        <SearchInput id="culture-search" value={filters.search} onSearch={value => filter('q', value.slice(0, 120))} placeholder={t('culture.search')} variant="prominent" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="min-w-0 space-y-1 text-sm font-medium">
          <span>{t('culture.discovery.country')}</span>
          <select className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={filters.country ?? ''} onChange={event => filter('country', event.target.value)}>
            <option value="">{t('culture.discovery.allCountries')}</option>
            {countries.map(code => <option key={code} value={code}>{cultureCountryLabel(code, i18n.language)}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium">
          <span>{t('culture.discovery.collection')}</span>
          <select className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={filters.collection ?? ''} onChange={event => filter('collection', event.target.value)}>
            <option value="">{t('culture.discovery.allCollections')}</option>
            {collections.map(collection => <option key={collection} value={collection}>{collection}</option>)}
          </select>
        </label>
        {facets.isError && <p role="status" className="text-sm text-muted-foreground">{t('common.error')} <Button type="button" variant="outline" onClick={() => void facets.refetch()}>{t('culture.discovery.retry')}</Button></p>}
      </div>
      <div role="group" aria-label={t('culture.themes')} className="flex flex-wrap gap-2">
        {(['', ...CULTURE_THEMES] as const).map(theme => <Button key={theme} type="button" variant={filters.theme === theme ? 'default' : 'outline'} aria-pressed={filters.theme === theme} className="min-h-11 whitespace-normal" onClick={() => filter('theme', theme)}>{theme ? t('culture.theme.' + theme) : t('culture.all')}</Button>)}
      </div>
    </div>
    <section aria-busy={query.isPending || undefined} aria-labelledby="culture-catalog">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3 border-b border-input pb-4">
        <h2 id="culture-catalog" className="text-2xl font-semibold tracking-tight">{t('culture.library')}</h2>
        {query.data && <p role="status" className="font-mono text-sm text-muted-foreground">{t('catalog.results', { count: query.data.total })}</p>}
      </div>
      {query.isPending ? <PageState loading /> : query.error ? <PageState level="h3" title={t('common.error')} retry={() => void query.refetch()} /> :
        query.data.items.length === 0 ? <PageState level="h3" title={t(filtered ? 'culture.noMatches' : 'culture.empty')} description={t(filtered ? 'culture.noMatchesDescription' : 'culture.emptyDescription')}
          action={filtered ? <Button variant="outline" onClick={() => setParams({}, { replace: true })}>{t('culture.clear')}</Button> : undefined} /> :
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {query.data.items.map(item => {
              const info = videoInfo(item.metadata, item.source_url);
              const culture = cultureInfo(item.metadata);
              return <li key={item.id} className="group relative isolate flex min-w-0 flex-col overflow-hidden border border-input bg-card transition-colors hover:border-foreground motion-reduce:transition-none">
                <VideoThumbnail info={info} zoom sizes="(max-width: 639px) 90vw, (max-width: 1023px) 45vw, 320px" />
                <div className="flex flex-1 flex-col gap-3 p-5">
                  {culture && <span className="w-fit border border-foreground bg-brand-cyan px-2 py-1 font-mono text-xs font-semibold uppercase text-brand-ink">{t('culture.theme.' + culture.theme)}</span>}
                  <LearningCardTitle as="h3" className="text-lg"><Link to={'/resources/' + encodeURIComponent(item.slug)} state={{ catalogReturn: location.pathname + location.search }} className={learningCardPrimaryLink}>{item.title}</Link></LearningCardTitle>
                  {(culture?.director || culture?.year) && <p className="text-sm text-muted-foreground">{[culture.director, culture.year].filter(Boolean).join(' · ')}</p>}
                  {item.description && <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{plainText(item.description)}</p>}
                  <p className="mt-auto border-t border-input pt-3 text-xs text-muted-foreground">{culture?.collection || info.channel || t('culture.partnership')}</p>
                  <span aria-hidden="true" className={cn('inline-flex items-center gap-2 text-sm font-semibold text-primary')}>{t('culture.open')}<ArrowUpRight className="size-4" /></span>
                </div>
              </li>;
            })}
          </ul>}
      {query.data && <Pagination page={filters.page} total={query.data.total} onChange={page => filter('page', String(page))} />}
    </section></>}
    <aside className="border border-foreground border-l-4 border-l-brand-mint p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{t('culture.aboutTitle')}</h2>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">{t('culture.about')}</p>
      <Link to="/resources" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('nav.resources')}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
    </aside>
  </div>;
}
