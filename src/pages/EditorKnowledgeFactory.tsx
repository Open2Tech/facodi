import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ClipboardCheck, ExternalLink, RefreshCcw, ShieldCheck } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '@/features/auth/useAuth';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { safeExternalUrl } from '@/shared/lib/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { PageState } from '@/components/layout/PageState';

const receiptSchema = z.object({
  receipt_id: z.string().uuid(), mission_id: z.number().int().positive(),
  status: z.enum(['received', 'reviewed', 'rejected', 'applied']),
  version: z.string().regex(/^[a-f0-9]{64}$/), created_at: z.string(),
  unit_title: z.string(), unit_code: z.string(), course_slug: z.string(),
  resource_title: z.string(), source_url: z.string().nullable(), language: z.string().nullable(),
  decision: z.string().nullable(), editorial_decision: z.string().nullable(),
  review_note: z.string().nullable(), syllabus_url: z.string().nullable(),
  order_id: z.string().nullable(), qc_ids: z.array(z.number()).nullable(),
  own_review: z.boolean(), authorized: z.boolean(), expires_at: z.string().nullable(),
  can_authorize: z.boolean(), distinct_reviewer: z.boolean(),
  can_reopen: z.boolean(), review_history_count: z.number().int().nonnegative(),
});
type Receipt = z.infer<typeof receiptSchema>;
type Decision = 'pass' | 'revision_required' | 'reject';

async function rpc(name: string, params: Record<string, unknown> = {}) {
  const client = supabase as unknown as { rpc: (method: string, args: Record<string, unknown>) =>
    Promise<{ data: unknown; error: { message: string } | null }> };
  const { data, error } = await client.rpc(name, params);
  if (error) throw new Error(error.message);
  return data;
}

