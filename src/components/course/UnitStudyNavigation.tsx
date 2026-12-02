import { BookOpen, BookOpenCheck, FileText, FlaskConical, ListVideo, NotebookPen, Target, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StudySectionIndex } from '@/components/layout/StudySectionIndex';

type Props = {
  hasPath: boolean;
  sequenceCount?: number;
  labCount: number;
  videoCount: number;
  moduleCount: number;
  readingCount: number;
  playlistCount: number;
  hasOfficialFuc?: boolean;
  hasDescription?: boolean;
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
    {key:'description',hash:'#unit-description',icon:FileText,show:props.hasDescription,count:undefined},
    {key:'modules',hash:'#unit-modules',icon:BookOpenCheck,show:props.moduleCount>0,count:props.moduleCount},
    {key:'readings',hash:'#unit-readings',icon:BookOpen,show:props.readingCount>0,count:props.readingCount},
    {key:'playlists',hash:'#unit-playlists',icon:ListVideo,show:props.playlistCount>0,count:props.playlistCount},
    {key:'outcomes',hash:'#unit-outcomes',icon:Target,show:props.outcomeCount>0,count:props.outcomeCount},
    {key:'notes',hash:'#unit-notes',icon:NotebookPen,show:props.hasNotes,count:undefined},
  ] as const;
  return <StudySectionIndex label={t('unitNavigation.title')} sections={sections.map(({key,hash,icon,show,count}) => ({
    hash, label: t('unitNavigation.'+key), icon, visible: Boolean(show), count,
  }))} />;
}
