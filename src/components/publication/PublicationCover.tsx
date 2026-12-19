import * as stylex from '@stylexjs/stylex';
import { dimensions } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

/**
 * Editorial cover art drawn from the FACODI campaign motifs (media kit v03): nested blocks for
 * events, rising tab lines for milestones, the open notebook for stories and the ruled grid for
 * updates. It stands in for photography the project does not hold rights to, never pretends to be
 * a photograph, and carries no text. Sun yellow appears once per cover.
 */
type Motif = 'blocks' | 'rise' | 'book' | 'grid';

const MOTIF_BY_CATEGORY: Record<string, Motif> = {
  event: 'blocks', partnership: 'blocks', milestone: 'rise', initiative: 'rise',
  story: 'book', update: 'grid', announcement: 'grid',
};

const styles = stylex.create({
  frame: {
    position: 'relative', display: 'block', overflow: 'hidden', width: '100%',
    borderWidth: dimensions.borderThin, borderStyle: 'solid', borderColor: colors.foreground,
  },
  wide: { aspectRatio: '4 / 3' },
  square: { aspectRatio: '1' },
  svg: { display: 'block', width: '100%', height: '100%' },
  photo: { display: 'block', width: '100%', height: '100%', objectFit: 'cover' },
  ink: { fill: colors.brandInk },
  paper: { fill: colors.background },
  sun: { fill: colors.primary },
  cyan: { fill: colors.brandCyan },
  mint: { fill: colors.brandMint },
  pink: { fill: colors.brandPink },
  coral: { fill: colors.brandCoral },
  orange: { fill: colors.brandOrange },
  page: { fill: 'hsl(50 60% 98%)' },
  rule: { stroke: colors.brandInk, strokeOpacity: 0.16, strokeWidth: 1, fill: 'none' },
  stroke: { fill: 'none', strokeWidth: 14, strokeLinecap: 'square', strokeLinejoin: 'miter' },
  cyanStroke: { stroke: colors.brandCyan },
  mintStroke: { stroke: colors.brandMint },
  sunStroke: { stroke: colors.primary },
  pinkStroke: { stroke: colors.brandPink },
  inkStroke: { stroke: colors.brandInk, fill: 'none', strokeWidth: 8, strokeLinecap: 'square' },
  lineStroke: { stroke: colors.brandInk, strokeWidth: 3, strokeLinecap: 'square' },
});

/** A stable small number per slug, so two covers of the same motif do not look identical. */
function seed(slug: string) {
  let hash = 0;
  for (const char of slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

function Blocks({ shift }: { shift: number }) {
  return <>
    <rect width="400" height="300" {...stylex.props(styles.ink)} />
    <path d={`M${40 + shift} 56h220v52H${92 + shift}v156H${40 + shift}z`} {...stylex.props(styles.sun)} />
    <path d={`M${112 + shift} 128h120v38H${150 + shift}v98H${112 + shift}z`} {...stylex.props(styles.mint)} />
    <rect x={170 + shift} y="186" width="104" height="44" {...stylex.props(styles.pink)} />
    <path d="M300 250l64-64M318 186h46v46" {...stylex.props(styles.inkStroke, styles.cyanStroke)} />
  </>;
}

function Rise({ shift }: { shift: number }) {
  const lines = [styles.cyanStroke, styles.mintStroke, styles.sunStroke, styles.pinkStroke];
  return <>
    <rect width="400" height="300" {...stylex.props(styles.paper)} />
    {lines.map((tone, index) => {
      const x = 56 + index * 22 + shift;
      const top = 120 - index * 14;
      return <path key={index} d={`M${x} 262V${top + 40}H${300 - index * 18}V${top}`} {...stylex.props(styles.stroke, tone)} />;
    })}
    <path d="M262 92l46-46 46 46" {...stylex.props(styles.inkStroke)} />
  </>;
}

function Book({ shift }: { shift: number }) {
  return <>
    <rect width="400" height="300" {...stylex.props(styles.pink)} />
    <path d={`M${76 + shift} 214l118-70v96l-118 34z`} {...stylex.props(styles.ink)} />
    <path d={`M${194 + shift} 144l130 34v96l-130-34z`} {...stylex.props(styles.page)} />
    {[0, 1, 2, 3].map(line => <path key={line} d={`M${216 + shift} ${178 + line * 16}l84 22`} {...stylex.props(styles.lineStroke)} />)}
    <rect x={76 + shift} y="56" width="96" height="18" {...stylex.props(styles.sun)} />
    <rect x={76 + shift} y="86" width="62" height="10" {...stylex.props(styles.ink)} />
  </>;
}

function Grid({ shift }: { shift: number }) {
  return <>
    <rect width="400" height="300" {...stylex.props(styles.paper)} />
    {Array.from({ length: 13 }, (_, index) => <path key={`v${index}`} d={`M${index * 32 + 8} 0v300`} {...stylex.props(styles.rule)} />)}
    {Array.from({ length: 10 }, (_, index) => <path key={`h${index}`} d={`M0 ${index * 32 + 12}h400`} {...stylex.props(styles.rule)} />)}
    <rect x={40 + shift} y="76" width="128" height="64" {...stylex.props(styles.cyan)} />
    <rect x={200 - shift} y="108" width="96" height="96" {...stylex.props(styles.orange)} />
    <rect x={104 + shift} y="172" width="160" height="32" {...stylex.props(styles.mint)} />
    <rect x={104 + shift} y="236" width="224" height="12" {...stylex.props(styles.sun)} />
    <rect x={296 - shift} y="44" width="64" height="32" {...stylex.props(styles.coral)} />
  </>;
}

const MOTIFS = { blocks: Blocks, rise: Rise, book: Book, grid: Grid };

type CoverProps = {
  slug: string; category: string; shape?: 'wide' | 'square'; xstyle?: stylex.StyleXStyles;
  /** A licensed photograph stored on the publication wins over the drawn motif. */
  image?: { url: string | null; alt: string | null }; eager?: boolean;
};

export function PublicationCover({ slug, category, shape = 'wide', xstyle, image, eager = false }: CoverProps) {
  if (image?.url) return <span {...stylex.props(styles.frame, shape === 'wide' ? styles.wide : styles.square, xstyle)}>
    <img src={image.url} alt={image.alt ?? ''} width={shape === 'wide' ? 800 : 400} height={shape === 'wide' ? 600 : 400}
      loading={eager ? 'eager' : 'lazy'} decoding="async" {...stylex.props(styles.photo)} />
  </span>;
  const value = seed(slug);
  const Motif = MOTIFS[MOTIF_BY_CATEGORY[category] ?? 'grid'];
  const mirrored = value % 2 === 1;
  return <span aria-hidden="true" data-motif={MOTIF_BY_CATEGORY[category] ?? 'grid'}
    {...stylex.props(styles.frame, shape === 'wide' ? styles.wide : styles.square, xstyle)}>
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" focusable="false" {...stylex.props(styles.svg)}>
      <g transform={mirrored ? 'translate(400 0) scale(-1 1)' : undefined}><Motif shift={(value >> 1) % 24} /></g>
    </svg>
  </span>;
}
