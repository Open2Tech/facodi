import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { learningActionClass } from '@/components/layout/learningActionClass';

export function PlaybackNavigation({ kind, previous, next }: {
  kind: 'sequences' | 'video';
  previous?: () => void;
  next?: () => void;
}) {
  const { t } = useTranslation();
  return <div className="grid min-w-0 grid-cols-2 gap-2">
    <Button type="button" variant="outline" className={learningActionClass('secondary', 'min-w-0 justify-start')} disabled={!previous} onClick={previous}>
      <ArrowLeft aria-hidden="true" />{t(`${kind}.previous`)}
    </Button>
    <Button type="button" variant="outline" className={learningActionClass('secondary', 'min-w-0 justify-end')} disabled={!next} onClick={next}>
      {t(`${kind}.next`)}<ArrowRight aria-hidden="true" />
    </Button>
  </div>;
}
