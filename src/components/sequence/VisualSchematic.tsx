import { useId } from 'react';
import { parseVisualSchematic } from '@/entities/sequence/visualSchematic';

const colors = { ink: 'hsl(var(--foreground))', accent: 'hsl(var(--primary))', muted: 'hsl(var(--muted-foreground))' };

export function VisualSchematic({ value }: { value: unknown }) {
  const id = useId();
  const schematic = parseVisualSchematic(value);
  if (!schematic) return null;
  return <figure className="my-6 min-w-0 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id + '-title'} className="mb-3 break-words text-base font-semibold">{schematic.title}</h2>
    <svg role="img" aria-labelledby={id + '-title'} aria-describedby={id + '-caption'} viewBox="0 0 320 220" className="mx-auto w-full max-w-xl rounded-md bg-background">
      <defs>{Object.entries(colors).map(([tone, color]) => <marker key={tone} id={id + '-' + tone} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto" viewBox="0 0 7 6">
        <path d="M0 0 L6 3 L0 6 Z" fill={color}/>
      </marker>)}</defs>
      {schematic.shapes.map((shape, i) => {
        const [a,b,c,d] = shape.coords, color = colors[shape.tone];
        if (shape.type === 'label') return <text key={i} x={a} y={b} fontSize="12" textAnchor="middle" fill={color}>{shape.text}</text>;
        if (shape.type === 'line') return <line key={i} x1={a} y1={b} x2={c} y2={d} stroke={color} strokeWidth="1.7" strokeDasharray={shape.dashed ? '4 4' : undefined} markerEnd={shape.arrow ? `url(#${id}-${shape.tone})` : undefined}/>;
        const fill = shape.filled ? color : 'none', fillOpacity = shape.filled ? 0.13 : 1;
        if (shape.type === 'ellipse') return <ellipse key={i} cx={a} cy={b} rx={c} ry={d} stroke={color} strokeWidth="1.7" fill={fill} fillOpacity={fillOpacity}/>;
        return <polygon key={i} points={shape.coords.join(' ')} stroke={color} strokeWidth="1.7" strokeLinejoin="round" fill={fill} fillOpacity={fillOpacity}/>;
      })}
    </svg>
    <figcaption id={id + '-caption'} className="mt-3 text-sm leading-relaxed text-muted-foreground">{schematic.caption}</figcaption>
  </figure>;
}
