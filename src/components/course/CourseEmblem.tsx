import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, BookOpen, Boxes, Code2, Dna, Factory, Fish, Hand, Hotel, Map, Truck, Wrench, BriefcaseBusiness, Cable, ChartNoAxesCombined, Cpu, Dumbbell, FlaskConical, GraduationCap, Landmark, Languages, Megaphone, RadioTower, MousePointerClick, PenTool, type LucideIcon } from 'lucide-react';
import type { Course } from '@/entities/course/course.types';
import { readCourseEmblem, type CourseEmblemKind } from '@/entities/course/courseEmblem';
import { discoveryByCourse, discoveryEmblem, hasLegacyDiscoveryCaption } from '@/features/discoveries/catalog';
import { useDiscoveryAnchor } from '@/features/discoveries/useDiscoveryAnchor';
import { DiscoveryChallenge } from '@/components/discoveries/DiscoveryChallenge';
import { DiscoveryExperiment } from '@/components/discoveries/DiscoveryExperiment';
import { useDiscoveryReward } from '@/features/discoveries/useDiscoveryReward';
import './CourseEmblem.css';

type Subject = 'accounting' | 'computing' | 'psychology' | 'neuroscience' | 'astronomy' | 'mathematics' | 'civil' | 'biology';
type Identity = Pick<Course, 'slug' | 'title'> & Partial<Pick<Course, 'metadata'>>;

// Existing discoveries are deliberately stable: their artwork and captions must
// continue to match their reward IDs. New courses may choose a decorative emblem.
const emblems: Record<CourseEmblemKind, Subject | LucideIcon> = {
  book: BookOpen,
  accounting: 'accounting',
  computing: 'computing',
  psychology: 'psychology',
  neuroscience: 'neuroscience',
  astronomy: 'astronomy',
  mathematics: 'mathematics',
  civil: 'civil',
  biology: 'biology',
  modeling: Boxes,
  marketing: MousePointerClick,
  networking: Cable,
  biochemistry: FlaskConical,
  biomedicine: Activity,
  education: GraduationCap,
  design: PenTool,
  communication: RadioTower,
  sports: Dumbbell,
  economy: ChartNoAxesCombined,
  electronics: Cpu,
  management: BriefcaseBusiness,
  english: Languages,
  positioning: Megaphone,
  heritage: Landmark,
  administration: BriefcaseBusiness,
  signLanguage: Hand,
  factory: Factory,
  software: Code2,
  logistics: Truck,
  bioengineering: Dna,
  marine: Fish,
  mechanical: Wrench,
  hospitality: Hotel,
  tourism: Map,
};

