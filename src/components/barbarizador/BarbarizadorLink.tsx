import { Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { MY_ROUTES } from '@/shared/lib/navigation';

export function BarbarizadorLink({ course, unit }: { course: string; unit?: string }) {
  const { t } = useTranslation();
  const params = new URLSearchParams({ course });
  if (unit) params.set('unit', unit);
  return <Button asChild layout="contextual" variant="link">
    <Link to={{ pathname: MY_ROUTES.barbarizers, search: params.toString() }}>
      <Target className="h-4 w-4" aria-hidden="true" />
      {t(unit ? 'barbarizador.unitAction' : 'barbarizador.create')}
    </Link>
  </Button>;
}
