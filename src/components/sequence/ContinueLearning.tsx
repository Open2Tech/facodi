import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { Button } from '@/components/ui/button';
import { PageState } from '@/components/layout/PageState';
import { useAuth } from '@/features/auth/useAuth';
import { useMySequences, useSequence, useSequenceProgress } from '@/features/sequences/useSequences';
import { nextItem } from '@/entities/sequence/sequence';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import { dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  section: {
    display: 'grid',
    minWidth: 0,
    gap: spacing.lg,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    borderTopWidth: '4px',
    borderTopColor: colors.brandPink,
    backgroundColor: colors.card,
    padding: { default: spacing.md, '@media (min-width: 640px)': spacing.xl },
    alignItems: { default: 'stretch', '@media (min-width: 640px)': 'end' },
    gridTemplateColumns: { default: 'minmax(0, 1fr)', '@media (min-width: 768px)': 'minmax(0, 1fr) auto' },
  },
  content: { minWidth: 0 },
  headingRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heading: {
    fontSize: { default: '1.5rem', '@media (min-width: 640px)': '1.875rem' },
    lineHeight: { default: '2rem', '@media (min-width: 640px)': '2.25rem' },
    fontWeight: 600,
    letterSpacing: '-0.02em',
    overflowWrap: 'anywhere',
    textWrap: 'balance',
  },
  label: {
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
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
    overflowWrap: 'anywhere',
  },
  next: { marginTop: spacing.xs, color: colors.mutedForeground },
  progress: { marginTop: spacing.pageGutter, maxWidth: '28rem' },
});

/**
 * "Pick up where you left off": the most recently active sequence that is not finished, with its next
 * lesson. Renders nothing for visitors or for learners with nothing in progress. The sequence page opens
 * on the next unfinished lesson by itself, so the link needs no lesson parameter.
 */
export function ContinueLearning({ xstyle }: {
  xstyle?: StyleXStyles<{ marginTop?: string; marginBottom?: string }>;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const mine = useMySequences();
  const current = mine.data?.items.find(item => item.total > 0 && item.completed < item.total) ?? null;
  const sequence = useSequence(current?.slug ?? '', !!current);
  const progress = useSequenceProgress(sequence.data?.id);
  if (!user) return null;
  if (!current) return mine.isError ? <div {...stylex.props(xstyle)}>
    <PageState compact description={t('common.error')} retry={() => { void mine.refetch(); }} />
  </div> : null;
  const next = sequence.data && progress.data ? nextItem(sequence.data.items, progress.data) : null;
  return <section aria-labelledby="continue-learning" {...stylex.props(styles.section, xstyle)}>
    <div {...stylex.props(styles.content)}>
      <div {...stylex.props(styles.headingRow)}>
        <h2 id="continue-learning" {...stylex.props(styles.heading)}>{current.title}</h2>
        <span {...stylex.props(styles.label)}>
          {t('continueLearning.eyebrow')}
        </span>
      </div>
      {next && <p {...stylex.props(styles.next)}>{t('continueLearning.next', { title: next.title })}</p>}
      {(mine.isError || sequence.isError || progress.isError) && <PageState compact description={t('common.error')} retry={() => {
        if (mine.isError) void mine.refetch();
        if (sequence.isError) void sequence.refetch();
        if (progress.isError) void progress.refetch();
      }} />}
      <div {...stylex.props(styles.progress)}>
        <SequenceProgress completed={current.completed} total={current.total} label={t('sequences.progressLabel', { title: current.title })} />
      </div>
    </div>
    <Button layout="contextual" asChild>
      <Link to={`/sequences/${encodeURIComponent(current.slug)}`}>{t('continueLearning.cta')}<ArrowRight aria-hidden="true" /></Link>
    </Button>
  </section>;
}
