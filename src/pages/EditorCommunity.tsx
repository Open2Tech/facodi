import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ExternalLink, HeartHandshake, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { listPendingParticipationRequests, reviewParticipationRequest, type ParticipationDecision } from '@/entities/community/community.api';
import { communityKeys } from '@/entities/community/community.keys';
import { safeExternalUrl } from '@/shared/lib/navigation';
import { learningActionClass } from '@/components/layout/learningActionClass';
import { Button } from '@/components/ui/button';
import { PageState } from '@/components/layout/PageState';
import { Textarea } from '@/components/ui/textarea';

type Decision = ParticipationDecision;

export default function EditorCommunity() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [note, setNote] = useState('');
  const [decision, setDecision] = useState<{ id: string; action: Decision } | null>(null);
  const requests = useQuery({
    queryKey: communityKeys.editorPending(),
    queryFn: listPendingParticipationRequests,
  });
  const selected = requests.data?.find(item => item.id === selectedId)
    ?? requests.data?.[0];
  const moderation = useMutation({
    mutationFn: async ({ id, action, explanation }: { id: string; action: Decision; explanation: string }) => {
      const data = await reviewParticipationRequest(id, action, explanation);
      if (!data || data.length !== 1) throw new Error(t('communityJoin.reviewNotApplied'));
    },
    onSuccess: async () => {
      setDecision(null);
      setSelectedId('');
      setNote('');
      await client.invalidateQueries({ queryKey: communityKeys.participation() });
      toast.success(t('communityJoin.reviewSaved'));
    },
  });
  const source = safeExternalUrl(selected?.portfolio_url ?? null);
  return <article>
    <Link to="/editor" className={learningActionClass('link', 'mb-6')}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('communityJoin.backEditor')}
    </Link>
    <header className="mb-10 border-b border-foreground pb-9">
      <div className="mb-5 grid h-12 w-12 place-items-center border border-foreground bg-brand-mint text-ink">
        <HeartHandshake className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="min-w-0 text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{t('communityJoin.reviewTitle')}</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
        {t('communityJoin.reviewDescription')}
      </p>
    </header>
    {requests.isPending && <PageState loading compact />}
    {requests.error && <PageState level="h2" title={t('common.error')} description={requests.error.message} retry={() => void requests.refetch()} />}
    {!requests.isPending && !requests.error && !requests.data?.length &&
      <p className="text-sm text-muted-foreground">{t('communityJoin.reviewEmpty')}</p>}
    {!requests.error && !!requests.data?.length && <div className="grid gap-8 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
      <aside>
        <h2 className="mb-4 font-mono text-xs uppercase tracking-widest">
          {t('communityJoin.queueCount',{count:requests.data.length})}
        </h2>
        <ul className="divide-y divide-input border-y border-input">
          {requests.data.map(item => <li key={item.id}>
            <button type="button" disabled={moderation.isPending || !!decision} className={`min-h-11 w-full px-4 py-4 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-60 ${selected?.id===item.id?'bg-muted':''}`}
              aria-pressed={selected?.id===item.id}
              onClick={() => { setSelectedId(item.id);setDecision(null);setNote(''); }}>
              <span className="block font-semibold">{t(`communityJoin.interests.${item.interest}`)}</span>
              <span className="mt-1 block font-mono text-xs text-muted-foreground">
                {new Date(item.created_at).toLocaleDateString()}
              </span>
            </button>
          </li>)}
        </ul>
      </aside>
      {selected && <section className="min-w-0 space-y-5" aria-busy={moderation.isPending}>
        <div>
          <p className="font-mono text-xs uppercase text-muted-foreground">
            {t('communityJoin.interest')} / {selected.id.slice(0,8)}
          </p>
          <h2 className="mt-2 text-2xl font-semibold">{t(`communityJoin.interests.${selected.interest}`)}</h2>
        </div>
        <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{selected.motivation}</p>
        {source && <a href={source} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4">
          {t('communityJoin.portfolio')}<ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>}
        <p className="flex gap-2 border-l-4 border-input pl-4 text-sm leading-relaxed text-muted-foreground">
          <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          {t('communityJoin.reviewPrivacy')}
        </p>
        <label className="block space-y-2 text-sm font-semibold">
          <span>{t('communityJoin.reviewNote')}</span>
          <Textarea maxLength={1200} rows={4} value={note} disabled={moderation.isPending}
            onChange={event => setNote(event.target.value)} />
        </label>
        {moderation.error && <p role="alert" className="text-sm text-destructive">{moderation.error.message}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" className={learningActionClass('secondary')} disabled={moderation.isPending}
            onClick={() => setDecision({ id: selected.id, action: 'rejected' })}>{t('communityJoin.reject')}</Button>
          <Button type="button" className={learningActionClass()} disabled={moderation.isPending || !!decision}
            onClick={() => setDecision({ id: selected.id, action: 'accepted' })}>{t('communityJoin.accept')}</Button>
        </div>
        {decision && selected.id !== decision.id && <p role="alert" className="text-sm text-destructive">{t('common.error')}</p>}
        {decision && <div className="space-y-4 border border-input bg-muted/30 p-5">
          <p className="text-sm font-semibold">{t('communityJoin.confirmReview')}</p>
          <p className="text-sm text-muted-foreground">
            {decision.action==='accepted' ? t('communityJoin.acceptNote') : t('communityJoin.rejectNote')}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" disabled={moderation.isPending || selected.id !== decision.id} className={learningActionClass()}
              onClick={() => { if (!moderation.isPending && selected.id === decision.id && !requests.isError) moderation.mutate({id:decision.id,action:decision.action,explanation:note}); }}>
              {t('common.confirm')}
            </Button>
            <Button type="button" variant="outline" className={learningActionClass('secondary')} disabled={moderation.isPending}
              onClick={() => setDecision(null)}>{t('common.cancel')}</Button>
          </div>
        </div>}
      </section>}
    </div>}
  </article>;
}
