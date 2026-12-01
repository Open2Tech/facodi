import { ArrowUpRight, BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { SequenceSummary } from '@/entities/sequence/sequence';

// Navigation to existing public resources, not release approval or curriculum mapping.
// Availability and display titles always come from the public sequence catalogue.
const starterGroups = [
  {
    "key": "math",
    "slugs": [
      "facodi-math-funcoes-graficos",
      "facodi-playlist-ifes-mesalva-funcoes-progressao",
      "facodi-math-exponenciais-logaritmos",
      "facodi-playlist-ifes-mesalva-estatistica",
      "facodi-playlist-ifes-mesalva-geometria-espacial"
    ]
  },
  {
    "key": "science",
    "slugs": [
      "facodi-science-fisica-vetores-cinematica",
      "facodi-science-fisica-dinamica-newton",
      "facodi-science-fisica-trabalho-energia",
      "facodi-playlist-ifes-mesalva-ligacoes-quimicas",
      "facodi-science-quimica-termoquimica-gases",
      "facodi-science-biologia-genetica-hereditariedade",
      "facodi-science-biologia-evolucao-ecologia"
    ]
  },
  {
    "key": "humanities",
    "slugs": [
      "facodi-playlist-ifes-aladim-historia-geral",
      "facodi-playlist-ifes-aladim-historia-brasil",
      "facodi-science-geografia-clima-geopolitica",
      "facodi-playlist-ifes-aladim-redacao-enem"
    ]
  },
  {
    "key": "languages",
    "slugs": [
      "facodi-seq-20261129-ingles-tempos",
      "facodi-seq-20261129-news-english"
    ]
  }
] as const;
type StarterSequence = Pick<SequenceSummary, 'slug' | 'title' | 'itemCount'>;
export function SchoolStarterResources({ sequences }: { sequences: StarterSequence[] }) {
  const { t } = useTranslation();
  const bySlug = new Map(sequences.filter(s => s.itemCount > 0).map(s => [s.slug, s]));
  const groups = starterGroups.map(group => ({
    key: group.key, items: group.slugs.flatMap(slug => { const item = bySlug.get(slug); return item ? [item] : []; }),
  })).filter(group => group.items.length > 0);
  if (!groups.length) return null;
  return <section aria-labelledby="school-starter-title" className="mt-5 border border-input bg-card p-4 sm:p-5">
    <h3 id="school-starter-title" className="flex items-center gap-2 font-semibold"><BookOpen className="size-5 shrink-0" aria-hidden="true" />{t('schoolPathways.starter.title')}</h3>
    <p className="mt-2 max-w-prose text-sm text-muted-foreground">{t('schoolPathways.starter.description')}</p>
    <div className="mt-4 grid items-start gap-3 sm:grid-cols-2">
      {groups.map((group, i) => <details key={group.key} open={i === 0} className="min-w-0 border border-input">
        <summary className="min-h-11 cursor-pointer px-3 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
          {t('schoolPathways.starter.groups.' + group.key)} <span className="ml-1 font-mono text-xs text-muted-foreground">({group.items.length})</span>
        </summary>
        <ul className="divide-y border-t border-input">
          {group.items.map(item => <li key={item.slug}><Link className="flex min-h-11 items-center gap-2 px-3 py-3 text-sm underline underline-offset-4 hover:text-foreground" to={'/sequences/' + encodeURIComponent(item.slug)}>
            <span className="min-w-0 break-words">{item.title}</span><ArrowUpRight className="ml-auto size-4 shrink-0" aria-hidden="true" />
          </Link></li>)}
        </ul>
      </details>)}
    </div>
    <Link to="/sequences" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('schoolPathways.starter.more')}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
  </section>;
}
