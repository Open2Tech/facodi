import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ExoDocumentationScreen } from '@/entities/course/exoDocumentationScreens';
import { LessonImageGallery } from './LessonImageGallery';

export function ExoDocumentationGallery({ screens, language }: { screens: ExoDocumentationScreen[]; language: string }) {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation(undefined, { lng: language });
  if (!screens.length) return null;
  return <section className="space-y-3 rounded-lg border border-input p-4">
    <h3 className="text-lg font-semibold">{t('reader.exo.heading')}</h3>
    <p className="text-sm text-muted-foreground">{t('reader.exo.note')}</p>
    <button type="button" aria-expanded={open} className="min-h-11 rounded border border-input px-3 text-sm font-semibold hover:bg-muted" onClick={() => setOpen(value => !value)}>{open ? t('reader.exo.hide') : t('reader.exo.show')} · {screens.length}</button>
    {open && <LessonImageGallery language={language} images={screens.map(screen => ({
      src: screen.url,
      originalUrl: screen.url,
      alt: screen.alt,
      caption: screen.alt,
      attribution: <>EXO Software · PT+ · {t('reader.exo.version', { version: screen.version })}</>,
    }))} />}
  </section>;
}
