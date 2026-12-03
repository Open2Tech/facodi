import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCircle2, ListVideo, ShieldCheck } from 'lucide-react';
import { isYoutubePlaylistUrl } from '@/entities/facodi-playlists/playlistUtils';
import type { PlaylistSubmission } from '@/entities/contribution/contribution.types';
import { useCourseOptions, useSubmitPlaylist, useUnitOptions } from '@/features/contributions/queries/useContributions';
import { LANGUAGES } from '@/components/catalog/CatalogToolbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { formSelectClass } from '@/components/auth/formSelectClass';
import { learningActionClass } from '@/components/layout/learningActionClass';
import { PageState } from '@/components/layout/PageState';
import { PlaylistHistory } from '@/components/contribution/PlaylistHistory';
import { LegalRichText } from '@/components/legal/LegalRichText';



export default function PlaylistSubmit() {
  const { t, i18n } = useTranslation();
  const [courseId, setCourseId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState(() => LANGUAGES.some(([code]) => code === i18n.language) ? i18n.language : 'pt');
  const [maxVideos, setMaxVideos] = useState(50);
  const [idsText, setIdsText] = useState('');
  const [response, setResponse] = useState<PlaylistSubmission | null>(null);
  const courses = useCourseOptions();
  const units = useUnitOptions(courseId);
  const submit = useSubmitPlaylist();
  const busy = submit.isPending;
  const errorCode = submit.error?.message ?? '';
  const urlValid = isYoutubePlaylistUrl(url.trim());
  const receivedRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (response) receivedRef.current?.focus(); }, [response]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !courseId || !unitId || !urlValid || !units.data?.some(row => row.id === unitId)) return;
    setResponse(null);
    submit.mutate({ courseId, unitId, url, title, description, language, maxVideos, manualIds: idsText }, {
      onSuccess: data => {
        setResponse(data);
        setUrl(''); setTitle(''); setDescription(''); setIdsText('');
      },
    });
  };

  return <div className="mx-auto max-w-3xl">
    <Link to="/about#contribute" className={learningActionClass('link', 'mb-6')}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('playlistSubmit.back')}
    </Link>
    <header className="mb-10 border-b border-foreground border-t-4 border-t-brand-pink pb-8 pt-6">
      <div className="mb-3 flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center border border-foreground bg-brand-pink text-brand-ink"><ListVideo className="h-6 w-6" aria-hidden="true" /></span>
        <h1 className="min-w-0 text-3xl font-semibold tracking-[-0.02em] [overflow-wrap:anywhere] sm:text-4xl">{t('playlistSubmit.title')}</h1>
      </div>
      <p className="max-w-prose text-muted-foreground">{t('playlistSubmit.description')}</p>
    </header>
    <form onSubmit={onSubmit} aria-busy={busy} className="min-w-0 space-y-6 border border-foreground border-t-4 border-t-brand-pink bg-card p-4 sm:p-8 [&_input]:min-h-11" noValidate>
      <label className="block space-y-2 text-sm font-medium">
        <span className="block">{t('playlistSubmit.url')} *</span>
        <Input type="url" inputMode="url" required maxLength={500} value={url} disabled={busy}
          aria-invalid={!!url.trim() && !urlValid} aria-describedby="playlist-url-hint"
          onChange={e => setUrl(e.target.value)} placeholder="https://www.youtube.com/playlist?list=PL…" />
        <span id="playlist-url-hint" className={`block text-xs font-normal ${url.trim() && !urlValid ? 'text-destructive' : 'text-muted-foreground'}`}>
          {t('playlistSubmit.urlHint')}
        </span>
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="min-w-0 space-y-2 text-sm font-medium">
          <span className="block">{t('playlistSubmit.course')} *</span>
          <select className={formSelectClass} required value={courseId} disabled={busy || courses.isPending}
            onChange={e => { setCourseId(e.target.value); setUnitId(''); }}>
            <option value="">{t('playlistSubmit.selectCourse')}</option>
            {courses.data?.map(row => <option key={row.id} value={row.id}>{row.code} · {row.title}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-2 text-sm font-medium">
          <span className="block">{t('playlistSubmit.unit')} *</span>
          <select className={formSelectClass} required value={unitId} disabled={!courseId || busy || units.isPending}
            onChange={e => setUnitId(e.target.value)}>
            <option value="">{t('playlistSubmit.selectUnit')}</option>
            {units.data?.map(row => <option key={row.id} value={row.id}>{row.code} · {row.title}</option>)}
          </select>
        </label>
      </div>
      {(courses.error || units.error) && <PageState level="h2" title={t('common.error')}
        description={(courses.error ?? units.error)?.message} retry={() => {
          void courses.refetch();
          if (courseId) void units.refetch();
        }} />}
      <details className="border border-input">
        <summary className="min-h-11 cursor-pointer p-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">{t('playlistSubmit.options')}</summary>
        <div className="space-y-5 border-t border-input p-4">
          <label className="block space-y-2 text-sm font-medium">
            <span className="block">{t('playlistSubmit.optionalTitle')}</span>
            <Input maxLength={200} value={title} disabled={busy} onChange={e => setTitle(e.target.value)} />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            <span className="block">{t('playlistSubmit.optionalDescription')}</span>
            <Textarea maxLength={2000} rows={3} value={description} disabled={busy} onChange={e => setDescription(e.target.value)} />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="min-w-0 space-y-2 text-sm font-medium">
              <span className="block">{t('playlistSubmit.language')}</span>
              <select className={formSelectClass} value={language} disabled={busy} onChange={e => setLanguage(e.target.value)}>
                {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
              </select>
            </label>
            <label className="min-w-0 space-y-2 text-sm font-medium">
              <span className="block">{t('playlistSubmit.maxVideos')}</span>
              <select className={formSelectClass} value={maxVideos} disabled={busy} onChange={e => setMaxVideos(Number(e.target.value))}>
                {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-medium">{t('playlistSubmit.manualTitle')}</p>
            <p className="text-muted-foreground">{t('playlistSubmit.manualHint')}</p>
            <Textarea rows={4} value={idsText} disabled={busy} onChange={e => setIdsText(e.target.value)}
              aria-label={t('playlistSubmit.manualTitle')} placeholder={'dQw4w9WgXcQ\n…'} className="font-mono" />
          </div>
        </div>
      </details>
      <p className="flex gap-3 border border-input bg-muted/40 p-4 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />{t('playlistSubmit.reviewNotice')}
      </p>
      <p className="text-sm text-muted-foreground"><LegalRichText text={t('playlistSubmit.legalNote')} /></p>
      {submit.error && <p role="alert" className="border border-destructive p-3 text-sm text-destructive">
        {t(`playlistSubmit.errors.${errorCode}`, { defaultValue: errorCode || t('common.error') })}
      </p>}
      <Button type="submit" className={learningActionClass()} disabled={busy || !courseId || !unitId || !urlValid || !units.data?.some(row => row.id === unitId)}>
        {busy ? t('playlistSubmit.sending') : t('playlistSubmit.send')}
      </Button>
    </form>
    {response && <div ref={receivedRef} tabIndex={-1} role="status" className="mt-8 space-y-2 border border-foreground border-t-4 border-t-brand-mint bg-card p-5 outline-none">
      <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-5 w-5" aria-hidden="true" />{t('playlistSubmit.received')}</p>
      <p className="text-sm">{response.title}</p>
      <p className="text-sm text-muted-foreground">{t('playlistSubmit.receivedCounts', {
        count: response.playlist_video_count, linked: response.linked_video_count, missing: response.missing_video_count,
      })}</p>
    </div>}
    <section className="mt-12 border-t border-foreground pt-8" aria-labelledby="playlist-history">
      <h2 id="playlist-history" className="text-xl font-semibold">{t('playlistSubmit.history')}</h2>
      <PlaylistHistory />
    </section>
  </div>;
}
