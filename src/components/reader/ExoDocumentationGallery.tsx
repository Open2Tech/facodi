import { useState } from 'react';
import { Expand, ExternalLink } from 'lucide-react';
import type { ExoDocumentationScreen } from '@/entities/course/exoDocumentationScreens';

const copy = {
  pt: { heading: 'Capturas da documentação EXO', show: 'Ver imagens da EXO', hide: 'Ocultar imagens', note: 'Imagens carregadas diretamente da documentação original. A interface pode pertencer a uma versão anterior.', open: 'Abrir original', version: 'Captura identificada como v' },
  en: { heading: 'EXO documentation screenshots', show: 'Show EXO images', hide: 'Hide images', note: 'Images loaded directly from the original documentation. The interface may be from an earlier version.', open: 'Open original', version: 'Screenshot identified as v' },
};

function ExoScreen({ screen, language }: { screen: ExoDocumentationScreen; language: string }) {
  const [failed, setFailed] = useState(false);
  const t = copy[language === 'pt' ? 'pt' : 'en'];
  return <figure className="overflow-hidden rounded-lg border border-input bg-card">
    <a href={screen.url} target="_blank" rel="noreferrer" className="group block bg-white p-3 text-brand-ink">
      {!failed && <img src={screen.url} alt={screen.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="mx-auto h-auto max-h-[26rem] max-w-full object-contain" />}
      <span className="mt-2 ml-auto flex w-fit items-center gap-1 text-xs group-hover:underline">{failed ? <ExternalLink size={14} aria-hidden="true" /> : <Expand size={14} aria-hidden="true" />}{t.open}</span>
    </a>
    <figcaption className="border-t border-input px-4 py-3">
      <p className="font-medium">{screen.alt}</p>
      <small className="mt-1 block text-muted-foreground"><a className="underline" href={screen.url} target="_blank" rel="noreferrer">EXO Software · PT+</a>{' · '}{t.version}{screen.version}</small>
    </figcaption>
  </figure>;
}

export function ExoDocumentationGallery({ screens, language }: { screens: ExoDocumentationScreen[]; language: string }) {
  const [open, setOpen] = useState(false);
  const t = copy[language === 'pt' ? 'pt' : 'en'];
  if (!screens.length) return null;
  return <section className="space-y-3 rounded-lg border border-input p-4">
    <h3 className="text-lg font-semibold">{t.heading}</h3>
    <p className="text-sm text-muted-foreground">{t.note}</p>
    <button type="button" aria-expanded={open} className="min-h-11 rounded border border-input px-3 text-sm font-semibold hover:bg-muted" onClick={() => setOpen(value => !value)}>{open ? t.hide : t.show} · {screens.length}</button>
    {open && <div className="space-y-4">{screens.map(screen => <ExoScreen key={screen.url} screen={screen} language={language} />)}</div>}
  </section>;
}
