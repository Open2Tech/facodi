import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { ExternalLink, Expand } from 'lucide-react';
import { documentationScreenUrl, type DocumentationScreen } from '@/entities/course/lessonReader';

function Screen({ screen, language }: { screen: DocumentationScreen; language: string }) {
  const { t } = useTranslation(undefined, { lng: language });
  const [failed, setFailed] = useState(false);
  const url = documentationScreenUrl(screen);
  return <figure className="overflow-hidden rounded-lg border border-input bg-card">
    <a href={url} target="_blank" rel="noreferrer" className="group block bg-white p-3 text-brand-ink">
      {!failed && <img src={url} alt={screen.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="mx-auto h-auto max-h-[26rem] max-w-full object-contain" />}
      <span className="mt-2 ml-auto flex w-fit items-center gap-1 text-xs group-hover:underline">{failed ? <ExternalLink size={14} aria-hidden="true" /> : <Expand size={14} aria-hidden="true" />}{t('reader.enlarge')}</span>
    </a>
    <figcaption className="border-t border-input px-4 py-3">
      <p className="max-w-prose leading-relaxed">{screen.caption}</p>
      <small className="mt-2 block text-muted-foreground"><a className="underline" href={url} target="_blank" rel="noreferrer">Odoo {screen.version}</a>{' · '}<a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></small>
    </figcaption>
  </figure>;
}

export function DocumentationScreens({ screens, language }: { screens: DocumentationScreen[]; language: string }) {
  if (!screens.length) return null;
  return <div className="space-y-4">{screens.map(screen => <Screen key={screen.version + '/' + screen.original} screen={screen} language={language} />)}</div>;
}
