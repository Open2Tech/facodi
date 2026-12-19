import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Plus } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { BackLink } from '@/components/layout/BackLink';
import { NoIndex } from '@/components/layout/PageSeo';
import { PageState } from '@/components/layout/PageState';
import { StatusBadge } from '@/components/editorial/StatusBadge';
import { Button } from '@/components/ui/button';
import { PublicationForm } from '@/components/publication/PublicationForm';
import {
  useCreditableProfiles, useEditorPublication, useEditorPublications, useSavePublication, useSetPublicationState,
} from '@/features/publications/usePublications';
import {
  formatPublicationDate, publicationFormDefaults, publicationFormToRow, publicationGaps, type PublicationRole, type PublicationState,
} from '@/entities/publication/publication';
import type { EditorPublicationRow } from '@/entities/publication/publication.api';
import { newsPath } from '@/shared/seo/seo';
import { dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  header: {
    display: 'flex', flexWrap: 'wrap', gap: spacing.lg, alignItems: 'end', justifyContent: 'space-between',
    paddingTop: spacing.lg, paddingBottom: spacing.xl, borderTopWidth: '4px', borderTopStyle: 'solid', borderTopColor: colors.brandCyan,
  },
  title: { fontSize: { default: '2rem', '@media (min-width: 640px)': '3rem' }, fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1.05 },
  lead: { marginTop: spacing.sm, maxWidth: '62ch', lineHeight: 1.55, color: colors.mutedForeground },
  summary: { marginBottom: spacing.md, fontFamily: fonts.mono, fontSize: '0.8125rem', color: colors.mutedForeground },
  list: { borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.foreground },
  row: {
    display: 'grid', gap: spacing.md, paddingBlock: spacing.lg, alignItems: 'start',
    gridTemplateColumns: { default: '1fr', '@media (min-width: 1024px)': 'minmax(0, 1fr) auto' },
    borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.input,
  },
  rowTitle: { fontSize: '1.125rem', fontWeight: 600, overflowWrap: 'anywhere' },
  meta: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs,
    fontFamily: fonts.mono, fontSize: '0.75rem', color: colors.mutedForeground,
  },
  gaps: { display: 'flex', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm, fontSize: '0.8125rem' },
  gap: {
    paddingBlock: '2px', paddingInline: spacing.xs, borderWidth: dimensions.borderThin, borderStyle: 'dashed',
    borderColor: colors.mutedForeground, color: colors.foreground,
  },
  complete: { marginTop: spacing.sm, fontSize: '0.8125rem', color: colors.mutedForeground },
  actions: { display: 'flex', flexWrap: 'wrap', gap: spacing.xs },
  formTitle: { marginBottom: spacing.lg, fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', overflowWrap: 'anywhere' },
  status: { marginBottom: spacing.lg, fontWeight: 600 },
});

const NEXT_STATES: Record<string, PublicationState[]> = {
  draft: ['published', 'archived'], published: ['draft', 'archived'], archived: ['draft'],
};

function PublicationRow({ item, onEdit, onState, busy }: {
  item: EditorPublicationRow; onEdit: () => void; onState: (state: PublicationState) => void; busy: boolean;
}) {
  const { t, i18n } = useTranslation();
  const gaps = publicationGaps(item);
  return <li {...stylex.props(styles.row)}>
    <div>
      <h2 {...stylex.props(styles.rowTitle)}>{item.title}</h2>
      <p {...stylex.props(styles.meta)}>
        <StatusBadge status={item.publication_state} label={t(`editorPublications.states.${item.publication_state}`)} />
        <span>{formatPublicationDate(item.published_on, 'day', i18n.language)}</span>
        <span>{t(`news.categories.${item.category}`)}</span>
        <span>/{item.slug}</span>
        {item.origin === 'recovered' && <span>{t('editorPublications.recovered')}</span>}
      </p>
      {gaps.length
        ? <ul aria-label={t('editorPublications.gapsLabel')} {...stylex.props(styles.gaps)}>
          {gaps.map(gap => <li key={gap} {...stylex.props(styles.gap)}>{t(`editorPublications.gaps.${gap}`)}</li>)}
        </ul>
        : <p {...stylex.props(styles.complete)}>{t('editorPublications.complete')}</p>}
    </div>
    <div {...stylex.props(styles.actions)}>
      <Button variant="outline" layout="contextual" onClick={onEdit}>{t('common.edit')}</Button>
      <Button asChild variant="ghost" layout="contextual">
        <Link to={newsPath(item.slug)}>{t(item.publication_state === 'published' ? 'editorPublications.view' : 'editorPublications.preview')}<ArrowUpRight aria-hidden="true" /></Link>
      </Button>
      {NEXT_STATES[item.publication_state]?.map(state => <Button key={state} layout="contextual" disabled={busy}
        variant={state === 'published' ? 'default' : 'outline'} onClick={() => onState(state)}>
        {t(`editorPublications.actions.${state}`)}
      </Button>)}
    </div>
  </li>;
}

