import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpRight, GripVertical, RotateCcw, Save } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { Json } from '@/integrations/supabase/types';
import { getEditorialSequenceOrder, reorderEditorialSequence } from '@/entities/sequence/sequence.api';
import { useSequences } from '@/features/sequences/useSequences';
import { sequenceKeys } from '@/entities/sequence/sequence.keys';
import { changedPositions, moveVideo, matchesOrderConfirmation, type OrderConfirmation } from '@/entities/sequence/sequence-order';
import { youtubeThumbnail } from '@/entities/sequence/sequence';
import { learningActionClass } from '@/components/layout/learningActionClass';
import { PageState } from '@/components/layout/PageState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type Lesson = { videoId: string; title: string; youtubeId: string; channel: string | null; position: number };
type Snapshot = { id: string; slug: string; title: string; revision: number; items: Lesson[] };

function parseSnapshot(raw: Json): Snapshot | null {
  if (raw === null) return null;
  if (!raw || Array.isArray(raw) || typeof raw !== 'object') throw new Error('invalid_sequence_snapshot');
  if (typeof raw.id !== 'string' || typeof raw.slug !== 'string' ||
      typeof raw.title !== 'string' || typeof raw.revision !== 'number' ||
      !Number.isInteger(raw.revision) || !Array.isArray(raw.items)) throw new Error('invalid_sequence_snapshot');
  const items = raw.items.map(entry => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
        typeof entry.videoId !== 'string' || typeof entry.title !== 'string' ||
        typeof entry.youtubeId !== 'string' || typeof entry.position !== 'number') throw new Error('invalid_sequence_item');
    return {
      videoId: entry.videoId, title: entry.title, youtubeId: entry.youtubeId,
      position: entry.position, channel: typeof entry.channel === 'string' ? entry.channel : null,
    };
  });
  return { id: raw.id, slug: raw.slug, title: raw.title, revision: raw.revision, items };
}

async function getOrder(slug: string, signal?: AbortSignal) {
  return parseSnapshot(await getEditorialSequenceOrder(slug, signal));
}

