import type { OdooScreen } from '@/entities/course/lessonReader';
import { LessonImageGallery } from './LessonImageGallery';

export function OdooScreenFigure({ screen, language }: { screen: OdooScreen; language: string }) {
  return <div className="mt-4"><LessonImageGallery language={language} images={[{
    src: `/media/odoo-accounting/${screen.asset}.webp`,
    originalUrl: `https://www.odoo.com/documentation/19.0/_images/${screen.original}`,
    alt: screen.alt,
    caption: screen.caption,
    width: screen.width,
    height: screen.height,
    attribution: <>Odoo 19.0{' · '}<a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></>,
  }]} /></div>;
}
