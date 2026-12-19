import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { useVideoStudyReflection } from '@/features/library/useLibrary';
import { PageState } from '@/components/layout/PageState';

export function CreatorVideoReflection({ youtubeId }: { youtubeId: string }) {
  const { t } = useTranslation();
  const { data: reflection, isError, refetch } = useVideoStudyReflection(youtubeId);
  if (isError && !reflection) return <PageState compact level="h2" title={t('creatorLearning.videoLabel')}
    description={t('common.error')} retry={() => void refetch()} />;
  if (!reflection) return null;

  return <section aria-label={t('creatorLearning.videoLabel')} className="border border-foreground p-6">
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
    <p className="mt-5 text-xs text-muted-foreground">{t('creatorLearning.videoNotice')}</p>
  </section>;
}
