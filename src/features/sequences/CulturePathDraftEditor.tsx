import { useId, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/auth/FormField';
import { courseKeys } from '@/entities/course/course.keys';
import { listCultureResources } from '@/entities/course/course.api';
import type { CulturalPathDraftEdit, CulturalPathReview } from '@/entities/course/culturePath.api';

type Member = { video_id: string; title: string; activity: string; ready: boolean };

export function CulturePathDraftEditor({ path, disabled, save, cancel }: {
  path: CulturalPathReview; disabled: boolean;
  save: (edit: CulturalPathDraftEdit) => Promise<void>; cancel: () => void;
}) {
  const { t } = useTranslation();
  const heading = useId();
  const busy = useRef(false);
  const [members, setMembers] = useState<Member[]>(() => path.members.flatMap(member =>
    member.video_id ? [{ video_id: member.video_id, title: member.title, activity: member.activity ?? '', ready: member.ready }] : []));
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const params = { search: search.slice(0, 120), page, theme: '' as const };
  const catalogue = useQuery({ queryKey: courseKeys.culture(params), queryFn: ({ signal }) => listCultureResources(params, signal) });
  const blocked = disabled || saving || failed;
  const valid = members.length > 0 && members.length <= 200 && new Set(members.map(m => m.video_id)).size === members.length &&
    members.every(m => m.ready && m.activity.trim().length > 0 && m.activity.trim().length <= 2000);
  function move(index: number, direction: number) {
    setMembers(previous => {
      const next = [...previous], target = index + direction;
      if (target < 0 || target >= next.length) return previous;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || blocked || busy.current) return;
    busy.current = true; setSaving(true);
    try {
      await save({ pathId: path.id, snapshot: path.snapshot,
        members: members.map(({ video_id, activity }) => ({ video_id, activity: activity.trim() })) });
    } catch { setFailed(true); }
    finally { busy.current = false; setSaving(false); }
  }
  return <form aria-labelledby={heading} onSubmit={submit} className="space-y-4 border border-input p-4">
    <h4 id={heading} className="font-semibold">{t('culture.draftEdit.heading')}: {path.title}</h4>
    <p className="text-sm text-muted-foreground">{t('culture.draftEdit.scope')}</p>
    <fieldset disabled={blocked} className="min-w-0 space-y-4">
      <ol className="space-y-3">{members.map((member, index) => <li key={member.video_id} className="space-y-2 border border-input p-3">
        <p className="break-words font-medium">{index + 1}. {member.title}</p>
        {!member.ready && <p className="text-sm text-destructive">{t('culture.pathReview.memberPending')}</p>}
        <FormField label={t('culture.draftEdit.activity')}>{props => <Textarea {...props} rows={2} maxLength={2000}
          value={member.activity} onChange={event => {
            const activity = event.target.value;
            setMembers(previous => previous.map(m => m.video_id === member.video_id ? { ...m, activity } : m));
          }} />}</FormField>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={index === 0} onClick={() => move(index, -1)}>{t('culture.draftEdit.up')}</Button>
          <Button type="button" variant="outline" disabled={index === members.length - 1} onClick={() => move(index, 1)}>{t('culture.draftEdit.down')}</Button>
          <Button type="button" variant="outline" onClick={() => setMembers(previous => previous.filter(m => m.video_id !== member.video_id))}>{t('culture.draftEdit.remove')}</Button>
        </div>
      </li>)}</ol>
      <FormField label={t('culture.draftEdit.search')}>{props => <Input {...props} value={search} maxLength={120}
        onChange={event => { setSearch(event.target.value); setPage(1); }} />}</FormField>
      {catalogue.isPending ? <p role="status" className="text-sm">{t('culture.draftEdit.loading')}</p> :
        catalogue.isError ? <p role="alert" className="text-sm">{t('common.error')} <Button type="button" variant="outline" onClick={() => void catalogue.refetch()}>{t('culture.discovery.retry')}</Button></p> :
        <>
          {!catalogue.data.items.length && <p className="text-sm text-muted-foreground">{t('culture.draftEdit.empty')}</p>}
          <ul className="space-y-2">{catalogue.data.items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 border border-input p-2 text-sm">
            <span className="min-w-0 break-words">{item.title}</span>
            <Button type="button" variant="outline" disabled={members.length >= 200 || members.some(m => m.video_id === item.id)}
              aria-label={t('culture.draftEdit.add') + ': ' + item.title}
              onClick={() => setMembers(previous => previous.length >= 200 || previous.some(m => m.video_id === item.id) ? previous :
                [...previous, { video_id: item.id, title: item.title, activity: '', ready: true }])}>{t('culture.draftEdit.add')}</Button>
          </li>)}</ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={page === 1 || catalogue.isFetching} onClick={() => setPage(p => p - 1)}>{t('culture.draftEdit.previous')}</Button>
            <Button type="button" variant="outline" disabled={page * 12 >= catalogue.data.total || catalogue.isFetching} onClick={() => setPage(p => p + 1)}>{t('culture.draftEdit.next')}</Button>
          </div>
        </>}
    </fieldset>
    {failed && <p role="alert" className="text-sm text-destructive">{t('culture.decision.reload')}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={!valid || blocked}>{t('culture.draftEdit.save')}</Button>
      <Button type="button" variant="outline" disabled={saving || disabled} onClick={cancel}>{t('common.cancel')}</Button>
    </div>
  </form>;
}
