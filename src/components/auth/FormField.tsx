import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';

export function FormField({ label, error, hint, children }: {
  label: string; error?: string; hint?: string;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  const { t } = useTranslation();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return <div className="min-w-0 space-y-2 [&_input]:min-h-11">
    <Label htmlFor={id} className="block [overflow-wrap:anywhere]">{label}</Label>
    {children({ id, 'aria-invalid': !!error, 'aria-describedby': describedBy })}
    {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{hint}</p>}
    {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive [overflow-wrap:anywhere]">{t(error)}</p>}
  </div>;
}
