import { useEffect, useRef } from 'react';
import DOMPurify from 'dompurify';

/** Render only inert native MathML. The source expression remains the safe fallback. */
export function FormulaMath({ latex, mathml }: { latex: string; mathml?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    target.textContent = latex;
    target.dataset.formulaRendering = 'fallback';
    if (!mathml) return;
    const fragment = DOMPurify.sanitize(mathml, {
      USE_PROFILES: { mathMl: true },
      FORBID_TAGS: ['annotation-xml'],
      FORBID_ATTR: ['href', 'xlink:href', 'style', 'id', 'class', 'src'],
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
      RETURN_DOM_FRAGMENT: true,
    });
    const math = fragment.querySelector('math');
    if (!math || math.namespaceURI !== 'http://www.w3.org/1998/Math/MathML') return;
    target.replaceChildren(math);
    target.dataset.formulaRendering = 'rendered';
  }, [latex, mathml]);
  return <div ref={ref} className="mt-3 overflow-x-auto py-2 text-lg" />;
}