function OrderEditor({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const snapshot = useQuery({
    queryKey: sequenceKeys.editorOrder(slug),
    queryFn: ({ signal }) => getOrder(slug, signal),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const [draft, setDraft] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<OrderConfirmation | null>(null);
  useEffect(() => {
    setDraft(snapshot.data?.items.map(item => item.videoId) ?? []);
  }, [snapshot.data]);

  // Keep order-derived maps stable between renders while refreshing on a new snapshot.
  const current = useMemo(() => snapshot.data?.items ?? [], [snapshot.data?.items]);
  const original = useMemo(() => current.map(item => item.videoId), [current]);
  const lessonById = useMemo(() => new Map(current.map(item => [item.videoId, item])), [current]);
  const originalPosition = useMemo(() => new Map(original.map((id, i) => [id, i + 1])), [original]);
  const dirty = draft.length === original.length && draft.some((id, index) => id !== original[index]);
  const movedCount = changedPositions(original, draft);
  const proposal = snapshot.data ? { id: snapshot.data.id, revision: snapshot.data.revision, original, proposed: draft } : null;
  const confirmationCurrent = !!confirm && !!proposal && !snapshot.isError && !snapshot.isFetching && matchesOrderConfirmation(confirm, proposal);

  const mutation = useMutation({
    mutationFn: async (accepted: OrderConfirmation) => {
      if (!dirty || !proposal || snapshot.isError || snapshot.isFetching || !matchesOrderConfirmation(accepted, proposal)) throw new Error('order_conflict');
      return reorderEditorialSequence(accepted.id, accepted.revision, [...accepted.original], [...accepted.proposed]);
    },
    onSuccess: async () => {
      setConfirm(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: sequenceKeys.editorOrder(slug) }),
        queryClient.invalidateQueries({ queryKey: sequenceKeys.detail(slug) }),
        queryClient.invalidateQueries({ queryKey: sequenceKeys.list(null) }),
      ]);
      toast.success(t('editorSequenceOrder.saved'));
    },
  });
  const conflict = mutation.error && /order_conflict|sequence_membership_changed|40001/i.test(mutation.error.message);
  const busy = mutation.isPending;

  if (snapshot.isPending) return <PageState loading />;
  if (snapshot.error) return <PageState level="h2" title={t('common.error')} description={snapshot.error.message} retry={() => void snapshot.refetch()} />;
  if (!snapshot.data) return <PageState level="h2" title={t('common.notFound')} description={t('editorSequenceOrder.notFound')} />;
  const source = snapshot.data;

  return <section aria-label={source.title} className="min-w-0">
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-2xl font-semibold [overflow-wrap:anywhere]">{source.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t('editorSequenceOrder.lessonCount', { count: current.length })} · {t('editorSequenceOrder.revision', { count: source.revision })}
        </p>
      </div>
      <Link to={`/sequences/${encodeURIComponent(source.slug)}`} target="_blank" rel="noopener noreferrer"
        className={learningActionClass('link')}>
        {t('editorSequenceOrder.viewPublic')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
    <p className="mb-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t('editorSequenceOrder.instructions')}</p>
    {mutation.error && <div role="alert" className="mb-4 border border-destructive p-4 text-sm">
      <p className="font-medium">{conflict ? t('editorSequenceOrder.conflict') : mutation.error.message}</p>
      {conflict && <Button className="mt-3" variant="outline" size="sm" onClick={() => {
        mutation.reset();
        void snapshot.refetch();
      }}>{t('editorSequenceOrder.reload')}</Button>}
    </div>}
    <ol aria-label={t('editorSequenceOrder.proposedOrder')} className="divide-y divide-input border-y border-input">
      {draft.map((id, index) => {
        const item = lessonById.get(id);
        if (!item) return null;
        const originalIndex = originalPosition.get(id) ?? index + 1;
        const image = youtubeThumbnail(item.youtubeId);
        return <li key={id} draggable={!busy && !confirm} onDragStart={event => {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', id);
        }} onDragOver={event => { if (!busy && !confirm) event.preventDefault(); }}
          onDrop={event => {
            event.preventDefault();
            if (busy || confirm) return;
            const incoming = event.dataTransfer.getData('text/plain');
            if (draft.includes(incoming)) setDraft(old => moveVideo(old, incoming, id));
          }}
          className="flex min-w-0 flex-wrap items-center gap-3 px-2 py-3 transition-colors motion-reduce:transition-none hover:bg-muted/50 sm:flex-nowrap">
          <GripVertical aria-hidden="true" className="hidden h-5 w-5 shrink-0 cursor-grab text-muted-foreground sm:block" />
          <span className="w-8 shrink-0 text-right font-mono text-sm tabular-nums">{String(index + 1).padStart(2, '0')}</span>
          {image && <img src={image} alt="" loading="lazy" decoding="async"
            className="hidden aspect-video w-20 shrink-0 bg-muted object-cover sm:block" />}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium [overflow-wrap:anywhere]">{item.title}</p>
            <p className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
              {item.channel ?? t('editorSequenceOrder.unknownChannel')}
              {originalIndex !== index + 1 && <span className="ml-2 font-mono">
                {t('editorSequenceOrder.movedFrom', { position: originalIndex })}
              </span>}
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button aria-label={t('editorSequenceOrder.moveUp', { title: item.title })} variant="outline"
              size="icon" className="h-11 w-11" disabled={busy || !!confirm || index === 0}
              onClick={() => setDraft(old => moveVideo(old, id, old[index - 1]))}>
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button aria-label={t('editorSequenceOrder.moveDown', { title: item.title })} variant="outline"
              size="icon" className="h-11 w-11" disabled={busy || !!confirm || index === draft.length - 1}
              onClick={() => setDraft(old => moveVideo(old, id, old[index + 1]))}>
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </li>;
      })}
    </ol>
    {dirty && <section className="mt-6 border border-input p-4" aria-labelledby="editor-sequence-preview">
      <h3 id="editor-sequence-preview" className="font-semibold">{t('editorSequenceOrder.preview')}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{t('editorSequenceOrder.changedCount', { count: movedCount })}</p>
      <ul className="mt-3 max-h-48 divide-y divide-input overflow-y-auto">
        {draft.map((id, index) => {
          const from = originalPosition.get(id);
          return from === index + 1 ? null : <li key={id} className="flex items-start gap-3 py-2 text-sm">
            <span className="w-24 shrink-0 font-mono tabular-nums">{from} → {index + 1}</span>
            <span className="min-w-0 [overflow-wrap:anywhere]">{lessonById.get(id)?.title}</span>
          </li>;
        })}
      </ul>
    </section>}
    <div className="mt-6 flex flex-wrap gap-3">
      <Button className={learningActionClass()} onClick={() => { if (!proposal || snapshot.isFetching) return; mutation.reset(); setConfirm({ ...proposal, original: [...original], proposed: [...draft] }); }} disabled={!dirty || busy || snapshot.isFetching}>
        <Save className="h-4 w-4" aria-hidden="true" />{t('editorSequenceOrder.save')}
      </Button>
      <Button variant="outline" className={learningActionClass('secondary')} disabled={!dirty || busy || !!confirm}
        onClick={() => { setDraft(original); mutation.reset(); }}>
        <RotateCcw className="h-4 w-4" aria-hidden="true" />{t('editorSequenceOrder.discard')}
      </Button>
    </div>
    <AlertDialog open={!!confirm} onOpenChange={open => { if (!open && !busy) setConfirm(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('editorSequenceOrder.confirmTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('editorSequenceOrder.confirmDescription', { count: movedCount })}</AlertDialogDescription>
        </AlertDialogHeader>
        {confirm && !confirmationCurrent && <p role="alert" className="text-sm text-destructive">{t('editorSequenceOrder.conflict')}</p>}
        {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction disabled={busy || !dirty || !confirmationCurrent} onClick={event => {
            event.preventDefault();
            if (confirm && confirmationCurrent && !busy) mutation.mutate(confirm);
          }}>{busy ? t('common.working') : t('common.confirm')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}

export default function EditorSequenceOrder() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const sequences = useSequences();
  const [search, setSearch] = useState('');
  const all = sequences.data ?? [];
  const chosen = params.get('slug') || all[0]?.slug || '';
  const filtered = all.filter(item => (item.title + ' ' + item.slug + ' ' + item.unitCodes.join(' '))
    .toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  return <article>
    <Link to="/editor" className={learningActionClass('link', 'mb-6')}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('editorSequenceOrder.back')}
    </Link>
    <header className="mb-8 max-w-3xl">
      <h1 className="min-w-0 text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{t('editorSequenceOrder.title')}</h1>
      <p className="mt-4 text-muted-foreground">{t('editorSequenceOrder.description')}</p>
    </header>
    {sequences.isPending ? <PageState loading /> : sequences.error
      ? <PageState level="h2" title={t('common.error')} description={sequences.error.message} retry={() => void sequences.refetch()} />
      : all.length === 0 ? <PageState level="h2" title={t('editorSequenceOrder.empty')} />
      : <>
        <div className="mb-8 grid max-w-3xl gap-3">
          <label className="block space-y-2 text-sm font-medium">
            <span>{t('editorSequenceOrder.search')}</span>
            <Input className="min-h-11" value={search} onChange={event => setSearch(event.target.value)}
              placeholder={t('editorSequenceOrder.searchPlaceholder')} />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            <span>{t('editorSequenceOrder.chooseSequence')}</span>
            <select value={chosen} onChange={event => {
              setParams({ slug: event.target.value }, { replace: true });
              setSearch('');
            }} className="h-11 w-full min-w-0 max-w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {!filtered.some(item => item.slug === chosen) && <option value={chosen}>
                {all.find(item => item.slug === chosen)?.title ?? chosen}
              </option>}
              {filtered.map(item => <option key={item.id} value={item.slug}>
                {item.title} ({item.itemCount})
              </option>)}
            </select>
          </label>
        </div>
        <OrderEditor key={chosen} slug={chosen} />
      </>}
  </article>;
}
