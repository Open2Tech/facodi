import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCourse, usePublicCourses } from '@/features/courses/queries/useCourses';
import { useUnitSequences } from '@/features/sequences/useSequences';
import { barbarizadorInput, localDate, MAX_SEQUENCES, type BarbarizadorInput } from '@/entities/barbarizador/barbarizador';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageState } from '@/components/layout/PageState';
import { ArrowRight, Target } from 'lucide-react';

export function BarbarizadorForm({ initialCourse = '', initialUnit = '', onCreate, pending }: {
  initialCourse?: string; initialUnit?: string; onCreate: (input: BarbarizadorInput) => void; pending: boolean;
}) {
  const { t } = useTranslation();
  const [courseSlug, setCourse] = useState(initialCourse);
  const [unitSlug, setUnit] = useState(initialUnit);
  const [goal, setGoal] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [selection, setSelection] = useState<string[] | null>(null);
  const [invalid, setInvalid] = useState(false);
  const courses = usePublicCourses();
  const course = useCourse(courseSlug);
  const units = (course.units.data ?? []).filter(u => u.slug);
  const unit = units.find(u => u.slug === unitSlug);
  const courseExists = (courses.data ?? []).some(item => item.slug === courseSlug);
  const sequences = useUnitSequences(courseSlug, unit ? unitSlug : '');
  const options = (sequences.data ?? []).filter(s => s.itemCount > 0);
  const selected = (selection ?? options.slice(0, MAX_SEQUENCES).map(s => s.id)).filter(id => options.some(s => s.id === id));
  const today = localDate();
  const valid = barbarizadorInput.safeParse({ goal, unit_id: unit?.id, start_date: today, target_date: targetDate, sequence_ids: selected });
  const control = 'h-11 w-full min-w-0 border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
  return <form className="space-y-5 border border-foreground bg-card p-5 sm:p-7" onSubmit={event => {
    event.preventDefault();
    if (!valid.success || !sequences.isSuccess || !course.units.isSuccess || !courses.isSuccess || !courseExists) { setInvalid(true); return; }
    onCreate(valid.data);
  }}>
    <div className="flex items-start gap-3">
      <span className="grid size-11 shrink-0 place-items-center border border-foreground bg-brand-pink text-brand-ink"><Target aria-hidden="true" /></span>
      <div><h2 className="text-xl font-semibold">{t('barbarizador.create')}</h2><p className="mt-1 text-sm text-muted-foreground">{t('barbarizador.formIntro')}</p></div>
    </div>
    <label className="block space-y-2 text-sm font-medium">
      <span>{t('barbarizador.goal')}</span>
      <Input value={goal} onChange={event => setGoal(event.target.value)} placeholder={t('barbarizador.example')} required disabled={pending} minLength={3} maxLength={160} />
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block min-w-0 space-y-2 text-sm font-medium"><span>{t('barbarizador.course')}</span>
        <select className={control} value={courseSlug} onChange={event => { setCourse(event.target.value); setUnit(''); setSelection(null); }} required disabled={courses.isPending || pending}>
          <option value="">{t('barbarizador.chooseCourse')}</option>
          {(courses.data ?? []).map(item => <option key={item.id} value={item.slug}>{item.title}{item.institution ? ' — ' + item.institution : ''}</option>)}
        </select>
      </label>
      <label className="block min-w-0 space-y-2 text-sm font-medium"><span>{t('barbarizador.unit')}</span>
        <select className={control} value={unitSlug} onChange={event => { setUnit(event.target.value); setSelection(null); }} required disabled={!courseSlug || course.units.isPending || pending}>
          <option value="">{t('barbarizador.chooseUnit')}</option>
          {units.map(item => <option key={item.id} value={item.slug!}>{item.title}</option>)}
        </select>
      </label>
    </div>
    {courses.isError && <PageState compact level="h3" title={t('common.error')} description={courses.error.message} retry={() => void courses.refetch()} />}
    {courseSlug && course.units.isError && <PageState compact level="h3" title={t('common.error')} description={course.units.error.message} retry={() => void course.units.refetch()} />}
    <label className="block space-y-2 text-sm font-medium"><span>{t('barbarizador.deadline')}</span>
      <Input type="date" value={targetDate} min={today} onChange={event => setTargetDate(event.target.value)} required disabled={pending} />
    </label>
    {unit && <fieldset className="min-w-0 space-y-3 border-t border-border pt-5">
      <legend className="text-sm font-semibold">{t('barbarizador.focus')}</legend>
      <p className="text-sm text-muted-foreground">{t('barbarizador.focusHelp', { max: MAX_SEQUENCES })}</p>
      {sequences.isPending && <PageState compact loading />}
      {sequences.isError && <PageState compact level="h3" title={t('common.error')} description={sequences.error.message} retry={() => void sequences.refetch()} />}
      {sequences.isSuccess && (!options.length ? <p className="text-sm text-muted-foreground">{t('barbarizador.noSequences')}</p> : <>
        <p className="font-mono text-xs text-muted-foreground" aria-live="polite">{t('barbarizador.selected', { count: selected.length, max: MAX_SEQUENCES })}</p>
        <ul className="max-h-64 space-y-1 overflow-y-auto border border-border p-2">
          {options.map(item => <li key={item.id}><label className="flex cursor-pointer items-start gap-3 p-2 text-sm hover:bg-muted">
            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" checked={selected.includes(item.id)} disabled={pending || (!selected.includes(item.id) && selected.length >= MAX_SEQUENCES)} onChange={event => setSelection(event.target.checked ? [...selected, item.id] : selected.filter(id => id !== item.id))} />
            <span className="min-w-0 break-words">{item.title}</span>
          </label></li>)}
        </ul>
      </>)}
    </fieldset>}
    {invalid && !valid.success && <p role="alert" className="text-sm text-destructive">{t('barbarizador.invalid')}</p>}
    <Button className="w-full sm:w-auto" type="submit" disabled={pending || !unit || !sequences.isSuccess || !courses.isSuccess || !courseExists || !course.units.isSuccess}>
      {pending ? t('common.loading') : t('barbarizador.generate')}<ArrowRight aria-hidden="true" />
    </Button>
  </form>;
}
