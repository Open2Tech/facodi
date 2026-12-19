import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FormulaMath } from './FormulaReference';

describe('FormulaMath', () => {
  it('renders valid LaTeX as accessible native MathML', () => {
    const { container } = render(<FormulaMath latex={'\\frac{1}{2}'} />);
    expect(container.querySelector('math mfrac')).not.toBeNull();
  });
  it('falls back to text for an unsupported expression', () => {
    render(<FormulaMath latex={'\\unknownFormulaCommand'} />);
    expect(screen.getByText('\\unknownFormulaCommand')).toBeInTheDocument();
  });
  it('does not render a link from untrusted LaTeX', () => {
    const { container } = render(<FormulaMath latex={'\\href{javascript:alert(1)}{link}'} />);
    expect(container.querySelector('a')).toBeNull();
  });
});
