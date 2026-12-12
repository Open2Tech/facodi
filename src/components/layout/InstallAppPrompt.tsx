import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PREFERENCE_KEYS, readPreference, writePreference } from '@/shared/lib/preferenceStorage';
import { promptInstall, useInstallMode } from '@/shared/lib/pwa';
import { cn } from '@/lib/utils';

function IosSteps({ className }: { className?: string }) {
  const { t } = useTranslation();
  return <ol className={cn('space-y-2 text-sm', className)}>
    <li className="flex items-center gap-2"><Share className="size-4 shrink-0" aria-hidden="true" />{t('install.iosShare')}</li>
    <li className="flex items-center gap-2"><SquarePlus className="size-4 shrink-0" aria-hidden="true" />{t('install.iosAdd')}</li>
  </ol>;
}

/**
 * Offers installation only where the browser supports it and never as an interruption:
 * `menu` is a quiet row in the navigation sheet, `card` a dismissible note in the personal area.
 */
export function InstallAppPrompt({ variant, className }: { variant: 'menu' | 'card'; className?: string }) {
  const { t } = useTranslation();
  const mode = useInstallMode();
  const [dismissed, setDismissed] = useState(() => readPreference(PREFERENCE_KEYS.installHint) === 'dismissed');
  const [showSteps, setShowSteps] = useState(false);
  if (!mode || (variant === 'card' && dismissed)) return null;

  const install = () => mode === 'prompt' ? void promptInstall() : setShowSteps(value => !value);
  const action = <Button type="button" variant={variant === 'card' ? 'default' : 'outline'} className="min-h-11 justify-start" aria-expanded={mode === 'ios' ? showSteps : undefined} onClick={install}>
    <Download aria-hidden="true" />{t('install.action')}
  </Button>;

  if (variant === 'menu') return <div className="flex flex-col gap-3">
    {action}
    {showSteps && <IosSteps className="px-3" />}
  </div>;

  return <section aria-labelledby="install-app-title" className={cn('flex items-start gap-4 border border-foreground bg-card p-4 sm:p-5', className)}>
    <img src="/pwa-192x192.png" alt="" width="48" height="48" className="size-12 shrink-0 border border-foreground" />
    <div className="min-w-0 flex-1">
      <h2 id="install-app-title" className="font-semibold">{t('install.title')}</h2>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">{t('install.description')}</p>
      <div className="mt-3">{action}</div>
      {showSteps && <IosSteps className="mt-3" />}
    </div>
    <Button type="button" variant="ghost" size="icon" className="-mr-2 -mt-2 size-11 shrink-0" aria-label={t('install.dismiss')}
      onClick={() => { writePreference(PREFERENCE_KEYS.installHint, 'dismissed'); setDismissed(true); }}>
      <X aria-hidden="true" />
    </Button>
  </section>;
}