function ReceiptCard({ item, refresh }: { item: Receipt; refresh: () => Promise<void> }) {
  const [decision, setDecision] = useState<Decision>('revision_required');
  const [note, setNote] = useState('');
  const [syllabus, setSyllabus] = useState('');
  const [order, setOrder] = useState('');
  const [qualityIds, setQualityIds] = useState('');
  const [attested, setAttested] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [message, setMessage] = useState('');
  const parsedIds = qualityIds.split(',').map(v => v.trim());
  const validIds = parsedIds.length === 4 && parsedIds.every(v => /^[1-9][0-9]{0,8}$/.test(v)) && new Set(parsedIds).size === 4;
  const validReview = note.trim().length >= 80 && note.trim().length <= 4000 &&
    (decision !== 'pass' || (attested && /^https:\/\/[^\s<>]{5,990}$/.test(syllabus.trim()) && /^[1-9][0-9]{0,8}$/.test(order.trim()) && validIds));
  const mutation = useMutation({
    mutationFn: async (action: 'review' | 'authorize' | 'revoke') => {
      const common = { p_receipt: item.receipt_id, p_version: item.version };
      if (action === 'review') return rpc('kf_record_curation_editorial_v1', {
        ...common, p_decision: decision, p_evidence: note.trim(),
        p_syllabus_url: decision === 'pass' ? syllabus.trim() : null,
        p_order_id: decision === 'pass' ? order.trim() : null,
        p_qc_ids: decision === 'pass' ? parsedIds.map(Number) : null,
        p_attested: decision === 'pass' && attested,
      });
      if (action === 'authorize') return rpc('kf_authorize_curation_editorial_v1', { ...common, p_confirm: confirm });
      return rpc('kf_revoke_curation_editorial_v1', common);
    },
    onSuccess: async (_, action) => {
      setMessage(action === 'authorize' ? 'Autorização registada. A fila ainda verifica os controlos nativos do Odoo.' :
        action === 'revoke' ? 'Autorização revogada.' : 'Revisão registada. Nenhum conteúdo foi publicado.');
      setConfirm(false); setAttested(false);
      await refresh();
    },
  });
  const source = safeExternalUrl(item.source_url);
  const syllabusLink = safeExternalUrl(item.syllabus_url);
  const labels = { received: 'Por rever', reviewed: 'Revisão concluída', rejected: 'Recusado', applied: 'Aplicado' };
  return <Card>
    <CardHeader className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{labels[item.status]}</Badge>
        {item.authorized && <Badge>Autorização ativa</Badge>}
        <span className="text-xs text-muted-foreground">Missão {item.mission_id} · UC {item.unit_code}</span>
      </div>
      <CardTitle className="text-xl">{item.unit_title}</CardTitle>
      <p className="text-sm text-muted-foreground">{item.resource_title} · {item.language ?? 'Idioma não indicado'}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" asChild><Link to={'/courses/' + encodeURIComponent(item.course_slug) + '/units/' + encodeURIComponent(item.unit_code)}>Abrir UC</Link></Button>
        {source && <Button variant="outline" size="sm" asChild><a href={source} target="_blank" rel="noopener noreferrer">Fonte original <ExternalLink className="h-4 w-4" /></a></Button>}
        <Button variant="outline" size="sm" asChild><a href={'https://edu-facodi.odoo.com/web#id=' + item.mission_id + '&model=project.task&view_type=form'} target="_blank" rel="noopener noreferrer">Missão Odoo <ExternalLink className="h-4 w-4" /></a></Button>
      </div>
    </CardHeader>
    <CardContent className="space-y-5">
      {item.review_note && <div className="space-y-2 border-l-2 border-border pl-3 text-sm">
        <p className="font-semibold">Última revisão {item.own_review ? '(a tua)' : ''}</p>
        <p className="whitespace-pre-wrap break-words text-muted-foreground">{item.review_note}</p>
        {syllabusLink && <a href={syllabusLink} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Ficha curricular consultada</a>}
        {item.order_id && <p>OF {item.order_id} · QC {item.qc_ids?.join(', ')}</p>}
      </div>}
      {item.review_history_count > 0 && <p className="text-xs text-muted-foreground">Revisões anteriores preservadas: {item.review_history_count}</p>}
      {item.can_reopen && !reopening && <Button variant="outline" onClick={() => { setDecision('revision_required'); setNote(''); setReopening(true); }}>Reabrir revisão</Button>}
      {(item.status === 'received' || (item.can_reopen && reopening)) && <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (validReview && !mutation.isPending) mutation.mutate('review'); }}>
        <label className="block space-y-2 text-sm font-medium">Decisão
          <select className="block w-full rounded-md border border-input bg-background px-3 py-2" value={decision} onChange={e => setDecision(e.target.value as Decision)} disabled={mutation.isPending}>
            <option value="revision_required">Requer revisão ou evidência adicional</option>
            {!reopening && <><option value="pass">Revisão complementar favorável</option>
            <option value="reject">Recusar associação</option></>}
          </select>
        </label>
        <label className="block space-y-2 text-sm font-medium">Evidência da revisão (80–4000 caracteres)
          <Textarea value={note} onChange={e => setNote(e.target.value)} minLength={80} maxLength={4000} required rows={5} disabled={mutation.isPending} placeholder="Descreve a adequação, fontes consultadas, limitações e razão da decisão." />
        </label>
        {decision === 'pass' && <fieldset className="space-y-4 rounded-md border border-input p-4" disabled={mutation.isPending}>
          <legend className="px-2 text-sm font-semibold">Evidências obrigatórias</legend>
          <label className="block space-y-2 text-sm font-medium">URL HTTPS da ficha curricular vigente<Input type="url" value={syllabus} onChange={e => setSyllabus(e.target.value)} required /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-2 text-sm font-medium">ID da OF no Odoo<Input inputMode="numeric" value={order} onChange={e => setOrder(e.target.value)} required /></label>
            <label className="block space-y-2 text-sm font-medium">IDs dos quatro controlos QC<Input value={qualityIds} onChange={e => setQualityIds(e.target.value)} placeholder="Ex.: 21, 22, 23, 24" required /></label>
          </div>
          <label className="flex items-start gap-3 text-sm"><input className="mt-1 accent-current" type="checkbox" checked={attested} onChange={e => setAttested(e.target.checked)} />
            Confirmo que realizei uma revisão independente, consultei a ficha vigente, verifiquei os direitos de referência ao original e registei os quatro controlos aprovados. O recurso é complementar, não homologado pela instituição.
          </label>
        </fieldset>}
        <Button type="submit" disabled={!validReview || mutation.isPending}><ClipboardCheck className="h-4 w-4" />{mutation.isPending ? 'A registar…' : 'Registar revisão'}</Button>
      </form>}
      {item.status === 'reviewed' && !reopening && <div className="space-y-3 rounded-md border border-input p-4 text-sm">
        <p className="font-semibold">Autorização editorial</p>
        {item.authorized ? <><p>Autorizada até {item.expires_at ? new Date(item.expires_at).toLocaleString() : 'data não indicada'}. Aguarda a fila e a verificação nativa.</p>
          {item.can_authorize && <Button variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate('revoke')}>Revogar autorização</Button>}</> :
          item.can_authorize && item.distinct_reviewer ? <>
            <label className="flex items-start gap-3"><input className="mt-1 accent-current" type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} />Confirmo a autorização desta versão para a fila de libertação, sujeita à verificação Odoo.</label>
            <Button disabled={!confirm || mutation.isPending} onClick={() => mutation.mutate('authorize')}><ShieldCheck className="h-4 w-4" /> Autorizar por 48 horas</Button>
          </> : <p className="text-muted-foreground">Aguarda autorização de um administrador diferente do revisor.</p>}
      </div>}
      {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
      {message && <p role="status" className="text-sm">{message}</p>}
      <p className="break-all font-mono text-xs text-muted-foreground">Recibo {item.receipt_id}</p>
    </CardContent>
  </Card>;
}

