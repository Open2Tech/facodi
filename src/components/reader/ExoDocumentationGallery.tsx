import { useState } from 'react';
import type { ExoDocumentationScreen } from '@/entities/course/exoDocumentationScreens';
import { LessonImageGallery } from './LessonImageGallery';

const copy = {
  pt: { heading: 'Capturas da documentação EXO', show: 'Ver imagens da EXO', hide: 'Ocultar imagens', note: 'Imagens carregadas diretamente da documentação original. A interface pode pertencer a uma versão anterior.', version: 'Captura identificada como v' },
  en: { heading: 'EXO documentation screenshots', show: 'Show EXO images', hide: 'Hide images', note: 'Images loaded directly from the original documentation. The interface may be from an earlier version.', version: 'Screenshot identified as v' },
};

export function ExoDocumentationGallery({ screens, language }: { screens: ExoDocumentationScreen[]; language: string }) {
  const [open, setOpen] = useState(false);
  const t = copy[language === 'pt' ? 'pt' : 'en'];
  if (!screens.length) return null;
  return <section className="space-y-3 rounded-lg border border-input p-4">
    <h3 className="text-lg font-semibold">{t.heading}</h3>
    <p className="text-sm text-muted-foreground">{t.note}</p>
    <button type="button" aria-expanded={open} className="min-h-11 rounded border border-input px-3 text-sm font-semibold hover:bg-muted" onClick={() => setOpen(value => !value)}>{open ? t.hide : t.show} · {screens.length}</button>
    {open && <LessonImageGallery language={language} images={screens.map(screen => ({
      src: screen.url,
      originalUrl: screen.url,
      alt: screen.alt,
      caption: screen.alt,
      attribution: <>EXO Software · PT+ · {t.version}{screen.version}</>,
    }))} />}
  </section>;
}
