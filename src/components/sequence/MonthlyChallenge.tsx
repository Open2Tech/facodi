import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Users } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { Button } from '@/components/ui/button';
import { useChallengeCommunityCompletions, useSequence } from '@/features/sequences/useSequences';
import { challengeFor, goalPercent } from '@/entities/sequence/monthlyChallenge';
import { breakpoints, dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  section: {
    display: 'grid',
    gap: spacing.lg,
    alignItems: { default: 'stretch', [breakpoints.small]: 'end' },
    gridTemplateColumns: { default: 'minmax(0, 1fr)', [breakpoints.small]: 'minmax(0, 1fr) auto' },
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    borderTopWidth: '4px',
    borderTopColor: colors.brandPink,
    backgroundColor: colors.ink,
    color: colors.inkForeground,
    padding: { default: spacing.lg, [breakpoints.small]: spacing.xl },
  },
  content: { minWidth: 0 },
  headingRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  heading: {
    fontSize: { default: '1.5rem', [breakpoints.small]: '1.875rem' },
    lineHeight: { default: '2rem', [breakpoints.small]: '2.25rem' },
    fontWeight: 600,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
    overflowWrap: 'anywhere',
  },
  label: {
    backgroundColor: colors.brandPink,
    color: colors.brandInk,
    paddingInline: '0.625rem',
    paddingBlock: '0.125rem',
    fontFamily: fonts.mono,
    fontSize: '0.75rem',
    lineHeight: '1rem',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  text: { marginTop: spacing.xs, maxWidth: '65ch', color: colors.inkForegroundMuted },
  goal: { marginTop: '1.25rem', maxWidth: '28rem' },
  track: {
    marginBottom: spacing.xs,
    height: '0.75rem',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.inkForeground,
  },
  fill: (percent: number) => ({ width: `${percent}%`, height: '100%', backgroundColor: colors.primary }),
  total: {
    display: 'flex',
    alignItems: 'center',
    gap: spacing.xs,
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    color: colors.inkForegroundMuted,
  },
  icon: { width: '1rem', height: '1rem', flexShrink: 0 },
});

/** The month's spotlight sequence with the community's anonymous total. Nothing renders off-calendar. */
export function MonthlyChallenge({ xstyle, today = new Date() }: { xstyle?: StyleXStyles<{ marginTop?: string; marginBottom?: string }>; today?: Date }) {
  const challenge = challengeFor(today);
  const sequence = useSequence(challenge?.slug ?? '', !!challenge);
  const total = useChallengeCommunityCompletions(challenge);
  if (!challenge || !sequence.data) return null;
  return <MonthlyChallengeView xstyle={xstyle} month={challenge.from} slug={challenge.slug} title={sequence.data.title}
    lessons={sequence.data.items.length} goal={challenge.goal} total={total.data ?? null} />;
}

export function MonthlyChallengeView({ xstyle, month, slug, title, lessons, goal, total }: {
  xstyle?: StyleXStyles<{ marginTop?: string; marginBottom?: string }>;
  month: Date; slug: string; title: string; lessons: number; goal: number; total: number | null;
}) {
  const { t, i18n } = useTranslation();
  const monthName = new Intl.DateTimeFormat(i18n.language, { month: 'long' }).format(month);
  const percent = goalPercent(total, goal);
  return <section aria-labelledby="monthly-challenge" {...stylex.props(styles.section, xstyle)}>
    <div {...stylex.props(styles.content)}>
      <div {...stylex.props(styles.headingRow)}>
        <h2 id="monthly-challenge" {...stylex.props(styles.heading)}>{title}</h2>
        <span {...stylex.props(styles.label)}>{t('monthlyChallenge.eyebrow', { month: monthName })}</span>
      </div>
      <p {...stylex.props(styles.text)}>{t('monthlyChallenge.text', { count: lessons, goal })}</p>
      <div {...stylex.props(styles.goal)}>
        {total != null && <div role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(goal, Math.max(0, total))}
          aria-label={t('monthlyChallenge.progressLabel')} {...stylex.props(styles.track)}>
          <div {...stylex.props(styles.fill(percent))} />
        </div>}
        <p {...stylex.props(styles.total)}>
          <Users aria-hidden="true" {...stylex.props(styles.icon)} />
          {total != null ? t('monthlyChallenge.total', { count: total, goal }) : t('monthlyChallenge.goal', { goal })}
        </p>
      </div>
    </div>
    <Button size="lg" layout="wrap" asChild>
      <Link to={`/sequences/${encodeURIComponent(slug)}`}>{t('monthlyChallenge.cta')}<ArrowRight aria-hidden="true" /></Link>
    </Button>
  </section>;
}
