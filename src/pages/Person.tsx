import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Github, Globe, Linkedin, type LucideIcon } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { PageSeo, NoIndex } from '@/components/layout/PageSeo';
import { PageState } from '@/components/layout/PageState';
import { BackLink } from '@/components/layout/BackLink';
import { PublicationList } from '@/components/publication/PublicationList';
import { usePublicPerson, usePublishedPublications } from '@/features/publications/usePublications';
import { parseProfileLinks } from '@/entities/publication/publication.api';
import { projectText } from '@/entities/project/project.api';
import { personMeta } from '@/shared/seo/seo';
import { safeExternalUrl } from '@/shared/lib/navigation';
import { dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const LINK_ICONS: Record<string, LucideIcon> = { linkedin: Linkedin, github: Github };

const styles = stylex.create({
  header: {
    display: 'grid', gap: { default: spacing.lg, '@media (min-width: 800px)': spacing.xxl }, alignItems: 'end',
    gridTemplateColumns: { default: '1fr', '@media (min-width: 800px)': '15rem minmax(0, 1fr)' },
    paddingBottom: spacing.xxl, borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.foreground,
  },
  photo: {
    width: { default: '9rem', '@media (min-width: 800px)': '15rem' }, aspectRatio: '1', objectFit: 'cover',
    borderWidth: dimensions.borderThin, borderStyle: 'solid', borderColor: colors.foreground, backgroundColor: colors.muted,
  },
  name: {
    fontSize: { default: '2.5rem', '@media (min-width: 640px)': '4rem' }, lineHeight: 1.02, fontWeight: 600,
    letterSpacing: '-0.035em', textWrap: 'balance', overflowWrap: 'anywhere',
  },
  role: { marginTop: spacing.sm, fontSize: '1.25rem', fontWeight: 600 },
  affiliation: {
    marginTop: spacing.xs, fontFamily: fonts.mono, fontSize: '0.8125rem', letterSpacing: '0.04em', color: colors.mutedForeground,
  },
  body: {
    display: 'grid', gap: { default: spacing.xl, '@media (min-width: 1024px)': spacing.xxl }, paddingBlock: spacing.xxl,
    gridTemplateColumns: { default: 'minmax(0, 1fr)', '@media (min-width: 1024px)': 'minmax(0, 1fr) 16rem' },
  },
  headline: { maxWidth: '40ch', fontSize: { default: '1.375rem', '@media (min-width: 640px)': '1.625rem' }, lineHeight: 1.35, fontWeight: 500, textWrap: 'pretty' },
  bio: { marginTop: spacing.lg, maxWidth: '66ch', fontSize: '1.125rem', lineHeight: 1.7, color: colors.mutedForeground },
  asideTitle: {
    marginBottom: spacing.sm, fontFamily: fonts.mono, fontSize: '0.75rem', fontWeight: 500, letterSpacing: '0.06em',
    textTransform: 'uppercase', color: colors.mutedForeground,
  },
  linkList: { borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.foreground },
  link: {
    display: 'flex', alignItems: 'center', gap: spacing.sm, minHeight: dimensions.touch, fontWeight: 600, color: colors.foreground,
    textDecorationLine: { default: 'none', ':hover': 'underline' }, textUnderlineOffset: '4px',
    borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.input,
  },
  linkIcon: { width: '1.125rem', height: '1.125rem', flexShrink: 0 },
  linkArrow: { marginInlineStart: 'auto', width: '1rem', height: '1rem', color: colors.mutedForeground },
  work: { paddingBottom: spacing.xxl },
  workTitle: { marginBottom: spacing.md, fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em' },
});

export default function Person() {
  const { slug = '' } = useParams();
  const { t, i18n } = useTranslation();
  const query = usePublicPerson(slug);
  const person = query.data;
  const work = usePublishedPublications({ profileId: person?.id, enabled: !!person });
  if (query.isPending) return <PageState loading />;
  if (query.error) return <PageState title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} />;
  if (!person) return <><NoIndex /><PageState title={t('common.notFound')} description={t('common.notFoundDescription')} /></>;

  const language = i18n.language;
  const role = projectText(person, language, 'role_label', person.role_label);
  const headline = projectText(person, language, 'headline', person.headline);
  const description = projectText(person, language, 'description', person.description);
  const links = parseProfileLinks(person.links).flatMap(link => {
    const url = safeExternalUrl(link.url);
    return url ? [{ ...link, url }] : [];
  });
  const meta = personMeta({
    slug: person.slug, name: person.display_name, role, description, language: language.split('-')[0],
    affiliation: person.affiliation, photo: person.photo_url, links: links.map(link => link.url),
  }, { about: t('nav.about') });

  return <article>
    <PageSeo {...meta} />
    <BackLink to="/about#project-story">{t('nav.about')}</BackLink>
    <header {...stylex.props(styles.header)}>
      {person.photo_url && <img src={person.photo_url} alt="" width={240} height={240} {...stylex.props(styles.photo)} />}
      <div>
        <h1 {...stylex.props(styles.name)}>{person.display_name}</h1>
        <p {...stylex.props(styles.role)}>{role}</p>
        {person.affiliation && <p {...stylex.props(styles.affiliation)}>{person.affiliation}</p>}
      </div>
    </header>

    <div {...stylex.props(styles.body)}>
      <div>
        <p {...stylex.props(styles.headline)}>{headline}</p>
        <p {...stylex.props(styles.bio)}>{description}</p>
      </div>
      {!!links.length && <section aria-labelledby="person-links">
        <h2 id="person-links" {...stylex.props(styles.asideTitle)}>{t('people.links')}</h2>
        <ul {...stylex.props(styles.linkList)}>
          {links.map(link => {
            const Icon = LINK_ICONS[link.kind] ?? Globe;
            return <li key={link.url}>
              <a href={link.url} target="_blank" rel="noopener noreferrer me" {...stylex.props(styles.link)}>
                <Icon aria-hidden="true" {...stylex.props(styles.linkIcon)} />
                {t(`people.linkKinds.${link.kind}`, { defaultValue: new URL(link.url).hostname })}
                <span className="sr-only">{t('common.opensInNewTab')}</span>
                <ArrowUpRight aria-hidden="true" {...stylex.props(styles.linkArrow)} />
              </a>
            </li>;
          })}
        </ul>
      </section>}
    </div>

    {!!work.data?.length && <section aria-labelledby="person-work" {...stylex.props(styles.work)}>
      <h2 id="person-work" {...stylex.props(styles.workTitle)}>{t('people.publications')}</h2>
      <PublicationList items={work.data} compact
        roleOf={item => {
          const roles = (item.credits ?? []).filter(credit => credit.profile_id === person.id).map(credit => t(`news.roles.${credit.role}`));
          return roles.length ? roles.join(' · ') : null;
        }} />
    </section>}
  </article>;
}
