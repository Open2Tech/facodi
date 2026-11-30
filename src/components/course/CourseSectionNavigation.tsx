import { BookOpen, GraduationCap, ListVideo, NotebookPen, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StudySectionIndex } from '@/components/layout/StudySectionIndex';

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
  return <StudySectionIndex label={t('nav.courses') + ' — ' + studyPlanLabel} sections={sections} />;
}
