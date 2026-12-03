import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ShieldCheck, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import {
  listApprovedProjectCredits, listProjectCreditCandidates, reviewProjectCredit, revokeProjectCredit,
} from '@/entities/project/project.api';
import { projectKeys } from '@/entities/project/project.keys';
import { learningActionClass } from '@/components/layout/learningActionClass';
import { formSelectClass } from '@/components/auth/formSelectClass';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { PageState } from '@/components/layout/PageState';

type Candidate = {
  id: string;
  slug: string;
  display_name: string;
  role_label: string;
  headline: string;
  description: string;
};

const queueKey = projectKeys.creditCandidates();
const listCandidates = (): Promise<Candidate[]> => listProjectCreditCandidates();

function CreditForm({ candidate, onReviewed, onBusyChange }: { candidate: Candidate; onReviewed: () => void; onBusyChange: (busy: boolean) => void }) {
  const { t } = useTranslation();
  const [roleLabel,setRoleLabel] = useState(candidate.role_label.replace(/\s*[·—-]\s*a confirmar$/i,''));
  const [headline,setHeadline] = useState('');
  const [description,setDescription] = useState('');
  const [publicSource,setPublicSource] = useState('');
  const [consentBasis,setConsentBasis] = useState('direct_written_confirmation');
  const [note,setNote] = useState('');
  const [ack,setAck] = useState(false);
  const mutation = useMutation({
    mutationFn: async () => {
      if (!ack) throw new Error(t('projectCredits.ackRequired'));
      await reviewProjectCredit({
        p_profile_id: candidate.id,
        p_role_label: roleLabel.trim(),
        p_headline: headline.trim(),
        p_description: description.trim(),
        p_public_source_url: publicSource.trim(),
        p_consent_basis: consentBasis,
        p_review_note: note.trim(),
      });
    },
    onSuccess: () => { toast.success(t('projectCredits.saved')); onReviewed(); },
  });

  const submitting = useRef(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ack || mutation.isPending || submitting.current) return;
    submitting.current = true; onBusyChange(true);
    try { await mutation.mutateAsync(); }
    catch { /* Mutation error remains visible in the form. */ }
    finally { submitting.current = false; onBusyChange(false); }
  };
  return <form onSubmit={submit} aria-busy={mutation.isPending} className="min-w-0 space-y-5 border border-input p-4 sm:p-8">
    <div>
      <p className="font-mono text-xs uppercase text-muted-foreground">{candidate.slug}</p>
      <h2 className="mt-2 text-2xl font-semibold [overflow-wrap:anywhere]">{candidate.display_name}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{t('projectCredits.unverified')}</p>
    </div>
    <fieldset disabled={mutation.isPending} className="min-w-0 space-y-5">
    <label className="block space-y-2 text-sm font-medium">
      <span>{t('projectCredits.role')}</span>
      <Input required minLength={3} maxLength={150} value={roleLabel} onChange={e => setRoleLabel(e.target.value)} />
    </label>
    <label className="block space-y-2 text-sm font-medium">
      <span>{t('projectCredits.headline')}</span>
      <Input required minLength={10} maxLength={320} value={headline} onChange={e => setHeadline(e.target.value)} />
    </label>
    <label className="block space-y-2 text-sm font-medium">
      <span>{t('projectCredits.description')}</span>
      <Textarea required minLength={20} maxLength={1800} rows={4}
        value={description} onChange={e => setDescription(e.target.value)} />
    </label>
    <label className="block space-y-2 text-sm font-medium">
      <span>{t('projectCredits.publicSource')}</span>
      <Input type="url" required pattern="https://.*" maxLength={1000}
        placeholder="https://..." value={publicSource} onChange={e => setPublicSource(e.target.value)} />
      <span className="block text-xs font-normal text-muted-foreground">{t('projectCredits.sourceHint')}</span>
    </label>
    <label className="block space-y-2 text-sm font-medium">
      <span>{t('projectCredits.consent')}</span>
      <select className={formSelectClass}
        value={consentBasis} onChange={e => setConsentBasis(e.target.value)} required>
        <option value="direct_written_confirmation">{t('projectCredits.written')}</option>
        <option value="public_self_identification">{t('projectCredits.publicIdentification')}</option>
      </select>
    </label>
    <label className="block space-y-2 text-sm font-medium">
      <span>{t('projectCredits.reviewNote')}</span>
      <Textarea required minLength={20} maxLength={500} rows={3}
        value={note} onChange={e => setNote(e.target.value)}
        placeholder={t('projectCredits.reviewNoteHint')} />
      <span className="block text-xs font-normal text-muted-foreground">{t('projectCredits.privateNote')}</span>
    </label>
    <label className="flex items-start gap-3 border border-input bg-muted/40 p-4 text-sm">
      <input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)}
        className="mt-1 h-4 w-4 shrink-0" required />
      <span>{t('projectCredits.ack')}</span>
    </label>
    </fieldset>
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
    <Button type="submit" className={learningActionClass()} disabled={mutation.isPending || !ack}>
      <ShieldCheck className="h-4 w-4" />
      {mutation.isPending ? t('projectCredits.saving') : t('projectCredits.publish')}
    </Button>
  </form>;
}


