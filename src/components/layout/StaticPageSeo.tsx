import { useTranslation } from 'react-i18next';
import { PageSeo } from '@/components/layout/PageSeo';
import { staticRouteMeta, type StaticSeoPath } from '@/shared/seo/staticPages';

export function StaticPageSeo({ path }: { path: StaticSeoPath }) {
  const { t, i18n } = useTranslation();
  return <PageSeo {...staticRouteMeta(path, t, i18n.resolvedLanguage)} />;
}
