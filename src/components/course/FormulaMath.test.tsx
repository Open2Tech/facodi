import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormulaMath } from './FormulaMath';

describe('FormulaMath', () => {
  it('renders accessible native MathML', () => {
    const { container } = render(<FormulaMath latex="x^2" mathml='<math xmlns="http://www.w3.org/1998/Math/MathML"><msup><mi>x</mi><mn>2</mn></msup></math>' />);
    expect(container.querySelector('math msup')).not.toBeNull();
    expect(container.querySelector('[data-formula-rendering="rendered"]')).not.toBeNull();
  });
  it('falls back to the current source for missing or non-MathML output', () => {
    const { container, rerender } = render(<FormulaMath latex="x^2" />);
    expect(container.textContent).toBe('x^2');
    rerender(<FormulaMath latex="y^2" mathml="<p>old render</p>" />);
    expect(container.textContent).toBe('y^2');
  });
  it('strips active markup and external links from MathML', () => {
    const { container } = render(<FormulaMath latex="x" mathml='<math xmlns="http://www.w3.org/1998/Math/MathML"><mi href="https://example.com" onclick="alert(1)">x</mi><annotation-xml encoding="text/html"><script>alert(1)</script><img src="https://example.com"></annotation-xml></math>' />);
    expect(container.querySelector('script, img, a, [href], [onclick], [src], annotation-xml')).toBeNull();
    expect(container.textContent).toContain('x');
  });
});