type ApprovedContributor = { id: string; display_name: string; role_label: string };

function PublishedCredits() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [withdrawId, setWithdrawId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const query = useQuery({
    queryKey: projectKeys.approvedCredits(),
    queryFn: (): Promise<ApprovedContributor[]> => listApprovedProjectCredits(),
  });
  const withdrawing = useRef(false);
  const revoke = useMutation({
    mutationFn: async (profileId: string) => {
      if (!acknowledged || reason.trim().length < 25) {
        throw new Error(t('projectCredits.withdrawValidation'));
      }
      await revokeProjectCredit(profileId, reason.trim());
    },
    onSuccess: async () => {
      setWithdrawId(null);
      setReason('');
      setAcknowledged(false);
      await Promise.all([
        client.invalidateQueries({ queryKey: projectKeys.approvedCredits() }),
        client.invalidateQueries({ queryKey: projectKeys.publicDirectory() }),
      ]);
      toast.success(t('projectCredits.withdrawSuccess'));
    },
  });
  return <section className="mt-12 border-t border-input pt-9" aria-labelledby="approved-credits-title">
    <h2 id="approved-credits-title" className="text-2xl font-semibold">{t('projectCredits.approvedTitle')}</h2>
    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
      {t('projectCredits.approvedDescription')}
    </p>
    {query.isPending && <p role="status" className="mt-5 text-sm text-muted-foreground">{t('projectCredits.loadingApproved')}</p>}
    {query.error && <PageState level="h3" compact title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} />}
    {!query.isPending && !query.error && !query.data?.length && <p className="mt-5 text-sm text-muted-foreground">
      {t('projectCredits.noneApproved')}
    </p>}
    {query.isSuccess && !!query.data?.length && <ul className="mt-6 divide-y divide-input border-y border-input">
      {query.data.map(profile => <li key={profile.id} className="py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 [overflow-wrap:anywhere]"><p className="font-semibold">{profile.display_name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{profile.role_label}</p></div>
          <Button type="button" variant="outline" className={learningActionClass('secondary')} disabled={revoke.isPending}
            onClick={() => { setWithdrawId(profile.id === withdrawId ? null : profile.id);
              setReason(''); setAcknowledged(false); revoke.reset(); }}>
            {t('projectCredits.withdrawAction')}
          </Button>
        </div>
        {withdrawId === profile.id && <form className="mt-5 min-w-0 max-w-2xl space-y-4 border border-input p-4 sm:p-5" aria-busy={revoke.isPending}
          onSubmit={async event => { event.preventDefault(); if (withdrawing.current || revoke.isPending || !query.isSuccess || !query.data.some(row => row.id === profile.id) || !acknowledged || reason.trim().length < 25) return; withdrawing.current = true; try { await revoke.mutateAsync(profile.id); } catch { /* Display mutation error. */ } finally { withdrawing.current = false; } }}>
          <p className="text-sm font-semibold">{t('projectCredits.withdrawConfirm')}</p>
          <label className="block space-y-2 text-sm font-medium">
            <span>{t('projectCredits.withdrawReason')}</span>
            <Textarea readOnly={revoke.isPending} required minLength={25} maxLength={600} rows={3}
              value={reason} onChange={event => setReason(event.target.value)}
              placeholder={t('projectCredits.withdrawReasonHint')} />
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4 shrink-0"
              disabled={revoke.isPending} checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} required />
            <span>{t('projectCredits.withdrawAcknowledge')}</span>
          </label>
          {revoke.error && <p role="alert" className="text-sm text-destructive">{revoke.error.message}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" className={learningActionClass()} disabled={revoke.isPending || !acknowledged || reason.trim().length < 25}>
              {revoke.isPending ? t('projectCredits.saving') : t('projectCredits.withdrawConfirmButton')}
            </Button>
            <Button type="button" variant="outline" className={learningActionClass('secondary')} disabled={revoke.isPending}
              onClick={() => { setWithdrawId(null); setReason(''); setAcknowledged(false); }}>
              {t('common.cancel')}
            </Button>
          </div>
        </form>}
      </li>)}
    </ul>}
  </section>;
}

