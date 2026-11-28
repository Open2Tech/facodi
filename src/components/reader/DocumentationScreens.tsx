import { documentationScreenUrl, type DocumentationScreen } from '@/entities/course/lessonReader';
import { LessonImageGallery } from './LessonImageGallery';

export function DocumentationScreens({ screens, language }: { screens: DocumentationScreen[]; language: string }) {
  return <LessonImageGallery language={language} images={screens.map(screen => ({
    src: documentationScreenUrl(screen),
    originalUrl: documentationScreenUrl(screen),
    alt: screen.alt,
    caption: screen.caption,
    attribution: <>Odoo {screen.version}{' · '}<a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></>,
  }))} />;
}
