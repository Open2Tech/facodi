type Tone = 'ink' | 'accent' | 'muted';
type Shape =
  | { type: 'line'; coords: number[]; tone: Tone; arrow: boolean; dashed: boolean }
  | { type: 'polygon'; coords: number[]; tone: Tone; filled: boolean }
  | { type: 'ellipse'; coords: number[]; tone: Tone; filled: boolean }
  | { type: 'label'; coords: number[]; tone: Tone; text: string };
export type VisualSchematic = { title: string; caption: string; shapes: Shape[] };

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function label(value: unknown, limit: number) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}
function coordinate(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
}

/** Fixed 320×220 canvas; only bounded geometry and plain text, never arbitrary SVG. */
export function parseVisualSchematic(value: unknown): VisualSchematic | null {
  const item = record(value);
  if (!item || item.version !== 1 || item.kind !== 'schematic') return null;
  const title = label(item.title, 160), caption = label(item.caption, 1000);
  if (!title || !caption || !Array.isArray(item.shapes) || !item.shapes.length || item.shapes.length > 60) return null;
  const shapes: Shape[] = [];
  for (const raw of item.shapes) {
    const s = record(raw);
    if (!s || !Array.isArray(s.coords)) return null;
    const tone: Tone = s.tone === 'accent' || s.tone === 'muted' ? s.tone : 'ink';
    const coords: number[] = [];
    for (const [i, n] of s.coords.entries()) {
      if (!coordinate(n, i % 2 === 0 ? 320 : 220)) return null;
      coords.push(n);
    }
    if (s.type === 'line' && coords.length === 4) {
      shapes.push({type: 'line', coords, tone, arrow: s.arrow === true, dashed: s.dashed === true});
    } else if (s.type === 'polygon' && coords.length >= 6 && coords.length <= 40 && coords.length % 2 === 0) {
      shapes.push({type: 'polygon', coords, tone, filled: s.filled === true});
    } else if (s.type === 'ellipse' && coords.length === 4) {
      const [cx, cy, rx, ry] = coords;
      if (rx <= 0 || ry <= 0 || cx - rx < 0 || cx + rx > 320 || cy - ry < 0 || cy + ry > 220) return null;
      shapes.push({type: 'ellipse', coords, tone, filled: s.filled === true});
    } else if (s.type === 'label' && coords.length === 2 && label(s.text, 50)) {
      shapes.push({type: 'label', coords, tone, text: label(s.text, 50)});
    } else return null;
  }
  return {title, caption, shapes};
}
