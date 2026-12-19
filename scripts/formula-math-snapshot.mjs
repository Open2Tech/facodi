import katex from 'katex';

/** Compile only published formula references from the existing public catalogue.
 * The client still obtains the current formula text, title and access state from Supabase.
 */
export function compileFormulaMathSnapshot(resources) {
  const seen = new Set();
  const entries = [];
  let skipped = 0;
  for (const resource of resources) {
    if (resource.object_type !== 'module' || !['active', 'published'].includes(resource.status)
        || resource.metadata?.resource_kind !== 'formula_reference'
        || !Array.isArray(resource.metadata.formulas)) continue;
    for (const formula of resource.metadata.formulas) {
      const latex = formula?.latex;
      if (typeof latex !== 'string' || !latex.trim() || seen.has(latex)) continue;
      seen.add(latex);
      if (latex.length > 2000) { skipped++; continue; }
      try {
        const rendered = katex.renderToString(latex, {
          output: 'mathml', displayMode: true, trust: false, throwOnError: true, maxExpand: 200, maxSize: 10,
        });
        const mathml = rendered.match(/<math(?:\s[^>]*)?>[\s\S]*?<\/math>/u)?.[0];
        if (!mathml) throw new Error('Missing MathML');
        entries.push({ latex, mathml });
      } catch {
        skipped++;
      }
    }
  }
  return { snapshot: { version: 1, entries }, skipped };
}
