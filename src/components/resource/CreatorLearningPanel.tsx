import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, BookOpen, ExternalLink } from 'lucide-react';
import { useCreatorLearning } from '@/features/courses/queries/usePublicLearning';

export function CreatorLearningPanel({
  kind, slug, youtubeId, inlineSequence = false,
}: { kind: string; slug: string; youtubeId: string | null; inlineSequence?: boolean }) {
  const { t } = useTranslation();
  const { isIfesPlaylist, isVideo, playlist, video } = useCreatorLearning(kind, slug, youtubeId);

  if (!isIfesPlaylist && !isVideo) return null;
  const guide = playlist.data?.[0];
  const reflection = video.data?.[0];

  return <div className="space-y-6">
    {isIfesPlaylist && <section aria-label={t('creatorLearning.sequenceLabel')} className="border border-foreground p-6">
      <p className="font-mono text-xs uppercase text-muted-foreground">{t('creatorLearning.sequenceEyebrow')}</p>
      <h2 className="mt-2 text-2xl font-semibold">{t('creatorLearning.sequenceTitle')}</h2>
      {!inlineSequence && <Link to={`/sequences/${encodeURIComponent(slug)}`}
        className="mt-5 inline-flex items-center gap-2 border border-foreground bg-foreground px-4 py-3 text-sm font-semibold text-background hover:opacity-90">
        {t('creatorLearning.openSequence')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>}
      {playlist.isPending && <p role="status" className="mt-4 text-sm text-muted-foreground">{t('creatorLearning.guideLoading')}</p>}
      {playlist.error && <p role="alert" className="mt-4 text-sm">{t('creatorLearning.guideError')}</p>}
      {guide && <div className="mt-7 border-t border-input pt-6">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase"><BookOpen className="h-4 w-4" aria-hidden="true" /> {t('creatorLearning.guideEyebrow')}</p>
        <h3 className="mt-3 text-xl font-semibold">{guide.guide_title}</h3>
        {guide.learning_goal && <p className="mt-2 text-sm text-muted-foreground">{guide.learning_goal}</p>}
        <h4 className="mt-5 font-semibold">{t('creatorLearning.guidingQuestions')}</h4>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          {guide.guiding_questions.map(question => <li key={question}>{question}</li>)}
        </ol>
        {guide.practical_activity && <p className="mt-5 text-sm"><strong>{t('creatorLearning.activity')}</strong> {guide.practical_activity}</p>}
        {guide.suggested_deliverable && <p className="mt-2 text-sm"><strong>{t('creatorLearning.deliverable')}</strong> {guide.suggested_deliverable}</p>}
        <p className="mt-5 text-xs text-muted-foreground">
          {t('creatorLearning.guideNotice')}
        </p>
      </div>}
    </section>}

    {reflection && <section aria-label={t('creatorLearning.videoLabel')} className="border border-foreground p-6">
      <p className="font-mono text-xs uppercase text-muted-foreground">{t('creatorLearning.videoEyebrow')}</p>
      <h2 className="mt-2 text-2xl font-semibold">{t('creatorLearning.videoTitle')}</h2>
      <p className="mt-4 text-sm font-semibold">{reflection.guiding_question}</p>
      <p className="mt-3 text-sm text-muted-foreground">{reflection.practice_activity}</p>
      {!!reflection.editorial_playlists.length && <div className="mt-5">
        <h3 className="text-sm font-semibold">{t('creatorLearning.partOf')}</h3>
        <ul className="mt-2 space-y-2 text-sm">{reflection.editorial_playlists.map(item => <li key={item.playlist_slug}>
          <Link className="inline-flex items-center gap-2 underline underline-offset-4" to={`/sequences/${encodeURIComponent(item.playlist_slug)}`}>
            {item.playlist_title} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </li>)}</ul>
      </div>}
      <p className="mt-5 text-xs text-muted-foreground">
        {t('creatorLearning.videoNotice')}
      </p>
    </section>}
  </div>;
}
