type ConceptRelation = { from: string; to: string; label: string };
type ConceptDiagram = { title: string; caption: string; relations: ConceptRelation[] };

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function label(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Only render bounded, well-formed editorial metadata as text, never markup. */
export function parseConceptDiagram(value: unknown): ConceptDiagram | null {
  const diagram = record(value);
  if (!diagram || diagram.version !== 1 || diagram.kind !== 'concept_graph') return null;
  const title = label(diagram.title);
  if (!title || !Array.isArray(diagram.nodes) || !Array.isArray(diagram.edges)
    || diagram.nodes.length > 24 || diagram.edges.length > 36) return null;
  const nodes = new Map<string, string>();
  for (const raw of diagram.nodes) {
    const node = record(raw);
    if (!node) return null;
    const id = label(node.id);
    const name = label(node.label);
    if (!id || !name || nodes.has(id)) return null;
    nodes.set(id, name);
  }
  const relations: ConceptRelation[] = [];
  for (const raw of diagram.edges) {
    const edge = record(raw);
    if (!edge) return null;
    const from = nodes.get(label(edge.from));
    const to = nodes.get(label(edge.to));
    const relation = label(edge.label);
    if (!from || !to || !relation) return null;
    relations.push({ from, to, label: relation });
  }
  return relations.length ? { title, caption: label(diagram.caption), relations } : null;
}