export default function EditorKnowledgeFactory() {
  const { user } = useAuth();
  const client = useQueryClient();
  const key = ['facodi', 'kf-curation-editorial', user?.id ?? ''];
  const query = useQuery({ queryKey: key, enabled: !!user,
    queryFn: async () => receiptSchema.array().parse(await rpc('kf_list_curation_editorial_v1')) });
  const refresh = async () => { await client.invalidateQueries({ queryKey: key }); };
  const items = query.data ?? [];
  return <div className="space-y-7">
    <div className="flex flex-wrap items-center justify-between gap-3"><Link to="/editor" className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4"><ArrowLeft className="h-4 w-4" /> Voltar à equipa editorial</Link><Button variant="outline" asChild><Link to="/dashboard?view=knowledge-factory">Control Tower · Indicadores</Link></Button></div>
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="max-w-3xl"><p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">FACODI · Knowledge Factory · VERITAS / NOVA</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Revisão de curadoria</h1>
        <p className="mt-3 text-muted-foreground">Revisão independente, autorização separada e libertação condicionada aos controlos nativos do Odoo. Não há publicação imediata nesta página.</p>
      </div>
      <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCcw className="h-4 w-4" /> Atualizar</Button>
    </header>
    {query.isPending ? <PageState loading /> : query.error ? <PageState title="Não foi possível consultar a fila" description={query.error.message} retry={() => void query.refetch()} /> : <>
      <div className="grid gap-3 sm:grid-cols-3">{[['Por rever', items.filter(i => i.status === 'received').length], ['Em autorização / fila', items.filter(i => i.status === 'reviewed').length], ['Aplicados', items.filter(i => i.status === 'applied').length]].map(([label, count]) => <div key={label} className="rounded-md border border-input p-4"><p className="text-2xl font-semibold tabular-nums">{count}</p><p className="text-sm text-muted-foreground">{label}</p></div>)}</div>
      {items.length === 0 ? <PageState title="Sem recibos de curadoria" description="As missões elegíveis aparecem aqui quando a fábrica prepara os recibos." /> : <div className="grid gap-5">{items.map(item => <ReceiptCard key={item.receipt_id + ':' + item.version} item={item} refresh={refresh} />)}</div>}
    </>}
  </div>;
}
