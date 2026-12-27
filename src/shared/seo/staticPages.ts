import { LEGAL_DOCUMENTS, legalPath, type LegalDocumentId } from '../../components/legal/legalDocuments';
import { ABOUT_FAQ, SITE_NAME, aboutMeta, homeMeta, staticPageMeta, type PageMeta } from './seo';

const STATIC_COPY = {
  '/': ['brand.tagline', 'brand.description'],
  '/courses': ['nav.courses', 'catalog.description'],
  '/units': ['units.title', 'units.description'],
  '/how-it-works': ['learningGuide.pageTitle', 'learningGuide.pageDescription'],
  '/labs': ['labs.title', 'labs.description'],
  '/labs/formulas': ['labs.formulas.title', 'labs.formulas.description'],
  '/resources': ['resources.title', 'resources.description'],
  '/cultura': ['culture.title', 'culture.description'],
  '/prepara': ['prepara.title', 'prepara.description'],
  '/sequences': ['sequences.title', 'sequences.description'],
  '/about': ['projectSeo.about.title', 'projectSeo.about.description'],
  '/community': ['projectSeo.community.title', 'projectSeo.community.description'],
  '/news': ['news.title', 'news.description'],
} as const;

export type StaticSeoPath = keyof typeof STATIC_COPY | `/${LegalDocumentId}`;
type Translate = (key: string) => string;

export const STATIC_SEO_PATHS: readonly StaticSeoPath[] = [
  ...Object.keys(STATIC_COPY) as (keyof typeof STATIC_COPY)[],
  ...LEGAL_DOCUMENTS.map(legalPath),
];

export function aboutFaqCopy(translate: Translate) {
  return ABOUT_FAQ.map(({ question, answer }) => ({ question: translate(question), answer: translate(answer) }));
}

export function staticRouteMeta(path: StaticSeoPath, translate: Translate, language = 'pt'): PageMeta {
  const keys = STATIC_COPY[path as keyof typeof STATIC_COPY];
  const legalKey = `legal.${path.slice(1)}`;
  const title = translate(keys?.[0] ?? `${legalKey}.title`);
  const description = translate(keys?.[1] ?? `${legalKey}.description`);
  const labels = { title, description };
  if (path === '/') return homeMeta({ title: `${SITE_NAME} — ${title}`, description }, language);
  if (path === '/about') return { ...aboutMeta(labels, aboutFaqCopy(translate)), language };
  return { ...staticPageMeta(path, labels), language };
}
