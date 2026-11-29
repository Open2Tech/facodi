import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Film } from 'lucide-react';
import { formatDuration, isoDuration, videoInfo, type VideoInfo } from '@/entities/course/video';
import type { Json } from '@/integrations/supabase/types';

export interface VideoSummary {
  id: string; slug: string; title: string; metadata: Json; source_url: string | null;
}

/** 16:9 thumbnail with a duration badge; falls back to the original image, then an icon. */
export function VideoThumbnail({ info, zoom = false, sizes }: { info: VideoInfo; zoom?: boolean; sizes?: string }) {
  return <ThumbnailImage key={info.thumbnail ?? ''} info={info} zoom={zoom} sizes={sizes} />;
}

function ThumbnailImage({ info, zoom, sizes }: { info: VideoInfo; zoom: boolean; sizes?: string }) {
  const [attempt, setAttempt] = useState(0);
  const original = info.thumbnail;
  // Only derive variants from the canonical, validated YouTube image URL.
  const responsive = Boolean(sizes && info.youtubeId && /^[A-Za-z0-9_-]{11}$/.test(info.youtubeId)
    && original === `https://i.ytimg.com/vi/${info.youtubeId}/hqdefault.jpg`);
  const srcSet = responsive && attempt === 0
    ? `https://i.ytimg.com/vi/${info.youtubeId}/mqdefault.jpg 320w, ${original} 480w`
    : undefined;
  const failed = attempt >= (responsive ? 2 : 1);
  return <div className="relative aspect-video overflow-hidden bg-muted">
    {original && !failed
      ? <img key={attempt} src={original} srcSet={srcSet} sizes={srcSet ? sizes : undefined}
        width={480} height={360} alt="" onError={() => setAttempt(value => value + 1)} loading="lazy" decoding="async"
        className={zoom ? 'h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]' : 'h-full w-full object-cover'} />
      : <span className="grid h-full place-items-center text-muted-foreground"><Film className="h-8 w-8" aria-hidden="true" /></span>}
    {info.durationSeconds && <time dateTime={isoDuration(info.durationSeconds)} className="absolute bottom-2 right-2 bg-ink px-1.5 py-0.5 font-mono text-xs tabular-nums text-ink-foreground">{formatDuration(info.durationSeconds)}</time>}
  </div>;
}

/** Thumbnail-first link to a published video resource. */
export function VideoCard({ video, headingLevel = 3 }: { video: VideoSummary; headingLevel?: 2 | 3 }) {
  const info = videoInfo(video.metadata, video.source_url);
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return <Link to={`/resources/${video.slug}`}
    className="group flex h-full flex-col border border-input bg-background transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
    <VideoThumbnail info={info} zoom sizes="auto, (max-width: 639px) 90vw, (max-width: 1023px) 45vw, 320px" />
    <div className="flex flex-1 flex-col gap-2 p-4">
      <Heading className="line-clamp-2 font-semibold leading-snug decoration-2 underline-offset-4 group-hover:underline">{video.title}</Heading>
      {info.channel && <p className="mt-auto truncate text-sm text-muted-foreground">{info.channel}</p>}
    </div>
  </Link>;
}
