import { useId, type ReactNode } from 'react';
import * as stylex from '@stylexjs/stylex';
import { useTranslation } from 'react-i18next';

const styles = stylex.create({
  label: {
    display: 'block',
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: 1,
    overflowWrap: 'anywhere',
  },
});

export function FormField({ label, error, hint, children }: {
  label: string; error?: string; hint?: string;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  const { t } = useTranslation();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return <div className="min-w-0 space-y-2 [&_input]:min-h-11">
    <label htmlFor={id} {...stylex.props(styles.label)}>{label}</label>
    {children({ id, 'aria-invalid': !!error, 'aria-describedby': describedBy })}
    {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{hint}</p>}
    {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive [overflow-wrap:anywhere]">{t(error)}</p>}
  </div>;
}
