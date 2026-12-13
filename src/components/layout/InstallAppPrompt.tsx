import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { Button } from '@/components/ui/button';
import { PREFERENCE_KEYS, readPreference, writePreference } from '@/shared/lib/preferenceStorage';
import { promptInstall, useInstallMode } from '@/shared/lib/pwa';
import { dimensions, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  steps: { display: 'grid', gap: spacing.xs, fontSize: '0.875rem', lineHeight: '1.25rem' },
  step: { display: 'flex', alignItems: 'center', gap: spacing.xs },
  icon: { width: spacing.md, height: spacing.md, flexShrink: 0 },
  action: { justifyContent: 'flex-start' },
  menu: { display: 'flex', flexDirection: 'column', gap: spacing.sm },
  menuSteps: { paddingInline: spacing.sm },
  card: {
    display: 'grid',
    gridTemplateColumns: { default: 'minmax(0, 1fr) auto', '@media (min-width: 640px)': '48px minmax(0, 1fr) auto' },
    alignItems: 'start',
    gap: spacing.md,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    backgroundColor: colors.card,
    padding: { default: spacing.md, '@media (min-width: 640px)': spacing.pageGutter },
  },
  appIcon: {
    display: { default: 'none', '@media (min-width: 640px)': 'block' },
    width: spacing.xxl,
    height: spacing.xxl,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
  },
  content: { minWidth: 0 },
  title: { fontWeight: 600 },
  description: { marginTop: spacing.xxs, maxWidth: '65ch', fontSize: '0.875rem', lineHeight: '1.25rem', color: colors.mutedForeground },
  afterContent: { marginTop: spacing.sm },
});

function IosSteps({ xstyle }: { xstyle?: StyleXStyles<{ marginTop?: string; paddingInline?: string }> }) {
  const { t } = useTranslation();
  return <ol {...stylex.props(styles.steps, xstyle)}>
    <li {...stylex.props(styles.step)}><Share {...stylex.props(styles.icon)} aria-hidden="true" />{t('install.iosShare')}</li>
    <li {...stylex.props(styles.step)}><SquarePlus {...stylex.props(styles.icon)} aria-hidden="true" />{t('install.iosAdd')}</li>
  </ol>;
}

/**
 * Offers installation only where the browser supports it and never as an interruption:
 * `menu` is a quiet row in the navigation sheet, `card` a dismissible note in the personal area.
 */
export function InstallAppPrompt({ variant, xstyle }: { variant: 'menu' | 'card'; xstyle?: StyleXStyles<{ marginTop?: string }> }) {
  const { t } = useTranslation();
  const mode = useInstallMode();
  const [dismissed, setDismissed] = useState(() => readPreference(PREFERENCE_KEYS.installHint) === 'dismissed');
  const [showSteps, setShowSteps] = useState(false);
  if (!mode || (variant === 'card' && dismissed)) return null;

  const install = () => mode === 'prompt' ? void promptInstall() : setShowSteps(value => !value);
  const action = <Button type="button" layout="contextual" variant={variant === 'card' ? 'default' : 'outline'} xstyle={styles.action} aria-expanded={mode === 'ios' ? showSteps : undefined} onClick={install}>
    <Download aria-hidden="true" />{t('install.action')}
  </Button>;

  if (variant === 'menu') return <div {...stylex.props(styles.menu, xstyle)}>
    {action}
    {showSteps && <IosSteps xstyle={styles.menuSteps} />}
  </div>;

  return <section aria-labelledby="install-app-title" {...stylex.props(styles.card, xstyle)}>
    <img src="/pwa-192x192.png" alt="" width="48" height="48" {...stylex.props(styles.appIcon)} />
    <div {...stylex.props(styles.content)}>
      <h2 id="install-app-title" {...stylex.props(styles.title)}>{t('install.title')}</h2>
      <p {...stylex.props(styles.description)}>{t('install.description')}</p>
      <div {...stylex.props(styles.afterContent)}>{action}</div>
      {showSteps && <IosSteps xstyle={styles.afterContent} />}
    </div>
    <Button type="button" variant="ghost" size="icon" aria-label={t('install.dismiss')}
      onClick={() => { writePreference(PREFERENCE_KEYS.installHint, 'dismissed'); setDismissed(true); }}>
      <X aria-hidden="true" />
    </Button>
  </section>;
}
