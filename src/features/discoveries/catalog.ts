import type { CourseEmblemKind } from '@/entities/course/courseEmblem';

export const courseDiscoveries = {
  accounting: 'ctesp-contabilidade',
  computing: 'lesti',
  psychology: 'psicologia',
  neuroscience: 'neurociencias-cognitivas-neuropsicologia',
  astronomy: 'astronomia-astrofisica-gacs-2018',
  mathematics: 'matematica-aplicada-economia-gestao',
  civil: 'engenharia-civil',
  biochemistry: 'bioquimica',
  biology: 'biologia',
  biomedicine: 'ciencias-biomedicas',
  marketing: 'ctesp-marketing-digital',
  design: 'ldcom',
  economy: 'economia',
  english: 'ufes-letras-ingles',
  electronics: 'engenharia-eletrotecnica-computadores',
  heritage: 'patrimonio-cultural-arqueologia',
  modeling: 'ctesp-desenho-modelacao-digital',
  networking: 'ctesp-sti',
  education: 'ciencias-educacao-formacao',
  sports: 'desporto',
  management: 'gestao',
  administration: 'ifes-cariacica-administracao-integrado-2026',
  positioning: 'marketing',
  communication: 'ciencias-da-comunicacao',
  german: 'idiomas-alemao',
  korean: 'idiomas-coreano',
  schoolBrazil: 'ensino-medio-brasil',
  schoolPortugal: 'ensino-secundario-portugal',
  spanish: 'idiomas-espanhol',
  french: 'idiomas-frances',
  languageEnglish: 'idiomas-ingles',
  professionalEnglish: 'idiomas-ingles-profissional',
  italian: 'idiomas-italiano',
  japanese: 'idiomas-japones',
  libras: 'idiomas-libras',
  production: 'ifes-cariacica-engenharia-producao-2023',
  webInformatics: 'ifes-cachoeiro-informatica-internet-concomitante',
  technicalInformatics: 'ifes-ibatiba-informatica-subsequente-2025',
  logistics: 'ifes-cariacica-logistica-subsequente',
  bioengineering: 'bioengenharia',
  marineBiology: 'biologia-marinha',
  biotechnology: 'biotecnologia',
  computerEngineering: 'engenharia-informatica',
  mechanicalEngineering: 'engenharia-mecanica',
  businessManagement: 'gestao-de-empresas',
  hotelManagement: 'gestao-hoteleira',
  tourism: 'turismo',
  cinema: 'usp-cinema-audiovisual',
} as const;

export type CourseDiscovery = keyof typeof courseDiscoveries;

// Discovery IDs are stable and independent from reusable subject artwork.
const additionalEmblems = {
  german: 'english',
  korean: 'english',
  schoolBrazil: 'education',
  schoolPortugal: 'education',
  spanish: 'english',
  french: 'english',
  languageEnglish: 'english',
  professionalEnglish: 'communication',
  italian: 'english',
  japanese: 'english',
  libras: 'signLanguage',
  production: 'factory',
  webInformatics: 'software',
  technicalInformatics: 'software',
  logistics: 'logistics',
  bioengineering: 'bioengineering',
  marineBiology: 'marine',
  biotechnology: 'biochemistry',
  computerEngineering: 'software',
  mechanicalEngineering: 'mechanical',
  businessManagement: 'management',
  hotelManagement: 'hospitality',
  tourism: 'tourism',
  cinema: 'communication',
} as const satisfies Partial<Record<CourseDiscovery, CourseEmblemKind>>;

export function discoveryEmblem(id: CourseDiscovery): CourseEmblemKind {
  return additionalEmblems[id as keyof typeof additionalEmblems] ?? id as CourseEmblemKind;
}

export const hasLegacyDiscoveryCaption = (id: CourseDiscovery): boolean =>
  ['accounting', 'computing', 'psychology', 'neuroscience', 'astronomy', 'mathematics', 'civil', 'biology'].includes(id);
const courseEntries = Object.entries(courseDiscoveries) as [CourseDiscovery, string][];
export const discoveryByCourse = new Map(courseEntries.map(([id, slug]) => [slug, id]));

export const campusDiscoveries = {
  compass: '/',
  chain: '/sequences',
  margin: '/notes',
} as const;

export type CampusDiscovery = keyof typeof campusDiscoveries;
export type Discovery = CourseDiscovery | CampusDiscovery;

export const discoveryLinks: { id: Discovery; to: string }[] = [
  ...Object.entries(campusDiscoveries).map(([id, to]) => ({ id: id as CampusDiscovery, to: to + '#discovery-' + id })),
  ...courseEntries.map(([id, slug]) => ({ id, to: '/courses/' + slug + '#course-discovery' })),
];
