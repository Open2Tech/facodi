import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/features/auth/useAuth';
import { useLearnerProfile, useLearnerProfileMutations } from '@/features/profile/useLearnerProfile';
import { LEARNER_IMPACT_COLLECTION_ENABLED, LEARNER_PROFILE_COLLECTION_ENABLED, blankLearnerProfile, learnerChoices, learnerProfileSchema, type LearnerProfileValues } from '@/entities/learner/learnerProfile';
import { toLearnerProfileValues } from '@/entities/learner/learnerProfile.api';
import { FormField } from '@/components/auth/FormField';
import { Button } from '@/components/ui/button';

const coreFields = ['learning_context', 'primary_goal', 'institution_type'] as const;
const impactFields = ['age_band', 'region_group', 'education_level', 'employment_status', 'digital_confidence'] as const;

export function LearnerProfileForm() {
  const { user } = useAuth();
  return user && !user.is_anonymous ? <LearnerProfileFields key={user.id} userId={user.id} /> : null;
}

function LearnerProfileFields({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const profile = useLearnerProfile(userId);
  const { save, remove, withdraw } = useLearnerProfileMutations(userId);
  const form = useForm<LearnerProfileValues>({ resolver: zodResolver(learnerProfileSchema), defaultValues: blankLearnerProfile });
  const { reset } = form;
  const [message, setMessage] = useState<'saved' | 'deleted' | 'withdrawn' | 'error' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isDirty = form.formState.isDirty;
  useEffect(() => { if (profile.isSuccess && !isDirty) reset(toLearnerProfileValues(profile.data)); }, [profile.isSuccess, profile.data, reset, isDirty]);
  const optIn = form.watch('impact_opt_in');
  const busy = save.isPending || remove.isPending || withdraw.isPending || form.formState.isSubmitting;
  const collectionEnabled = LEARNER_PROFILE_COLLECTION_ENABLED;
  const impactEnabled = collectionEnabled && LEARNER_IMPACT_COLLECTION_ENABLED;
  if (profile.isPending) return <p role="status">{t('common.working')}</p>;
  if (profile.isError) return <div className="space-y-2"><p role="alert">{t('learnerProfile.error')}</p><Button variant="outline" type="button" onClick={() => void profile.refetch()}>{t('learnerProfile.retry')}</Button></div>;

  if (!collectionEnabled && !profile.data) return <div className="space-y-2">
    <p className="text-sm text-muted-foreground">{t('learnerProfile.collectionPaused')} <Link to="/privacy#learner-impact" className="underline">{t('learnerProfile.privacy')}</Link>.</p>
    {message === 'deleted' && <p role="status">{t('learnerProfile.deleted')}</p>}
  </div>;

  const choice = (field: keyof typeof learnerChoices) => <FormField key={field} label={t('learnerProfile.fields.' + field)} error={form.formState.errors[field]?.message}>{props =>
    <select {...props} {...form.register(field)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground">
      <option value="">{t('learnerProfile.noAnswer')}</option>
      {learnerChoices[field].map(value => <option key={value} value={value}>{t('learnerProfile.options.' + field + '.' + value)}</option>)}
    </select>
  }</FormField>;

  return <form className="space-y-6" onSubmit={form.handleSubmit(async values => {
    if (!collectionEnabled) return;
    setMessage(null);
    try { const result = await save.mutateAsync(values); reset(toLearnerProfileValues(result)); setMessage('saved'); }
    catch { setMessage('error'); }
  })}>
    {!collectionEnabled && <p className="text-sm text-muted-foreground">{t('learnerProfile.collectionPaused')} <Link to="/privacy#learner-impact" className="underline">{t('learnerProfile.privacy')}</Link>.</p>}
    <fieldset disabled={busy || !collectionEnabled} className="space-y-5">
      <legend className="sr-only">{t('learnerProfile.title')}</legend>
      <p className="text-sm text-muted-foreground">{t('learnerProfile.coreNotice')} <Link to="/privacy#learner-impact" className="underline">{t('learnerProfile.privacy')}</Link>.</p>
      {coreFields.map(choice)}
    </fieldset>
    {collectionEnabled && !impactEnabled && <p className="border-t border-input pt-5 text-sm text-muted-foreground">{t('learnerProfile.impactPaused')}</p>}
    {(impactEnabled || profile.data?.impact_opt_in) && <fieldset disabled={busy || !impactEnabled} className="space-y-4 border-t border-input pt-5">
      <legend className="text-base font-semibold">{t('learnerProfile.impactTitle')}</legend>
      <p className="text-sm text-muted-foreground">{t('learnerProfile.impactDescription')} <Link to="/privacy#learner-impact" className="underline">{t('learnerProfile.privacy')}</Link>.</p>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" {...form.register('impact_opt_in')} />{t('learnerProfile.consent')}</label>
      {optIn && <>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" {...form.register('adult_attested')} />{t('learnerProfile.adult')}</label>
        {form.formState.errors.adult_attested && <p role="alert" className="text-sm text-destructive">{t('learnerProfile.adultRequired')}</p>}
        {form.watch('adult_attested') && impactFields.map(choice)}
      </>}
      <p className="text-sm text-muted-foreground">{t('learnerProfile.withdraw')}</p>
    </fieldset>}
    {message && <p role={message === 'error' ? 'alert' : 'status'} className={message === 'error' ? 'text-sm text-destructive' : 'text-sm'}>{t('learnerProfile.' + message)}</p>}
    <div className="flex flex-wrap gap-3">
      {collectionEnabled && <Button disabled={busy || !form.formState.isDirty}>{t(busy ? 'common.working' : 'common.save')}</Button>}
      {collectionEnabled && form.formState.isDirty && <Button type="button" variant="outline" disabled={busy} onClick={() => { reset(toLearnerProfileValues(profile.data)); setMessage(null); }}>{t('common.cancel')}</Button>}
      {!impactEnabled && profile.data?.impact_opt_in && <Button type="button" variant="outline" disabled={busy} onClick={async () => {
        setMessage(null);
        try { const result = await withdraw.mutateAsync(); reset(toLearnerProfileValues(result)); setMessage('withdrawn'); }
        catch { setMessage('error'); }
      }}>{t('learnerProfile.withdrawAction')}</Button>}
      {profile.data && <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmDelete(true)}>{t('learnerProfile.delete')}</Button>}
    </div>
    {confirmDelete && <div role="group" aria-label={t('learnerProfile.deleteConfirm')} className="space-y-3 border border-input p-4">
      <p>{t('learnerProfile.deleteConfirm')}</p>
      <div className="flex gap-2">
        <Button type="button" variant="destructive" disabled={busy} onClick={async () => {
          try { await remove.mutateAsync(); reset(blankLearnerProfile); setMessage('deleted'); setConfirmDelete(false); }
          catch { setMessage('error'); }
        }}>{t('learnerProfile.delete')}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button>
      </div>
    </div>}
  </form>;
}