function Illustration({ subject, large = false, greeting }: { subject: Subject; large?: boolean; greeting?: string }) {
  return <svg viewBox="0 0 32 32" width={large ? 48 : 26} height={large ? 48 : 26} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {subject === 'biology' && <>
      <path className="emblem-dna-strand" d="M9 3C23 10 23 22 9 29" />
      <path className="emblem-dna-strand" d="M23 3C9 10 9 22 23 29" />
      <path className="emblem-dna-rungs" d="M13 7h6M11 12h10M10 17h12M12 22h8M13 27h6" />
      {large && <g className="emblem-dna-labels" fill="currentColor" stroke="none" fontSize="5" textAnchor="middle">
        <text x="11" y="15">A</text><text x="21" y="15">T</text>
        <text x="11" y="24">C</text><text x="21" y="24">G</text>
      </g>}
    </>}
    {subject === 'mathematics' && <>
      <rect x="4" y="8" width="24" height="15" />
      <path d="M19 8v15m0-6h9m-6 0v6m-3-3h3" strokeWidth="1" />
      <path className="emblem-reveal-line" pathLength="1" d="M4 23a15 15 0 0 1 15-15 9 9 0 0 1 9 9 6 6 0 0 1-6 6 3 3 0 0 1-3-3 3 3 0 0 1 3-3" />
    </>}
    {subject === 'civil' && <>
      <path d="M2 23h28M4 23v4m24-4v4M4 21V10h24v11M12 10v13m8-13v13" />
      <path className="emblem-reveal-line" pathLength="1" d="m4 23 8-13 8 13 8-13" />
    </>}
    {subject === 'accounting' && <>
      <path d="M3 6q7-2 13 1 6-3 13-1v20q-7-2-13 1-6-3-13-1zM16 7v20M6 11h7m6 0h7" />
      <path className="emblem-ledger-lines" d="M6 15h6m8 0h6M6 19h4m10 0h4" />
      {large && <g className="emblem-entry" fill="currentColor" stroke="none" fontSize="6" textAnchor="middle"><text x="9.5" y="20">10</text><text x="22.5" y="20">10</text></g>}
    </>}
    {subject === 'computing' && <>
      <rect x="2" y="5" width="28" height="22" rx="2" /><path d="M2 11h28M6 8h1m3 0h1M6 16l3 3-3 3" />
      <path className="emblem-cursor" d="M12 22h5" />
      {large && <text className="emblem-entry" x="11" y="21" textLength="16" lengthAdjust="spacingAndGlyphs" fontSize="5" fill="currentColor" stroke="none">{greeting}</text>}
    </>}
    {subject === 'psychology' && <><rect x="2" y="2" width="28" height="28" rx="3" fill="currentColor" /><path className="emblem-vase" stroke="none" d="M8 5h16q-3 2-3 5l2 4-2 1v2l-1 1v2q-1 2-3 2v2l4 3H11l4-3v-2q-2 0-3-2v-2l-1-1v-2l-2-1 2-4q0-3-3-5Z" /></>}
    {subject === 'neuroscience' && <>
      <path d="m2 7 4 3-4 5m4-5 3-6m-3 6 6 4 3 1m-3-1 2-3m8 10 5 4 3-2m-3 2 2 5m-7-9-3-6m3 6-5-2m5 2-1 5" />
      <circle cx="7" cy="10" r="2" fill="currentColor" /><circle cx="22" cy="21" r="2" fill="currentColor" /><circle className="emblem-signal" cx="14" cy="14" r="1.6" fill="currentColor" />
    </>}
    {subject === 'astronomy' && <>
      <circle className="emblem-star" cx="16" cy="16" r="8" fill="currentColor" /><path d="M16 2v2m0 24v2M2 16h2m24 0h2M6 6l2 2m16 16 2 2M6 26l2-2M24 8l2-2" />
      <circle className="emblem-planet" cx="11" cy="17" r="3" />
    </>}
  </svg>;
}

export function CourseEmblem({ course, detail = false }: { course: Identity; detail?: boolean }) {
  const { t } = useTranslation();
  const reward = useDiscoveryReward();
  const [open, setOpen] = useState(false);
  const captionId = useId();
  const discovery = discoveryByCourse.get(course.slug);
  const kind = discovery ? discoveryEmblem(discovery) : readCourseEmblem(course.metadata) ?? 'book';
  const SubjectIcon = emblems[kind];
  useDiscoveryAnchor('course-discovery', detail && Boolean(discovery));
  const captionKey = discovery && hasLegacyDiscoveryCaption(discovery) ? `course.emblem.${discovery}` : `discoveries.messages.${discovery}`;
  const tile = 'inline-grid shrink-0 place-items-center border border-foreground bg-primary text-brand-ink';
  const size = detail ? ' h-16 w-16' : ' h-12 w-12';
  if (!detail || !discovery) {
    return <span data-emblem={kind} aria-hidden="true" className={tile + size}>{typeof SubjectIcon === 'string' ? <Illustration subject={SubjectIcon} large={detail} /> : <SubjectIcon size={detail ? 36 : 24} strokeWidth={1.75} />}</span>;
  }
  return <div id="course-discovery" className="flex min-w-0 scroll-mt-24 flex-wrap items-center gap-3 sm:flex-nowrap">
    <button type="button" data-emblem={kind} aria-label={t('course.emblem.discover', { course: course.title })} aria-expanded={open} aria-controls={captionId}
      onClick={() => { if (!open) reward(discovery); setOpen(!open); }} className={tile + size + ' course-emblem focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'}>
      {typeof SubjectIcon === 'string' ? <Illustration subject={SubjectIcon} large greeting={t('course.emblem.greeting')} />
        : <SubjectIcon size={36} strokeWidth={1.75} aria-hidden="true" className={open ? 'motion-safe:-rotate-12 motion-safe:transition-transform' : undefined} />}
    </button>
    <span hidden={open} className="max-w-prose flex-1 basis-40 text-xs font-medium text-muted-foreground">{t('discoveries.emblemHint')}</span>
    <div id={captionId} hidden={!open} className="max-w-prose min-w-0 flex-1 basis-40 break-words text-sm">
      <p>{t(captionKey)}</p>
      {open && <>
        <DiscoveryChallenge key={discovery} discovery={discovery} />
        <DiscoveryExperiment key={'experiment-' + discovery} discovery={discovery} />
      </>}
    </div>
  </div>;
}
