import { ArrowRight, ArrowUpRight, Compass, Globe2, HeartHandshake, Linkedin, Sparkles, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useProjectDirectory, projectText, type ProjectProfilePublic } from '@/entities/project/project.api';
import { parseProfileLinks } from '@/entities/publication/publication.api';
import { projectSourceUrl, safeExternalUrl } from '@/shared/lib/navigation';
import { personPath } from '@/shared/seo/seo';
import { ProjectChronology } from './ProjectChronology';

const relationship: Record<string, { icon: LucideIcon; tone: string }> = {
  academic_reference: { icon: Compass, tone: 'bg-brand-cyan' },
  student_led_program: { icon: Globe2, tone: 'bg-brand-mint' },
  technology_collaboration: { icon: HeartHandshake, tone: 'bg-brand-orange' },
  code_repository: { icon: Compass, tone: 'bg-brand-pink' },
  creative_influence: { icon: Sparkles, tone: 'bg-primary' },
  candidate_contributor: { icon: HeartHandshake, tone: 'bg-brand-mint' },
};
const groups = [
  { id: 'context', kinds: ['academic_reference', 'student_led_program'] },
  { id: 'collaboration', kinds: ['technology_collaboration', 'code_repository'] },
  { id: 'inspiration', kinds: ['creative_influence'] },
  { id: 'contributors', kinds: ['candidate_contributor'] },
] as const;

