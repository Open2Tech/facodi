import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STATIC_SEO_PATHS } from '../src/shared/seo/staticPages.ts';
import { isAppRoute, isPrivateRoute } from '../src/worker/routes.ts';

const read = path => readFileSync(path, 'utf8');
const robots = read('public/robots.txt');
const pageSeo = read('src/shared/seo/seo.ts');
const about = read('src/pages/About.tsx');
const community = read('src/pages/Community.tsx');
const admin = read('src/pages/EditorProjectCredits.tsx');
const creditHooks = read('src/features/project/useProjectCredits.ts');
const projectApi = read('src/entities/project/project.api.ts');

for (const route of STATIC_SEO_PATHS) {
  assert.ok(isAppRoute(route) && !isPrivateRoute(route), `Invalid static SEO route: ${route}`);
}
assert.match(robots, /Sitemap: https:\/\/facodi\.com\/sitemap\.xml/);
for (const prefix of ['/login', '/auth', '/editor', '/admin', '/profile', '/dashboard', '/suggest', '/notes', '/community/join']) {
  assert.ok(robots.includes(`Disallow: ${prefix}`), `Private route missing from robots: ${prefix}`);
}
assert.ok(pageSeo.includes("rel: 'canonical'"), 'Page SEO requires canonical URLs');
assert.ok(pageSeo.includes('application/ld+json'), 'Page SEO must include structured metadata');
assert.ok(about.includes('<StaticPageSeo path="/about" />'), 'About must install route-specific SEO');
assert.ok(community.includes('<StaticPageSeo path="/community" />'), 'Community must install route-specific SEO');
assert.ok(projectApi.includes("supabase.rpc('revoke_project_credit'")
  && creditHooks.includes('revokeProjectCredit(') && admin.includes('useRevokeProjectCredit('),
  'Editor must offer revocation workflow');

for (const lang of ['pt', 'en', 'es', 'fr']) {
  const dict = JSON.parse(read(`src/i18n/locales/${lang}.json`));
  for (const page of ['about', 'community']) {
    const meta = dict.projectSeo?.[page];
    assert.ok(meta && meta.title.length >= 20 && meta.description.length >= 75,
      `Missing translated SEO for ${lang} / ${page}`);
  }
  for (const key of ['approvedTitle','withdrawAction','withdrawConfirm',
      'withdrawReason','withdrawAcknowledge','withdrawConfirmButton','withdrawSuccess']) {
    assert.ok(dict.projectCredits?.[key]?.trim(),
      `Missing consent withdrawal copy: ${lang} / ${key}`);
  }
}

const join = read('src/pages/CommunityJoin.tsx');
const editorialCommunity = read('src/pages/EditorCommunity.tsx');
const communityApi = read('src/entities/community/community.api.ts');
const participation = read('src/features/community/useParticipation.ts');
const routes = read('src/App.tsx');
const layout = read('src/components/layout/FacodiLayout.tsx');
assert.ok(communityApi.includes("supabase.from('community_participation_requests').insert(") &&
  participation.includes('submitParticipationRequest(') && join.includes('useSubmitParticipation('),
  'Missing Supabase community intake');
assert.ok(participation.includes('consent_to_contact: true') && participation.includes('!consent'),
  'Community intake must require opt-in');
assert.ok(communityApi.includes(".delete().eq('id', id).eq('submitted_by', userId)") &&
  participation.includes('withdrawParticipationRequest(id, userId)') && join.includes('useWithdrawParticipation(user?.id)'),
  'Contributors must be able to delete only their own proposals');
assert.ok(communityApi.includes(".eq('review_status','pending')") &&
  participation.includes('listPendingParticipationRequests') && editorialCommunity.includes('usePendingParticipationRequests('),
  'Editor queue must filter to pending private proposals');
assert.ok(communityApi.includes("review_status: action") && participation.includes('reviewParticipationRequest(')
  && editorialCommunity.includes('useReviewParticipation('),
  'Editor queue needs auditable review');
