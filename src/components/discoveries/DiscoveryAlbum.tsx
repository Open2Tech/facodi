import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Award, Check, ChevronDown, Compass, Flag, Search, Sparkles, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { discoveryLinks } from '@/features/discoveries/catalog';
import { discoveryMilestones } from '@/features/discoveries/milestones';
import { useDiscoveries } from '@/features/discoveries/useDiscoveries';
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { CountProgressTrack } from '@/components/ui/CountProgressTrack';
import { breakpoints, dimensions, fonts, motion, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

type DiscoveryAlbumXStyle = StyleXStyles<{ marginTop?: string; minWidth?: number | string; flexGrow?: number; flexBasis?: string }>;

const focusOutline = {
  outlineStyle: { default: 'none', ':focus-visible': 'solid' },
  outlineWidth: '2px',
  outlineOffset: '2px',
  outlineColor: colors.ring,
} as const;

const styles = stylex.create({
  album: { borderWidth: dimensions.borderThin, borderStyle: 'solid', borderColor: colors.foreground, backgroundColor: colors.card },
  summary: {
    display: 'flex',
    minHeight: '3rem',
    cursor: 'pointer',
    listStyle: 'none',
    scrollMarginTop: '6rem',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingInline: spacing.md,
    paddingBlock: spacing.sm,
    backgroundColor: { default: 'transparent', ':hover': colors.muted },
    ...focusOutline,
  },
  summaryText: { display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.xxs },
  title: { fontWeight: 600 },
  count: { fontFamily: fonts.mono, fontSize: '0.875rem', lineHeight: '1.25rem', fontVariantNumeric: 'tabular-nums', color: colors.mutedForeground },
  icon: { width: '1.25rem', height: '1.25rem', flexShrink: 0 },
  iconSmall: { width: '1rem', height: '1rem', flexShrink: 0 },
  iconLarge: { width: '1.5rem', height: '1.5rem' },
  chevron: {
    transform: { default: 'none', [stylex.when.ancestor('[open]')]: 'rotate(180deg)' },
    transitionProperty: 'transform',
    transitionDuration: { default: timings.fast, [motion.reduced]: '0s' },
  },
  body: {
    borderTopWidth: dimensions.borderThin,
    borderTopStyle: 'solid',
    borderTopColor: colors.input,
    padding: { default: spacing.md, [breakpoints.small]: spacing.pageGutter },
  },
  text: { fontSize: '0.875rem', lineHeight: '1.25rem' },
  muted: { color: colors.mutedForeground },
  prose: { maxWidth: '65ch' },
  track: { marginTop: spacing.sm },
  stamps: {
    display: 'grid',
    gap: spacing.xs,
    marginTop: spacing.pageGutter,
    gridTemplateColumns: { default: 'repeat(2, minmax(0, 1fr))', '@media (min-width: 1280px)': 'repeat(6, minmax(0, 1fr))' },
  },
  stamp: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.xs,
    padding: spacing.sm,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.input,
    backgroundColor: colors.muted,
    color: colors.mutedForeground,
  },
  earned: { borderColor: colors.foreground, backgroundColor: colors.brandMint, color: colors.brandInk },
  stampTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  small: { fontSize: '0.75rem', lineHeight: '1rem' },
  revisit: { display: 'flex', alignItems: 'center', gap: spacing.xs, marginTop: spacing.md, fontWeight: 600 },
  nextRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.md, rowGap: spacing.xs, marginTop: spacing.md },
  nextLink: {
    display: 'inline-flex',
    minHeight: dimensions.touch,
    alignItems: 'center',
    gap: spacing.xs,
    paddingInline: spacing.sm,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    backgroundColor: colors.primary,
    color: colors.brandInk,
    fontWeight: 600,
    filter: { default: 'none', ':hover': 'brightness(0.95)' },
    ...focusOutline,
  },
  toggle: { display: 'inline-flex', minHeight: dimensions.touch, cursor: 'pointer', alignItems: 'center', gap: spacing.xs },
  checkbox: { width: '1rem', height: '1rem', accentColor: colors.primary },
  searchField: {
    display: 'flex',
    minWidth: 0,
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingInline: spacing.sm,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.input,
    backgroundColor: colors.background,
    boxShadow: { default: 'none', ':focus-within': `0 0 0 2px ${colors.ring}` },
  },
  searchInput: {
    minHeight: dimensions.touch,
    minWidth: 0,
    flexGrow: 1,
    backgroundColor: 'transparent',
    outlineStyle: 'none',
    borderWidth: 0,
    fontSize: '0.875rem',
  },
  status: { marginTop: spacing.xs },
  hints: {
    display: 'grid',
    gap: spacing.xs,
    marginTop: spacing.md,
    gridTemplateColumns: { default: 'minmax(0, 1fr)', [breakpoints.small]: 'repeat(2, minmax(0, 1fr))' },
  },
  hint: {
    display: 'flex',
    minHeight: '3.5rem',
    alignItems: 'center',
    gap: spacing.sm,
    paddingInline: spacing.sm,
    paddingBlock: spacing.xs,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.input,
    backgroundColor: { default: colors.background, ':hover': colors.muted },
    textDecorationLine: { default: 'none', ':hover': 'underline' },
    ...focusOutline,
  },
  unlocked: { borderColor: colors.foreground, backgroundColor: colors.brandMint, color: colors.brandInk },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
});

