import { useEffect, useRef } from 'react';

/** Native MathML from KaTeX, loaded only when a formula reference is displayed. */
export function FormulaMath({ latex }: { latex: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    let active = true;
    target.textContent = latex;
    void import('katex').then(({ default: katex }) => {
      if (!active) return;
      try {
        katex.render(latex, target, { output: 'mathml', displayMode: true, trust: false, throwOnError: true, maxExpand: 200, maxSize: 10 });
      } catch {
        target.textContent = latex;
      }
    }).catch(() => { if (active) target.textContent = latex; });
    return () => { active = false; };
  }, [latex]);
  return <div ref={ref} className="mt-3 overflow-x-auto py-2 text-lg" />;
}