function ExternalSource({ url, label }: { url: string | null; label: string }) {
  const { i18n } = useTranslation();
  const href = projectSourceUrl(url, i18n.language);
  if (!href) return null;
  return <a href={href} target="_blank" rel="noopener noreferrer"
    className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4 transition-colors hover:text-foreground">
    {label}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
  </a>;
}
function IdentityCard({ profile, language }: { profile: ProjectProfilePublic; language: string }) {
  const { t } = useTranslation();
  const config = relationship[profile.relationship_kind] ?? { icon: Compass, tone: 'bg-muted' };
  const Icon = config.icon;
  const photo = profile.photo_url;
  const isPerson = profile.entity_kind === 'person';
  return <li className="flex min-w-0 flex-col border border-input bg-background p-6">
    <div className="mb-6 flex items-start justify-between gap-3">
      {photo
        ? <img src={photo} alt={profile.display_name} width={64} height={64} loading="lazy" decoding="async"
          className="h-16 w-16 shrink-0 border border-foreground object-cover" />
        : <span className={`grid h-12 w-12 shrink-0 place-items-center border border-foreground text-ink ${config.tone}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>}
      <span className="max-w-40 text-right font-mono text-xs uppercase leading-relaxed text-muted-foreground">
        {projectText(profile, language, 'role_label', profile.role_label)}
      </span>
    </div>
    <h4 className="text-xl font-semibold">
      {isPerson ? <Link to={personPath(profile.slug)} className="underline decoration-input underline-offset-4 hover:decoration-foreground">{profile.display_name}</Link> : profile.display_name}
    </h4>
    <p className="mt-3 text-base font-medium">{projectText(profile, language, 'headline', profile.headline)}</p>
    <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
      {projectText(profile, language, 'description', profile.description)}
    </p>
    <div className="mt-6 border-t border-input pt-4">
      <ExternalSource url={profile.public_source_url} label={t('projectStory.source')} />
    </div>
  </li>;
}

/** The most recent milestone carries the single sun marker on About. */
function latestMilestone(milestones: { slug: string; event_date: string | null }[]) {
  return [...milestones].sort((a, b) => (b.event_date ?? '').localeCompare(a.event_date ?? ''))[0]?.slug ?? null;
}

export default function ProjectStorySections() {
  const { t, i18n } = useTranslation();
  const query = useProjectDirectory();
  const profiles = query.data?.profiles ?? [];
  const founder = profiles.find(p => p.relationship_kind === 'founder');
  const founderPhoto = founder?.photo_url ?? null;
  const founderLinkedIn = founder && safeExternalUrl(parseProfileLinks(founder.links).find(link => link.kind === 'linkedin')?.url);
  return <div id="project-story" className="scroll-mt-28 space-y-14 py-12 sm:space-y-20 sm:py-20">
    <section aria-labelledby="story-title" className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12">
      <div>
        <h2 id="story-title" className="max-w-xl text-4xl font-semibold leading-[1.1] tracking-[-0.04em] sm:text-5xl">
          {t('projectStory.title')}
        </h2>
        <div className="mt-5">
          <Link to="/news" className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4 transition-colors hover:text-foreground">
            {t('projectStory.allNews')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div className="max-w-2xl space-y-5 text-lg leading-relaxed text-muted-foreground">
        <p>{t('projectStory.origin')}</p>
        <p>{t('projectStory.mission')}</p>
        <p className="max-w-xl pt-2 text-2xl font-semibold leading-snug tracking-[-0.02em] text-foreground">{t('projectStory.line')}</p>
      </div>
    </section>

    {query.isPending && <p role="status" className="text-sm text-muted-foreground">{t('common.loading')}</p>}
    {query.error && <p role="alert" className="text-sm text-destructive">{query.error.message}</p>}

    {founder && <section aria-labelledby="founder-title"
      className="grid gap-0 border border-foreground bg-brand-mint text-ink md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
      <div className="flex items-center justify-center border-b border-ink/25 bg-brand-cyan p-8 sm:p-10 md:border-b-0 md:border-r">
        <div className="relative w-full max-w-60">
          <div className="relative grid aspect-square place-items-center overflow-hidden border-2 border-ink bg-brand-pink">
            {founderPhoto
              ? <img src={founderPhoto} alt={founder.display_name} width={512} height={512}
                loading="lazy" decoding="async" className="h-full w-full object-cover object-center" />
              : <span aria-hidden="true" className="select-none font-mono text-7xl font-bold tracking-tighter">MS.</span>}
          </div>
        </div>
      </div>
      <div className="p-7 sm:p-10">
        <h3 id="founder-title" className="text-3xl font-semibold sm:text-4xl">
          <Link to={personPath(founder.slug)} className="underline decoration-ink/30 underline-offset-[6px] hover:decoration-ink">{founder.display_name}</Link>
        </h3>
        <p className="mt-2 font-semibold">{projectText(founder, i18n.language, 'role_label', founder.role_label)}</p>
        <p className="mt-5 max-w-2xl leading-relaxed">{projectText(founder, i18n.language, 'description', founder.description)}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-4">
          {founderLinkedIn && <a href={founderLinkedIn} target="_blank" rel="noopener noreferrer"
            aria-label={`LinkedIn — ${founder.display_name}`}
            className="inline-flex items-center gap-2 border-2 border-ink bg-ink px-4 py-2.5 text-sm font-semibold text-ink-foreground transition-transform hover:-translate-y-0.5">
            <Linkedin className="h-4 w-4" aria-hidden="true" />
            LinkedIn <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>}
          <ExternalSource url={founder.public_source_url} label={t('projectStory.authorSource')} />
        </div>
      </div>
    </section>}

    {!!query.data?.milestones.length && <section aria-labelledby="timeline-title">
      <div className="mb-10 flex flex-wrap items-baseline justify-between gap-4">
        <h3 id="timeline-title" className="text-3xl font-semibold">{t('projectStory.timelineTitle')}</h3>
        <span className="text-sm text-muted-foreground">{t('projectStory.timelineUpdated')}</span>
      </div>
      <ProjectChronology milestones={query.data.milestones} labelledBy="timeline-title" showSummary
        currentSlug={latestMilestone(query.data.milestones)} />
    </section>}

    {!!profiles.length && <section aria-labelledby="ecosystem-title" id="ecosystem" className="scroll-mt-28">
      <div className="mb-8 max-w-3xl">
        <h3 id="ecosystem-title" className="text-3xl font-semibold sm:text-4xl">{t('projectStory.ecosystemTitle')}</h3>
        <p className="mt-4 leading-relaxed text-muted-foreground">{t('projectStory.ecosystemDescription')}</p>
      </div>
      {groups.map(group => {
        const items = profiles.filter(p => (group.kinds as readonly string[]).includes(p.relationship_kind));
        if (!items.length) return null;
        return <div key={group.id} className="mb-10">
          <h4 className="mb-4 font-mono text-sm font-semibold uppercase tracking-widest">
            {t(`projectStory.groups.${group.id}`)}
          </h4>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map(profile => <IdentityCard key={profile.id} profile={profile} language={i18n.language} />)}
          </ul>
        </div>;
      })}
      <p className="max-w-3xl border-t border-input pt-4 text-sm text-muted-foreground">{t('projectStory.boundary')}</p>
    </section>}

    <section aria-labelledby="community-invite-title" className="flex flex-col gap-8 border border-foreground bg-brand-pink p-7 text-ink md:flex-row md:items-end md:justify-between sm:p-10">
      <div>
        <h3 id="community-invite-title" className="max-w-xl text-3xl font-semibold sm:text-4xl">
          {t('projectStory.communityTitle')}
        </h3>
        <p className="mt-4 max-w-xl leading-relaxed">{t('projectStory.communityDescription')}</p>
      </div>
      <Link to="/community" className="inline-flex shrink-0 items-center justify-center gap-2 border border-ink bg-ink px-5 py-3 font-semibold text-ink-foreground transition-colors hover:bg-ink/90">
        {t('projectStory.communityCta')}<ArrowUpRight className="h-5 w-5" />
      </Link>
    </section>
  </div>;
}
