import { ArrowUpRight, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DashboardSectionHeading } from './DashboardSectionHeading';
import { useAuth } from '@/features/auth/useAuth';
import { useLearnerProfile } from '@/features/profile/useLearnerProfile';
import { LEARNER_PROFILE_COLLECTION_ENABLED } from '@/entities/learner/learnerProfile';
import { learnerDiscoveryShortcuts } from '@/entities/learner/learnerDiscovery';

/** Do not fetch a profile for this purpose while the educational release is paused. */
export function LearnerDiscoveryOverview() {
  const { user } = useAuth();
  if (!LEARNER_PROFILE_COLLECTION_ENABLED || !user || user.is_anonymous) return null;
  return <LearnerDiscoveryForAccount key={user.id} userId={user.id} />;
}

function LearnerDiscoveryForAccount({ userId }: { userId: string }) {
  const profile = useLearnerProfile(userId);
  if (!profile.isSuccess || profile.isError) return null;
  return <LearnerDiscoveryView shortcuts={learnerDiscoveryShortcuts(profile.data)} />;
}

export function LearnerDiscoveryView({ shortcuts }: { shortcuts: ReturnType<typeof learnerDiscoveryShortcuts> }) {
  const { t } = useTranslation();
  if (!shortcuts.length) return null;
  return <section aria-labelledby="learner-discovery" className="mt-8">
    <DashboardSectionHeading id="learner-discovery" title={t('learnerDiscovery.title')} icon={Compass} accent="mint"
      aside={<Link to="/my/profile#learning" className="text-sm font-semibold underline underline-offset-4">{t('learnerDiscovery.edit')}</Link>} />
    <p className="mt-3 text-sm text-muted-foreground">{t('learnerDiscovery.description')}</p>
    <ul className="mt-4 grid gap-px border border-input bg-input sm:grid-cols-3">
      {shortcuts.map(({ key, href }) => <li key={key} className="min-w-0 bg-background">
        <Link to={href} className="group flex min-h-14 items-center justify-between gap-3 p-4 text-sm font-semibold hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
          <span className="min-w-0 break-words group-hover:underline group-hover:underline-offset-4">{t('learnerDiscovery.destinations.' + key)}</span>
          <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      </li>)}
    </ul>
  </section>;
}
