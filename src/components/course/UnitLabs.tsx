import { Button } from '@/components/ui/button';
import { ArrowUpRight, FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LAB_MODELS, type unitLabGroups } from '@/entities/sequence/labCatalog';
import { sequenceInUnitPath } from '@/entities/course/course.paths';
import * as stylex from '@stylexjs/stylex';
import { spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const actionStyles = stylex.create({
  openLab: {
    marginTop: spacing.sm,
    backgroundColor: { default: colors.brandCyan, ':hover': colors.brandCyan },
    color: colors.brandInk,
    filter: { default: 'none', ':hover': 'brightness(0.95)', ':active': 'brightness(0.95)' },
  },
});

export function UnitLabs({groups,courseSlug,unitSlug}:{
  groups: ReturnType<typeof unitLabGroups>; courseSlug:string; unitSlug:string;
}) {
  const {t}=useTranslation();
  if(!groups.length) return null;
  return <section aria-labelledby="unit-labs" className="border-t border-input pt-9">
    <h2 id="unit-labs" tabIndex={-1} className="scroll-mt-28 flex items-center gap-2 text-2xl font-semibold tracking-tight"><FlaskConical className="h-6 w-6 text-foreground" aria-hidden="true"/>{t('labs.unitTitle')}</h2>
    <p className="mt-2 max-w-prose text-sm text-muted-foreground">{t('labs.unitDescription')}</p>
    <ul className="mt-5 grid gap-3 sm:grid-cols-2">
      {groups.map(group=><li key={group.kind} className="min-w-0 border border-input border-t-4 border-t-brand-cyan bg-card p-4 sm:p-5">
        <h3 className="break-words font-semibold">{t(LAB_MODELS[group.kind].title)}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{t('labs.areas.'+LAB_MODELS[group.kind].area)}</p>
        <Button asChild layout="contextual" xstyle={actionStyles.openLab}><Link to={'/labs?model='+encodeURIComponent(group.kind)} aria-label={t('labs.openModel')+': '+t(LAB_MODELS[group.kind].title)}>
          {t('labs.openModel')}<ArrowUpRight className="h-4 w-4" aria-hidden="true"/>
        </Link></Button>
        <p className="mt-4 text-xs font-semibold">{t('labs.relatedSequences')}</p>
        <ul className="mt-1 space-y-2 text-sm">{group.sequences.map(sequence=><li key={sequence.slug}>
          <Link to={sequenceInUnitPath(sequence.slug,courseSlug,unitSlug)} className="inline-flex min-h-8 items-center underline underline-offset-4">{sequence.title}</Link>
        </li>)}</ul>
      </li>)}
    </ul>
  </section>;
}
