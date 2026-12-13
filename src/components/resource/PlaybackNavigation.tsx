import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import * as stylex from '@stylexjs/stylex';

const actionStyles = stylex.create({
  previous: { minWidth: 0, justifyContent: 'flex-start' },
  next: { minWidth: 0, justifyContent: 'flex-end' },
});

export function PlaybackNavigation({ kind, previous, next }: {
  kind: 'sequences' | 'video';
  previous?: () => void;
  next?: () => void;
}) {
  const { t } = useTranslation();
  return <div className="grid min-w-0 grid-cols-2 gap-2">
    <Button type="button" layout="contextual" variant="outline" xstyle={actionStyles.previous} disabled={!previous} onClick={previous}>
      <ArrowLeft aria-hidden="true" />{t(`${kind}.previous`)}
    </Button>
    <Button type="button" layout="contextual" variant="outline" xstyle={actionStyles.next} disabled={!next} onClick={next}>
      {t(`${kind}.next`)}<ArrowRight aria-hidden="true" />
    </Button>
  </div>;
}
