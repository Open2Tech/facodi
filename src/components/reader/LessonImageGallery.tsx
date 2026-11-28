import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Expand, ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export type LessonImage = {
  src: string;
  originalUrl: string;
  alt: string;
  caption: string;
  attribution: ReactNode;
  width?: number;
  height?: number;
};

const copy = {
  pt: { title: 'Galeria de imagens', previous: 'Imagem anterior', next: 'Próxima imagem', enlarge: 'Ampliar imagem', original: 'Abrir original', unavailable: 'Não foi possível carregar a imagem.', instructions: 'Usa as setas para navegar e Escape para fechar.', position: 'Imagem' },
  en: { title: 'Image gallery', previous: 'Previous image', next: 'Next image', enlarge: 'Enlarge image', original: 'Open original', unavailable: 'The image could not be loaded.', instructions: 'Use the arrow keys to navigate and Escape to close.', position: 'Image' },
};

function ImagePreview({ image, expanded, unavailable }: { image: LessonImage; expanded?: boolean; unavailable: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <p role="status" className="p-5 text-center text-sm text-brand-ink">{unavailable}</p>;
  return <img src={image.src} alt={image.alt} width={image.width} height={image.height}
    loading={expanded ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)}
    className={expanded ? 'mx-auto h-auto max-w-full object-contain' : 'mx-auto h-auto max-h-[24rem] max-w-full object-contain'} />;
}

/** Shared compact visual reader. Only the active image is loaded; Radix manages modal focus and Escape. */
export function LessonImageGallery({ images, language }: { images: LessonImage[]; language: string }) {
  const [index, setIndex] = useState(0);
  const t = copy[language === 'pt' ? 'pt' : 'en'];
  if (!images.length) return null;
  const activeIndex = Math.min(index, images.length - 1);
  const image = images[activeIndex];
  const move = (delta: number) => setIndex(Math.max(0, Math.min(images.length - 1, activeIndex + delta)));
  const navigate = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  const controls = () => images.length > 1 && <div className="flex items-center justify-between gap-2">
    <button type="button" aria-label={t.previous} disabled={activeIndex === 0} onClick={() => move(-1)}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-input hover:bg-muted disabled:opacity-40"><ArrowLeft size={18} aria-hidden="true" /></button>
    <span aria-live="polite" className="text-xs tabular-nums text-muted-foreground">{t.position} {activeIndex + 1}/{images.length}</span>
    <button type="button" aria-label={t.next} disabled={activeIndex === images.length - 1} onClick={() => move(1)}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-input hover:bg-muted disabled:opacity-40"><ArrowRight size={18} aria-hidden="true" /></button>
  </div>;
  return <figure aria-label={t.title} className="overflow-hidden rounded-lg border border-input bg-card">
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" aria-label={t.enlarge + ': ' + image.alt} className="group block w-full bg-white p-3 text-brand-ink">
          <ImagePreview key={image.src} image={image} unavailable={t.unavailable} />
          <span className="mt-2 ml-auto flex w-fit items-center gap-1 text-xs group-hover:underline"><Expand size={14} aria-hidden="true" />{t.enlarge}</span>
        </button>
      </DialogTrigger>
      <DialogContent onKeyDown={navigate} className="max-h-[92dvh] w-[96vw] max-w-6xl overflow-y-auto p-4 sm:p-6">
        <DialogTitle className="pr-8">{image.alt}</DialogTitle>
        <DialogDescription>{t.instructions}</DialogDescription>
        <div className="max-h-[62dvh] overflow-auto rounded bg-white p-2">
          <ImagePreview key={image.src} image={image} expanded unavailable={t.unavailable} />
        </div>
        {controls()}
        <p className="text-sm">{image.caption}</p>
        <div className="text-xs text-muted-foreground">{image.attribution}</div>
        <a href={image.originalUrl} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-sm underline">{t.original}<ExternalLink size={14} aria-hidden="true" /></a>
      </DialogContent>
    </Dialog>
    <figcaption className="space-y-2 border-t border-input px-4 py-3">
      {controls()}
      <p className="max-w-prose leading-relaxed">{image.caption}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{image.attribution}</span>
        <a href={image.originalUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">{t.original}<ExternalLink size={14} aria-hidden="true" /></a>
      </div>
    </figcaption>
  </figure>;
}
