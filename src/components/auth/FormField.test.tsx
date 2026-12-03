import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { FormField } from './FormField';

describe('FormField', () => {
  it('associates the label, hint and error with the input', () => {
    renderWithProviders(<FormField label="Email" hint="Use your account email" error="common.error">
      {props => <input {...props} type="email" />}
    </FormField>);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const ids = input.getAttribute('aria-describedby')!.split(' ');
    expect(ids).toHaveLength(2);
    expect(document.getElementById(ids[0])).toHaveTextContent('Use your account email');
    expect(document.getElementById(ids[1])).toBe(screen.getByRole('alert'));
  });
  it('does not reference absent help or errors', () => {
    renderWithProviders(<FormField label="Name">{props => <input {...props} />}</FormField>);
    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).not.toHaveAttribute('aria-describedby');
  });
});
