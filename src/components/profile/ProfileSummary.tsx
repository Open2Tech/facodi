import { useTranslation } from 'react-i18next';
import { CalendarDays, Clock, KeyRound, Mail, MailCheck, MailWarning, ShieldCheck, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/features/auth/useAuth';
import { displayName, initials, signInProviders } from '@/components/profile/accountFacts';

export function ProfileSummary() {
  const { t, i18n } = useTranslation();
  const { user, role } = useAuth();
  const name = displayName(user);
  const date = (value?: string | null, time = false) => value
    ? new Intl.DateTimeFormat(i18n.language, time ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'long' }).format(new Date(value))
    : '';
  const providers = signInProviders(user).map(provider => t(`profile.provider.${provider}`, { defaultValue: provider }));
  const facts: { icon: LucideIcon; label: string; value: string }[] = [
    { icon: ShieldCheck, label: t('dashboard.role'), value: t(`roles.${role}`) },
    { icon: user?.email_confirmed_at ? MailCheck : Mail, label: t('auth.email'), value: t(user?.email_confirmed_at ? 'profile.emailConfirmed' : 'profile.emailPending') },
    ...(user?.new_email ? [{ icon: MailWarning, label: t('profile.newEmail'), value: user.new_email }] : []),
    ...(providers.length ? [{ icon: KeyRound, label: t('profile.signInMethod'), value: providers.join(', ') }] : []),
    ...(user?.created_at ? [{ icon: CalendarDays, label: t('profile.memberSince'), value: date(user.created_at) }] : []),
    ...(user?.last_sign_in_at ? [{ icon: Clock, label: t('profile.lastSignIn'), value: date(user.last_sign_in_at, true) }] : []),
  ];
  return <aside aria-labelledby="profile-summary" className="border border-foreground border-t-4 border-t-primary bg-card">
    <div className="flex items-center gap-4 border-b border-input p-5">
      <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center border border-foreground bg-primary text-xl font-bold text-brand-ink">{initials(name) || '·'}</span>
      <div className="min-w-0">
        <h2 id="profile-summary" className="sr-only">{t('profile.summary')}</h2>
        <p className="[overflow-wrap:anywhere] font-semibold">{name}</p>
        {user?.email && name !== user.email && <p className="break-all text-sm text-muted-foreground">{user.email}</p>}
      </div>
    </div>
    <dl className="divide-y divide-input text-sm">
      {facts.map(({ icon: Icon, label, value }) => <div key={label} className="grid min-w-0 grid-cols-[1rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 px-4 py-3 sm:px-5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <dt className="min-w-0 text-muted-foreground [overflow-wrap:anywhere]">{label}</dt>
        <dd className="col-start-2 min-w-0 [overflow-wrap:anywhere] font-medium tabular-nums">{value}</dd>
      </div>)}
    </dl>

  </aside>;
}
