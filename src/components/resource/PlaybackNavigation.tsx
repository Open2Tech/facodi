import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export function PlaybackNavigation({ kind, previous, next }: {
  kind: 'sequences' | 'video';
  previous?: () => void;
  next?: () => void;
}) {
  const { t } = useTranslation();
  return <div className="flex flex-wrap items-center justify-between gap-2">
    <Button type="button" variant="outline" className="min-h-11" disabled={!previous} onClick={previous}>
      <ArrowLeft aria-hidden="true" />{t(`${kind}.previous`)}
    </Button>
    <Button type="button" variant="outline" className="min-h-11" disabled={!next} onClick={next}>
      {t(`${kind}.next`)}<ArrowRight aria-hidden="true" />
    </Button>
  </div>;
}