export default function EditorPublications() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const editing = params.get('edit');
  const list = useEditorPublications();
  const detail = useEditorPublication(editing && editing !== 'new' ? editing : null);
  const profiles = useCreditableProfiles();
  const save = useSavePublication();
  const setState = useSetPublicationState();
  const close = () => { save.reset(); setParams({}, { replace: true }); };
  const edit = (id: string) => { save.reset(); setState.reset(); setParams({ edit: id }); };

  const changeState = (item: EditorPublicationRow, state: PublicationState) => {
    if (state === 'archived' && !window.confirm(t('editorPublications.confirmArchive', { title: item.title }))) return;
    setState.mutate({ id: item.id, state });
  };

  if (editing) {
    const row = editing === 'new' ? null : detail.data;
    if (editing !== 'new' && detail.isPending || profiles.isPending) return <PageState loading />;
    if (detail.error || profiles.error) return <PageState title={t('common.error')} description={(detail.error ?? profiles.error)?.message}
      retry={() => { void detail.refetch(); void profiles.refetch(); }} />;
    const current = (row?.people ?? []).map(person => ({ profile_id: person.profile_id, role: person.role as PublicationRole }));
    return <div>
      <NoIndex />
      <BackLink to="/editor/publications" onClick={close}>{t('editorPublications.title')}</BackLink>
      <h1 {...stylex.props(styles.formTitle)}>{row ? row.title : t('editorPublications.new')}</h1>
      {!row && <p {...stylex.props(styles.lead, styles.status)}>{t('editorPublications.newDraft')}</p>}
      <PublicationForm key={row?.id ?? 'new'} profiles={profiles.data ?? []} saving={save.isPending} error={save.error?.message}
        defaults={publicationFormDefaults(row, new Date().toISOString().slice(0, 10))}
        onCancel={close}
        onSave={async values => {
          await save.mutateAsync({ id: row?.id ?? null, values: publicationFormToRow(values, row?.translations ?? null), people: values.people, currentPeople: current });
          close();
        }} />
    </div>;
  }

  const items = list.data ?? [];
  const incomplete = items.filter(item => publicationGaps(item).length).length;
  return <div>
    <NoIndex />
    <BackLink to="/editor">{t('editor.heading')}</BackLink>
    <header {...stylex.props(styles.header)}>
      <div>
        <h1 {...stylex.props(styles.title)}>{t('editorPublications.title')}</h1>
        <p {...stylex.props(styles.lead)}>{t('editorPublications.description')}</p>
      </div>
      <Button layout="contextual" onClick={() => edit('new')}><Plus aria-hidden="true" />{t('editorPublications.create')}</Button>
    </header>
    {setState.error && <p role="alert" {...stylex.props(styles.status)}>{setState.error.message}</p>}
    {list.isPending ? <PageState loading level="h2" />
      : list.error ? <PageState level="h2" title={t('common.error')} description={list.error.message} retry={() => void list.refetch()} />
      : !items.length ? <PageState level="h2" title={t('editorPublications.empty')} />
      : <>
        <p role="status" {...stylex.props(styles.summary)}>{t('editorPublications.summary', { count: items.length, incomplete })}</p>
        <ul {...stylex.props(styles.list)}>
          {items.map(item => <PublicationRow key={item.id} item={item} busy={setState.isPending}
            onEdit={() => edit(item.id)} onState={state => changeState(item, state)} />)}
        </ul>
      </>}
  </div>;
}
