import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormulaMath } from './FormulaMath';

describe('FormulaMath', () => {
  it('renders accessible MathML instead of raw LaTeX', async () => {
    const { container } = render(<FormulaMath latex="x^2" />);
    await waitFor(() => expect(container.querySelector('math msup')).not.toBeNull());
  });
  it('falls back to text for unsupported or untrusted expressions', async () => {
    const { container } = render(<FormulaMath latex="\\invalidCommand" />);
    await waitFor(() => expect(container.textContent).toBe('\\invalidCommand'));
  });
});
