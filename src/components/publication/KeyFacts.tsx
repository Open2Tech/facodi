import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import type { PublicationFact, PublicationSource } from '@/entities/publication/publication';
import { dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  section: { paddingBlock: spacing.xl, borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.foreground },
  title: { marginBottom: spacing.md, fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.01em' },
  list: {
    display: 'grid', columnGap: spacing.xl,
    gridTemplateColumns: { default: '1fr', '@media (min-width: 800px)': 'repeat(2, minmax(0, 1fr))', '@media (min-width: 1200px)': 'repeat(3, minmax(0, 1fr))' },
  },
  row: {
    display: 'grid', gridTemplateColumns: 'minmax(6.5rem, auto) minmax(0, 1fr)', columnGap: spacing.md, alignItems: 'baseline',
    paddingBlock: spacing.sm, borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.input,
  },
  value: {
    fontFamily: fonts.mono, fontSize: { default: '1.75rem', '@media (min-width: 640px)': '2.125rem' }, lineHeight: 1.1,
    fontWeight: 500, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: colors.foreground,
  },
  noteIcon: { display: 'inline', width: '0.75rem', height: '0.75rem' },
  label: { fontSize: '1rem', lineHeight: 1.45, color: colors.foreground, textWrap: 'pretty' },
  note: {
    marginInlineStart: spacing.xxs, fontFamily: fonts.mono, fontSize: '0.75rem', fontWeight: 600, color: colors.mutedForeground,
    textDecorationLine: 'underline', textUnderlineOffset: '3px', verticalAlign: 'super', lineHeight: 0,
  },
});

/**
 * Figures as a ruled ledger: the number, what it counts, and a note pointing to the numbered
 * source that establishes it. A fact whose source is not in the article's list links out directly.
 */
export function KeyFacts({ facts, sources, lang }: { facts: PublicationFact[]; sources: PublicationSource[]; lang?: string }) {
  const { t } = useTranslation();
  if (!facts.length) return null;
  return <section aria-labelledby="key-facts" {...stylex.props(styles.section)}>
    <h2 id="key-facts" {...stylex.props(styles.title)}>{t('news.keyFacts')}</h2>
    <dl lang={lang} {...stylex.props(styles.list)}>
      {facts.map(fact => {
        const index = fact.source ? sources.findIndex(source => source.url === fact.source) : -1;
        return <div key={`${fact.value}-${fact.label}`} {...stylex.props(styles.row)}>
          <dt {...stylex.props(styles.value)}>{fact.value}</dt>
          <dd {...stylex.props(styles.label)}>
            {fact.label}
            {fact.source && <a href={fact.source} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.note)}
              aria-label={index >= 0 ? t('news.sourceNumber', { number: index + 1 }) : t('news.source')}>
              {index >= 0 ? index + 1 : <ArrowUpRight aria-hidden="true" {...stylex.props(styles.noteIcon)} />}
            </a>}
          </dd>
        </div>;
      })}
    </dl>
  </section>;
}
