// Navigation to existing public resources, not release approval or curriculum mapping.
// Availability and display titles always come from the public sequence catalogue.
export const starterGroups = [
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
// Initial mathematics suggestions based on the six existing school pilot topics.
// These are supplementary public sequences, not verified year-level curriculum mappings.
export const schoolYearSuggestions = {
  PT: [[10, 'facodi-math-funcoes-graficos'], [11, 'facodi-playlist-ifes-mesalva-funcoes-progressao'], [12, 'facodi-math-exponenciais-logaritmos']],
  BR: [[1, 'facodi-playlist-ifes-mesalva-funcoes-progressao'], [2, 'facodi-playlist-ifes-mesalva-estatistica'], [3, 'facodi-playlist-ifes-mesalva-geometria-espacial']],
} as const;

export const schoolStarterSequenceSlugs = [...new Set([
  ...starterGroups.flatMap(group => [...group.slugs]),
  ...Object.values(schoolYearSuggestions).flatMap(years => years.map(([, slug]) => slug)),
])];