const stampIcons = { first: Flag, curious: Sparkles, explorer: Compass, classic: Award, complete: Trophy, extended: Trophy };

export function DiscoveryAlbum({ xstyle }: { xstyle?: DiscoveryAlbumXStyle }) {
  const { t } = useTranslation();
  const { hash, key } = useLocation();
  const album = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const [pendingOnly, setPendingOnly] = useState(false);
  const [search, setSearch] = useState('');
  const found = useDiscoveries();
  const total = discoveryLinks.length;
  const next = discoveryLinks.find(({ id }) => !found.has(id));
  const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
  const term = fold(search.trim());
  const visible = discoveryLinks.filter(({ id }) => (!next || !pendingOnly || !found.has(id)) && (!term || fold(t(`discoveries.hints.${id}`)).includes(term)));

  useEffect(() => {
    if (hash !== '#discoveries' || !album.current) return;
    album.current.open = true;
    const frame = requestAnimationFrame(() => {
      summary.current?.focus({ preventScroll: true });
      summary.current?.scrollIntoView?.({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, key]);

  return <details id="discoveries" ref={album} {...stylex.props(stylex.defaultMarker(), styles.album, xstyle)}>
    <summary ref={summary} {...stylex.props(styles.summary)}>
      <span {...stylex.props(styles.summaryText)}>
        <Compass {...stylex.props(styles.icon)} aria-hidden="true" />
        <span {...stylex.props(styles.title)}>{t('discoveries.title')}</span>
        <span {...stylex.props(styles.count)}>{t('discoveries.progress', { found: found.size, total })}</span>
      </span>
      <ChevronDown {...stylex.props(styles.iconSmall, styles.chevron)} aria-hidden="true" />
    </summary>
    <div {...stylex.props(styles.body)}>
      <p {...stylex.props(styles.text, styles.muted, styles.prose)}>{t(next ? 'discoveries.description' : 'discoveries.complete')}</p>
      <CountProgressTrack completed={found.size} total={total} label={t('discoveries.title')}
        valueText={t('discoveries.progress', { found: found.size, total })} xstyle={styles.track} />
      <ol aria-label={t('discoveries.stampsLabel')} {...stylex.props(styles.stamps)}>
        {discoveryMilestones.map(({ id, target }) => {
          const earned = found.size >= target;
          const Icon = stampIcons[id];
          return <li key={id} {...stylex.props(styles.stamp, styles.text, earned && styles.earned)}>
            <div {...stylex.props(styles.stampTop)}>
              <Icon {...stylex.props(styles.iconLarge)} aria-hidden="true" />
              {earned && <Award {...stylex.props(styles.iconSmall)} aria-hidden="true" />}
            </div>
            <span {...stylex.props(styles.title)}>{t(`discoveries.stamps.${id}`)}</span>
            <span {...stylex.props(styles.small)}>{t('discoveries.stampTarget', { count: target })}</span>
            <span {...stylex.props(styles.srOnly)}>{t(earned ? 'discoveries.earned' : 'discoveries.locked')}</span>
          </li>;
        })}
      </ol>
      {!next && <p {...stylex.props(styles.revisit, styles.text)}>
        <Trophy {...stylex.props(styles.icon)} aria-hidden="true" />{t('discoveries.revisit')}
      </p>}
      {next && <div {...stylex.props(styles.nextRow)}>
        <Link to={next.to} {...stylex.props(styles.nextLink, styles.text)}>
          {t('discoveries.nextHint')}<ArrowRight {...stylex.props(styles.iconSmall)} aria-hidden="true" />
        </Link>
        <label {...stylex.props(styles.toggle, styles.text)}>
          <input type="checkbox" checked={pendingOnly} onChange={event => setPendingOnly(event.target.checked)} {...stylex.props(styles.checkbox)} />
          {t('discoveries.pendingOnly')}
        </label>
      </div>}
      <label {...stylex.props(styles.searchField)}>
        <Search {...stylex.props(styles.iconSmall, styles.muted)} aria-hidden="true" />
        <span {...stylex.props(styles.srOnly)}>{t('discoveries.search')}</span>
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t('discoveries.search')} {...stylex.props(styles.searchInput)} />
      </label>
      {term && <p role="status" {...stylex.props(styles.status, styles.text, styles.muted)}>{t('discoveries.searchCount', { count: visible.length })}</p>}
      <ul {...stylex.props(styles.hints)}>
        {visible.map(({ id, to }) => {
          const unlocked = found.has(id);
          return <li key={id}>
            <Link to={to} {...stylex.props(styles.hint, styles.text, unlocked && styles.unlocked)}>
              {unlocked ? <Check {...stylex.props(styles.iconSmall)} aria-hidden="true" /> : <ArrowUpRight {...stylex.props(styles.iconSmall)} aria-hidden="true" />}
              <span>{t(`discoveries.hints.${id}`)}{unlocked && <span {...stylex.props(styles.srOnly)}> — {t('discoveries.found')}</span>}</span>
            </Link>
          </li>;
        })}
      </ul>
    </div>
  </details>;
}
