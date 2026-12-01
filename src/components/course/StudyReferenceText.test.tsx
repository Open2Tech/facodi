import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StudyReferenceText } from './StudyReferenceText';

describe('StudyReferenceText', () => {
  it('preserves the original text, PDF page fragment, query and trailing punctuation', () => {
    const source = 'https://aem.dge.mec.pt/tarefa.pdf#page=33';
    const key = 'https://download.inep.gov.br/gabarito.pdf?edition=2024&day=2';
    const text = `Fonte: ${source}.\n\nGabarito: ${key};\nResolve antes de consultar.`;
    const { container } = render(<StudyReferenceText text={text} />);
    expect(container.textContent).toBe(text);
    expect(screen.getByRole('link', { name: source })).toHaveAttribute('href', source);
    const link = screen.getByRole('link', { name: key });
    expect(link).toHaveAttribute('href', key);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders markup and unsafe or credential-bearing URLs literally', () => {
    const text = 'javascript:alert(1) data:text/html,hi https://user:pass@example.com/ https://example.com/\\evil <script>alert(1)</script> <img src=x onerror=alert(1)> https://example.com/<tag>';
    const { container } = render(<StudyReferenceText text={text} />);
    expect(container.textContent).toBe(text);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(container.querySelector('script,img')).toBeNull();
  });

  it('preserves existing non-link prose and empty text', () => {
    const { container, rerender } = render(<StudyReferenceText text={'Calcula a média.\nExplica.'} />);
    expect(container.textContent).toBe('Calcula a média.\nExplica.');
    rerender(<StudyReferenceText text="" />);
    expect(container.textContent).toBe('');
  });
});
