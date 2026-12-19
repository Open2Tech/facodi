import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormulaMath } from './FormulaMath';

describe('FormulaMath', () => {
  it('renders accessible MathML instead of raw LaTeX', async () => {
    const { container } = render(<FormulaMath latex="x^2" />);
    await waitFor(() => expect(container.querySelector('math msup')).not.toBeNull());
  });
  it('falls back to text when an expression is malformed', async () => {
    const latex = '\\frac{';
    const { container } = render(<FormulaMath latex={latex} />);
    await waitFor(() => expect(container.querySelector('[data-formula-rendering="fallback"]')).not.toBeNull());
    expect(container.textContent).toBe(latex);
  });
  it('never renders a trusted hyperlink from the formula data', async () => {
    const { container } = render(<FormulaMath latex={'\\href{https://example.com}{x}'} />);
    await waitFor(() => expect(container.querySelector('[data-formula-rendering="pending"]')).toBeNull());
    expect(container.querySelector('a, [href]')).toBeNull();
  });
});
