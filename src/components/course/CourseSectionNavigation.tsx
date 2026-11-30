import { BookOpen, GraduationCap, ListVideo, NotebookPen, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SectionLink } from '@/components/layout/SectionLink';

export function CourseSectionNavigation({ studyPlanLabel, hasMaterials, hasVideos, hasCollections, hasNotes }: {
  studyPlanLabel: string; hasMaterials: boolean; hasVideos: boolean; hasCollections: boolean; hasNotes: boolean;
}) {
  const { t } = useTranslation();
  const sections = [
    { hash: '#units', label: studyPlanLabel, icon: GraduationCap, visible: true },
    { hash: '#course-notes', label: t('unitNavigation.notes'), icon: NotebookPen, visible: hasNotes },
    { hash: '#course-videos', label: t('course.videosTitle'), icon: Video, visible: hasVideos },
    { hash: '#course-collections', label: t('courseCollections.title'), icon: ListVideo, visible: hasCollections },
    { hash: '#course-materials', label: t('courseMaterials.title'), icon: BookOpen, visible: hasMaterials },
  ] as const;
  return <nav aria-label={t('nav.courses') + ' — ' + studyPlanLabel} className="mt-6 border border-input bg-card p-3 sm:p-4">
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {sections.filter(section => section.visible).map(({ hash, label, icon: Icon }) => <li key={hash} className="min-w-0">
        <SectionLink hash={hash} className="flex min-h-12 items-center gap-2 border border-input px-2.5 py-2 text-sm font-semibold transition-colors hover:border-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{label}</span>
        </SectionLink>
      </li>)}
    </ul>
  </nav>;
}
