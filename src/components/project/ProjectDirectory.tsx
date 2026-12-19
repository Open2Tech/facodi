import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as stylex from '@stylexjs/stylex';
import { projectText, type ProjectProfilePublic } from '@/entities/project/project.api';
import { projectSourceUrl } from '@/shared/lib/navigation';
import { personPath } from '@/shared/seo/seo';
import { dimensions, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const wide = '@media (min-width: 900px)';

const styles = stylex.create({
  group: { marginBottom: spacing.xxl },
  groupTitle: { marginBottom: spacing.sm, fontSize: '1.125rem', fontWeight: 600, letterSpacing: '-0.01em' },
  list: { borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.foreground },
  row: {
    display: 'grid', columnGap: spacing.xl, rowGap: spacing.sm, paddingBlock: spacing.lg,
    gridTemplateColumns: { default: 'minmax(0, 1fr)', [wide]: 'minmax(0, 17rem) minmax(0, 1fr) auto' },
    borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.input,
  },
  who: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: spacing.sm, alignItems: 'center', alignSelf: 'start' },
  whoText: { gridColumn: 2 },
  portrait: {
    width: '3rem', height: '3rem', objectFit: 'cover',
    borderWidth: dimensions.borderThin, borderStyle: 'solid', borderColor: colors.foreground,
  },
  name: { fontSize: '1.1875rem', lineHeight: 1.25, fontWeight: 600, letterSpacing: '-0.015em', textWrap: 'balance' },
  nameLink: {
    color: colors.foreground, textDecorationLine: 'underline', textUnderlineOffset: '4px',
    textDecorationColor: { default: colors.input, ':hover': colors.foreground },
  },
  role: { display: 'block', marginTop: spacing.xxs, fontSize: '0.875rem', lineHeight: 1.4, color: colors.mutedForeground },
  headline: { fontWeight: 600, lineHeight: 1.4, color: colors.foreground, textWrap: 'pretty' },
  description: { marginTop: spacing.xs, maxWidth: '68ch', fontSize: '0.9375rem', lineHeight: 1.6, color: colors.mutedForeground, textWrap: 'pretty' },
  source: {
    alignSelf: 'start', justifySelf: 'start', fontSize: '0.875rem', fontWeight: 600, whiteSpace: 'nowrap',
    color: colors.foreground, textDecorationLine: 'underline', textUnderlineOffset: '4px',
  },
});

/** Who is around the project and in what capacity, as ruled entries rather than a card wall. */
export function ProjectDirectory({ title, profiles }: { title: string; profiles: ProjectProfilePublic[] }) {
  const { t, i18n } = useTranslation();
  if (!profiles.length) return null;
  const language = i18n.language;
  return <section {...stylex.props(styles.group)}>
    <h4 {...stylex.props(styles.groupTitle)}>{title}</h4>
    <ul {...stylex.props(styles.list)}>
      {profiles.map(profile => {
        const isPerson = profile.entity_kind === 'person';
        const photo = isPerson ? profile.photo_url : null;
        const source = projectSourceUrl(profile.public_source_url, language);
        return <li key={profile.id} {...stylex.props(styles.row)}>
          <div {...stylex.props(photo ? styles.who : null)}>
            {photo && <img src={photo} alt="" width={48} height={48} loading="lazy" decoding="async" {...stylex.props(styles.portrait)} />}
            <div {...stylex.props(photo ? styles.whoText : null)}>
              <h5 {...stylex.props(styles.name)}>
                {isPerson ? <Link to={personPath(profile.slug)} {...stylex.props(styles.nameLink)}>{profile.display_name}</Link> : profile.display_name}
              </h5>
              <span {...stylex.props(styles.role)}>{projectText(profile, language, 'role_label', profile.role_label)}</span>
            </div>
          </div>
          <div>
            <p {...stylex.props(styles.headline)}>{projectText(profile, language, 'headline', profile.headline)}</p>
            <p {...stylex.props(styles.description)}>{projectText(profile, language, 'description', profile.description)}</p>
          </div>
          {source && <a href={source} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.source)}>
            {t('projectStory.source')}<span className="sr-only">{` (${profile.display_name}, ${t('common.opensInNewTab')})`}</span>
          </a>}
        </li>;
      })}
    </ul>
  </section>;
}
