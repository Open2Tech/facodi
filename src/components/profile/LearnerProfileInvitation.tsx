import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLearnerProfile } from '@/features/profile/useLearnerProfile';
import { safeReturnPath } from '@/shared/lib/navigation';
import { Button } from '@/components/ui/button';

export function LearnerProfileInvitation({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const location = useLocation();
  const [dismissed, setDismissed] = useState(false);
  const profile = useLearnerProfile(userId);
  if (dismissed || !profile.isSuccess || profile.data || ['/my/profile', '/auth', '/login', '/editor', '/admin', '/privacy', '/terms', '/cookies', '/copyright', '/accessibility', '/legal'].some(path => location.pathname.startsWith(path))) return null;
  const next = safeReturnPath(location.pathname + location.search + location.hash);
  return <aside aria-label={t('learnerProfile.invitationTitle')} className="mb-6 flex flex-wrap items-center justify-between gap-4 border-l-4 border-brand-cyan bg-muted p-4">
    <div className="min-w-0 flex-1"><h2 className="font-semibold">{t('learnerProfile.invitationTitle')}</h2><p className="mt-1 text-sm text-muted-foreground">{t('learnerProfile.invitationDescription')}</p></div>
    <div className="flex flex-wrap gap-2">
      <Button asChild size="sm"><Link onClick={() => setDismissed(true)} to={'/my/profile?onboarding=1&next=' + encodeURIComponent(next)}>{t('learnerProfile.start')}</Link></Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setDismissed(true)}>{t('learnerProfile.skip')}</Button>
    </div>
  </aside>;
}