assert.ok(routes.includes('path="/community/join"'), 'Missing private join route');
assert.ok(routes.includes('path="/editor/community"'), 'Missing editor review route');
assert.ok(community.includes("'/community/join'"), 'Community CTA must lead to opt-in intake');
const indexingPolicy = read('src/shared/seo/indexingPolicy.ts');
assert.ok(layout.includes("from '@/shared/seo/indexingPolicy'") &&
  layout.includes('isPrivateRoute(location.pathname)') &&
  layout.includes('content={NOINDEX}') &&
  indexingPolicy.includes("'/community/join'") &&
  indexingPolicy.includes("'noindex, nofollow, noarchive'"),
  'Private join route must not be indexed');
for (const code of [join,editorialCommunity,communityApi,participation]) {
  assert.ok(!/sendEmail|send_draft|supabase.functions.invoke\(['"]send|email_outbox/i.test(code),
    'Community interest flow must not dispatch any emails');
}
for (const lang of ['pt','en','es','fr']) {
  const dict = JSON.parse(read(`src/i18n/locales/${lang}.json`));
  for (const key of ['consent','privacy','withdraw','withdrawConfirm','withdrawConfirmButton',
    'reviewPrivacy','reviewDescription','status']) {
    assert.ok(dict.communityJoin?.[key], `Community copy missing: ${lang}/${key}`);
  }
}


const wrangler = JSON.parse(read('wrangler.jsonc'));
const workerHeaders = read('public/_headers');
const supabaseConfig = read('supabase/config.toml');
const facodiPlaylistFunction = read('supabase/functions/facodi-submit-playlist/index.ts');
assert.equal(wrangler.name, 'facodi', 'Cloudflare must deploy the FACODI Worker');
assert.equal(wrangler.assets?.directory, './dist', 'Cloudflare must serve the Vite dist assets');
assert.ok(wrangler.previews && typeof wrangler.previews === 'object',
  'Workers Builds branch previews (`wrangler preview`) require a previews block');
// The SPA fallback lives in the Worker (src/worker): app routes get the shell with 200, unknown
// paths a real 404, and "/" the home snapshot. Static files are still served without the Worker.
assert.equal(wrangler.main, 'src/worker/index.ts', 'Cloudflare must run the FACODI routing Worker');
assert.equal(wrangler.assets?.binding, 'ASSETS', 'The routing Worker reads the shell through the ASSETS binding');
assert.equal(wrangler.assets?.not_found_handling, 'none',
  'Unmatched paths must reach the Worker, which serves the SPA shell (200) or a real 404');
assert.deepEqual(wrangler.assets?.run_worker_first, ['/'],
  'Only "/" runs the Worker first (home snapshot); every other static file is served directly');
assert.ok(workerHeaders.includes('https://:version.:subdomain.workers.dev/*') &&
  workerHeaders.includes('X-Robots-Tag: noindex, nofollow, noarchive'),
  'All Cloudflare Workers branch preview hosts must be noindexed');
for (const rule of ['X-Content-Type-Options: nosniff','X-Frame-Options: DENY',
  'Referrer-Policy: strict-origin-when-cross-origin']) {
  assert.ok(workerHeaders.includes(rule), `Missing Cloudflare security header: ${rule}`);
}
assert.ok(workerHeaders.includes('/assets/*') &&
  workerHeaders.includes('max-age=31536000, immutable'),
  'Hashed Vite assets must have durable cache behavior');
assert.ok(supabaseConfig.includes('site_url = "https://facodi.com"'),
  'Shared Auth Site URL must mirror the hosted FACODI origin');
for (const route of ['/auth/callback**','/auth/reset-password**']) {
  assert.ok(supabaseConfig.includes(`https://facodi.marcelo-0d6.workers.dev${route}`),
    `Workers preview missing versioned Auth redirect: ${route}`);
}
assert.ok(facodiPlaylistFunction.includes('"facodi.marcelo-0d6.workers.dev"') &&
  !facodiPlaylistFunction.includes('".marcelo-0d6.workers.dev"'),
  'FACODI playlist API must permit only the exact Workers preview origin');
assert.ok(!JSON.stringify(wrangler).match(/service.role|secret|SUPABASE_SERVICE/i),
  'Cloudflare configuration must not expose server secrets');


// Learning organization: public-first, accessible, localized and not misleading.
const moduleApi = read('src/entities/module/module.api.ts');
const moduleCatalog = read('src/pages/Resources.tsx');
const moduleDetails = read('src/pages/ModuleDetails.tsx');
const publication = read('src/entities/facodi/publication.ts');
const learningGuide = read('src/components/learning/LearningPathGuide.tsx');
const unitDetails = read('src/pages/UnitDetails.tsx');
const home = read('src/pages/Home.tsx');
const publicSequences = read('src/pages/Sequences.tsx');
const linkedAssets = read('src/features/courses/queries/useLinkedCatalogAssets.ts');
for (const path of ['/modules','/modules/:slug','/how-it-works']) {
  assert.ok(routes.includes(`path="${path}"`), `Missing public learning route ${path}`);
}
assert.ok(read('src/entities/library/library.api.ts').includes("rpc('search_public_resources_v4'") &&
  /published\s+and\s+lo\.status\s+in\s+\('active',\s*'published'\)/i.test(read('supabase/migrations/20261115212207_facodi_search_resources_area_facets_v4.sql')),
  'Resource catalog (including modules) must use the published-only v4 area search RPC');
assert.ok(moduleApi.includes(".eq('object_type', 'module').eq('slug', slug)"),
  'Module details must query module objects only');
const moduleVisibility = ".eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES)";
const moduleChildVisibility = ".eq('child.published', true).in('child.status', PUBLIC_LEARNING_OBJECT_STATUSES)";
assert.ok(publication.includes("export const PUBLIC_LEARNING_OBJECT_STATUSES = ['active', 'published'] as const") &&
  moduleApi.includes("import { PUBLIC_LEARNING_OBJECT_STATUSES } from '@/entities/facodi/publication'") &&
  moduleApi.includes(moduleVisibility) &&
  moduleApi.includes(moduleChildVisibility),
  'Module details and children must follow published active/published catalog visibility under RLS');
assert.ok(moduleCatalog.includes('moduleOnly') && moduleCatalog.includes('moduleResourcePath(') &&
  moduleCatalog.includes('<ResourceDiscovery') &&
  read('src/components/catalog/ResourceDiscovery.tsx').includes("t('resourceExplorer.guidedDescription')"),
  'Unified resource catalog must filter modules and route to module details');
assert.ok(routes.includes('LegacyModulesRedirect') && learningGuide.includes('/resources?type=module'),
  'Legacy module listing must redirect while learning guidance points to the unified catalog');
assert.ok(!layout.includes("to: '/modules'"), 'Primary navigation must not link to the retired listing');
assert.ok(moduleDetails.includes('moduleResourcePath(') &&
  moduleDetails.includes('linkedUnits') &&
  moduleDetails.includes('activity_prompt'),
  'Module details need verified links, curricular context and optional self-study exercises');
assert.ok(linkedAssets.includes("'module'"), 'UC-linked assets must support module objects');
assert.ok(unitDetails.includes('modulesQuery') && unitDetails.includes('/modules/'),
  'Curricular units must display real related study modules');
assert.ok(home.includes('<LearningPathGuide compact'), 'Homepage must include a concise study map');
assert.ok(publicSequences.includes('<LearningContext focus="sequence"'),
  'Editorial sequences must be explained as a distinct feature');
for (const lang of ['pt','en','es','fr']) {
  const copy = JSON.parse(read(`src/i18n/locales/${lang}.json`));
  for (const part of ['course','unit','module','sequence']) {
    assert.ok(copy.learningGuide?.parts?.[part]?.short &&
      copy.learningGuide?.context?.[part],
      `Missing learning hierarchy explanation: ${lang}/${part}`);
  }
  for (const key of ['disclaimer','practiceNotice','forUnit','forUnitText',
      'materialsDescription']) {
    assert.ok(copy.studyModules?.[key], `Missing module learning disclosure: ${lang}/${key}`);
  }
  assert.ok(copy.nav?.modules, `Missing module navigation label in ${lang}`);
}
assert.ok(learningGuide.includes('aria-labelledby="learning-path-guide"') &&
  learningGuide.includes('t(\'learningGuide.reuseNote\')'),
  'Learning guide needs semantic section heading and reusable-content explanation');

console.log('FACODI project, community, SEO and consent checks passed across four locales.');