export default function EditorProjectCredits() {
  const { t } = useTranslation();
  const [selectedId,setSelectedId] = useState('');
  const [creditBusy,setCreditBusy] = useState(false);
  const client = useQueryClient();
  const queue = useQuery({ queryKey: queueKey, queryFn: listCandidates });
  const selected = queue.data?.find(c => c.id === selectedId) ?? queue.data?.[0];

  return <article>
    <Link to="/editor" className={learningActionClass('link', 'mb-6')}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('projectCredits.back')}
    </Link>
    <header className="mb-10 grid gap-5 border-b border-foreground pb-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">FACODI / CREDITS</p>
        <h1 className="mt-3 flex min-w-0 items-center gap-3 text-3xl font-semibold [overflow-wrap:anywhere] sm:text-4xl">
          <UsersRound className="h-8 w-8 shrink-0" aria-hidden="true" />{t('projectCredits.title')}
        </h1>
        <p className="mt-4 max-w-prose text-muted-foreground">{t('projectCredits.lead')}</p>
      </div>
      <span className="font-mono text-sm">{t('projectCredits.count', { count: queue.data?.length ?? 0 })}</span>
    </header>
    {queue.isPending ? <PageState loading /> : queue.error
      ? <PageState level="h2" title={t('common.error')} description={queue.error.message} retry={() => void queue.refetch()} />
      : !queue.data?.length ? <PageState level="h2" title={t('projectCredits.empty')} description={t('projectCredits.emptyDescription')} />
      : <div className="grid gap-8 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
          <nav aria-label={t('projectCredits.pending')}>
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest">{t('projectCredits.pending')}</p>
            <ul className="divide-y divide-input border-y border-input">
              {queue.data.map(c => <li key={c.id}>
                <button type="button" disabled={creditBusy} className="w-full min-h-11 px-3 py-4 text-left text-sm [overflow-wrap:anywhere] hover:bg-muted aria-pressed:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-60"
                  aria-pressed={selected?.id === c.id}
                  onClick={() => setSelectedId(c.id)}>
                  <span className="block font-semibold">{c.display_name}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{t('projectCredits.draft')}</span>
                </button>
              </li>)}
            </ul>
          </nav>
          {selected && <CreditForm key={selected.id} candidate={selected} onBusyChange={setCreditBusy}
            onReviewed={() => { setSelectedId(''); void client.invalidateQueries({queryKey:queueKey});
              void client.invalidateQueries({queryKey:projectKeys.publicDirectory()}); }} />}
        </div>}
    <PublishedCredits />
    <p className="mt-8 border-t border-input pt-5 text-sm text-muted-foreground">{t('projectCredits.footer')}</p>
  </article>;
}
