import { ArrowDown, BookOpen, BookOpenCheck, FlaskConical, ListVideo, NotebookPen, Target, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SectionLink } from '@/components/layout/SectionLink';

type Props = {
  hasPath: boolean;
  sequenceCount?: number;
  labCount: number;
  videoCount: number;
  moduleCount: number;
  readingCount: number;
  playlistCount: number;
  hasOfficialFuc?: boolean;
  outcomeCount: number;
  hasNotes: boolean;
};

/** A compact index of available sections, not a second study path or progress score. */
export function UnitStudyNavigation(props: Props) {
  const {t}=useTranslation();
  const sections = [
    {key:'sequences',hash:'#unit-study-path',icon:ListVideo,show:props.hasPath,count:props.sequenceCount},
    {key:'labs',hash:'#unit-labs',icon:FlaskConical,show:props.labCount>0,count:props.labCount},
    {key:'videos',hash:'#unit-resources',icon:Video,show:props.videoCount>0,count:props.videoCount},
    {key:'officialFuc',hash:'#official-fuc',icon:BookOpenCheck,show:props.hasOfficialFuc,count:undefined},
    {key:'modules',hash:'#unit-modules',icon:BookOpenCheck,show:props.moduleCount>0,count:props.moduleCount},
    {key:'readings',hash:'#unit-readings',icon:BookOpen,show:props.readingCount>0,count:props.readingCount},
    {key:'playlists',hash:'#unit-playlists',icon:ListVideo,show:props.playlistCount>0,count:props.playlistCount},
    {key:'outcomes',hash:'#unit-outcomes',icon:Target,show:props.outcomeCount>0,count:props.outcomeCount},
    {key:'notes',hash:'#unit-notes',icon:NotebookPen,show:props.hasNotes,count:undefined},
  ] as const;
  const visible=sections.filter(section=>section.show);
  if(!visible.length) return null;
  return <nav aria-label={t('unitNavigation.title')} className="mt-6 border border-input bg-card p-3 sm:p-4">
    <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('unitNavigation.title')}</h2>
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {visible.map(({key,hash,icon:Icon,count})=><li key={key} className="min-w-0">
        <SectionLink hash={hash} aria-label={t('unitNavigation.'+key)+(count!=null && count>0 ? ' '+count : '')} className="flex min-h-12 items-center gap-2 border border-input px-2.5 py-2 text-sm font-semibold transition-colors hover:border-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Icon className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true"/>
          <span className="min-w-0 flex-1 break-words">{t('unitNavigation.'+key)}</span>
          {count!=null && count>0 && <span className="font-mono text-xs tabular-nums text-muted-foreground">{count}</span>}
          <ArrowDown className="hidden h-3.5 w-3.5 shrink-0 sm:block" aria-hidden="true"/>
        </SectionLink>
      </li>)}
    </ul>
  </nav>;
}
