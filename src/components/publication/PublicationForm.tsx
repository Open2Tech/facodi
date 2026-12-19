import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { FormField } from '@/components/auth/FormField';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { Button } from '@/components/ui/button';
import {
  DATE_PRECISIONS, PUBLICATION_CATEGORIES, PUBLICATION_LOCALES, PUBLICATION_ROLES, languageName, type PublicationLocale,
} from '@/entities/publication/publication';
import { publicationSchema, type PublicationFormValues } from '@/shared/lib/validation';
import { dimensions, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  form: { display: 'grid', gap: spacing.xl, maxWidth: '56rem', minWidth: 0 },
  fieldset: {
    display: 'grid', gap: spacing.lg, minWidth: 0, paddingTop: spacing.lg,
    borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.foreground,
  },
  legend: { float: 'left', width: '100%', marginBottom: spacing.xs, fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.01em' },
  grid: { display: 'grid', gap: spacing.lg, gridTemplateColumns: { default: '1fr', '@media (min-width: 640px)': 'repeat(2, minmax(0, 1fr))' } },
  grid3: { display: 'grid', gap: spacing.lg, gridTemplateColumns: { default: '1fr', '@media (min-width: 640px)': 'repeat(3, minmax(0, 1fr))' } },
  note: { fontSize: '0.875rem', lineHeight: 1.5, color: colors.mutedForeground, maxWidth: '68ch' },
  credit: {
    display: 'grid', gap: spacing.sm, alignItems: 'end',
    gridTemplateColumns: { default: '1fr', '@media (min-width: 640px)': 'minmax(0, 2fr) minmax(0, 1fr) auto' },
  },
  actions: { display: 'flex', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  error: { color: colors.destructive, fontWeight: 600 },
});

export type CreditableProfile = { id: string; display_name: string; entity_kind: string };

export function PublicationForm({ defaults, profiles, saving, error, onSave, onCancel }: {
  defaults: PublicationFormValues; profiles: CreditableProfile[]; saving: boolean; error?: string;
  onSave: (values: PublicationFormValues) => Promise<void>; onCancel: () => void;
}) {
  const { t, i18n } = useTranslation();
  const form = useForm<PublicationFormValues>({ resolver: zodResolver(publicationSchema), defaultValues: defaults });
  const people = useFieldArray({ control: form.control, name: 'people' });
  const { errors } = form.formState;
  const original = form.watch('original_language');
  const others = PUBLICATION_LOCALES.filter(locale => locale !== original);
  const [chosen, setChosen] = useState<PublicationLocale>(others[0]);
  const target = others.includes(chosen) ? chosen : others[0];
  const busy = saving || form.formState.isSubmitting;
  const seoTitle = form.watch('seo_title');
  const seoDescription = form.watch('seo_description');
  const translationErrors = errors.translations?.[target];

  return <form noValidate aria-busy={busy} onSubmit={form.handleSubmit(onSave)} {...stylex.props(styles.form)}>
    <fieldset disabled={busy} {...stylex.props(styles.fieldset)}>
      <legend {...stylex.props(styles.legend)}>{t('editorPublications.sections.edition')}</legend>
      <FormField label={t('editorPublications.fields.title')} error={errors.title?.message}>
        {props => <Input {...props} {...form.register('title')} />}
      </FormField>
      <FormField label={t('editorPublications.fields.summary')} hint={t('editorPublications.hints.summary')} error={errors.summary?.message}>
        {props => <Textarea {...props} rows={3} {...form.register('summary')} />}
      </FormField>
      <FormField label={t('editorPublications.fields.body')} hint={t('editorPublications.hints.body')} error={errors.body_html?.message}>
        {props => <Textarea {...props} rows={14} className="font-mono" {...form.register('body_html')} />}
      </FormField>
      <div {...stylex.props(styles.grid)}>
        <FormField label={t('editorPublications.fields.slug')} hint={t('editorPublications.hints.slug')} error={errors.slug?.message}>
          {props => <Input {...props} spellCheck={false} {...form.register('slug')} />}
        </FormField>
        <FormField label={t('editorPublications.fields.category')} error={errors.category?.message}>
          {props => <NativeSelect {...props} {...form.register('category')}>
            {PUBLICATION_CATEGORIES.map(value => <option key={value} value={value}>{t(`news.categories.${value}`)}</option>)}
          </NativeSelect>}
        </FormField>
      </div>
      <div {...stylex.props(styles.grid3)}>
        <FormField label={t('editorPublications.fields.language')} error={errors.original_language?.message}>
          {props => <NativeSelect {...props} {...form.register('original_language')}>
            {PUBLICATION_LOCALES.map(value => <option key={value} value={value}>{languageName(value, i18n.language)}</option>)}
          </NativeSelect>}
        </FormField>
        <FormField label={t('editorPublications.fields.date')} error={errors.published_on?.message}>
          {props => <Input {...props} type="date" {...form.register('published_on')} />}
        </FormField>
        <FormField label={t('editorPublications.fields.precision')} hint={t('editorPublications.hints.precision')}>
          {props => <NativeSelect {...props} {...form.register('date_precision')}>
            {DATE_PRECISIONS.map(value => <option key={value} value={value}>{t(`editorPublications.precision.${value}`)}</option>)}
          </NativeSelect>}
        </FormField>
      </div>
    </fieldset>

    <fieldset disabled={busy} {...stylex.props(styles.fieldset)}>
      <legend {...stylex.props(styles.legend)}>{t('editorPublications.sections.people')}</legend>
      <p {...stylex.props(styles.note)}>{t('editorPublications.hints.people')}</p>
      {people.fields.map((field, index) => <div key={field.id} {...stylex.props(styles.credit)}>
        <FormField label={t('editorPublications.fields.profile')} error={errors.people?.[index]?.profile_id?.message}>
          {props => <NativeSelect {...props} {...form.register(`people.${index}.profile_id`)}>
            <option value="">{t('editorPublications.chooseProfile')}</option>
            {profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.display_name}</option>)}
          </NativeSelect>}
        </FormField>
        <FormField label={t('editorPublications.fields.role')}>
          {props => <NativeSelect {...props} {...form.register(`people.${index}.role`)}>
            {PUBLICATION_ROLES.map(value => <option key={value} value={value}>{t(`news.roles.${value}`)}</option>)}
          </NativeSelect>}
        </FormField>
        <Button type="button" variant="ghost" size="icon" aria-label={t('editorPublications.removeCredit')} onClick={() => people.remove(index)}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>)}
      {errors.people?.root?.message && <p role="alert" {...stylex.props(styles.error)}>{t(errors.people.root.message)}</p>}
      {errors.people?.message && <p role="alert" {...stylex.props(styles.error)}>{t(errors.people.message)}</p>}
      <div {...stylex.props(styles.actions)}>
        <Button type="button" variant="outline" layout="contextual" disabled={!profiles.length}
          onClick={() => people.append({ profile_id: '', role: 'author' })}>
          <Plus aria-hidden="true" />{t('editorPublications.addCredit')}
        </Button>
      </div>
    </fieldset>

    <fieldset disabled={busy} {...stylex.props(styles.fieldset)}>
      <legend {...stylex.props(styles.legend)}>{t('editorPublications.sections.sources')}</legend>
      <FormField label={t('editorPublications.fields.sources')} hint={t('editorPublications.hints.sources')} error={errors.sources?.message}>
        {props => <Textarea {...props} rows={4} className="font-mono" spellCheck={false} {...form.register('sources')} />}
      </FormField>
      <FormField label={t('editorPublications.fields.keyFacts')} hint={t('editorPublications.hints.keyFacts')} error={errors.key_facts?.message}>
        {props => <Textarea {...props} rows={4} className="font-mono" spellCheck={false} {...form.register('key_facts')} />}
      </FormField>
      <FormField label={t('editorPublications.fields.tags')} hint={t('editorPublications.hints.tags')} error={errors.tags?.message}>
        {props => <Input {...props} {...form.register('tags')} />}
      </FormField>
      <div {...stylex.props(styles.grid)}>
        <FormField label={t('editorPublications.fields.cover')} hint={t('editorPublications.hints.cover')} error={errors.cover_image_url?.message}>
          {props => <Input {...props} inputMode="url" {...form.register('cover_image_url')} />}
        </FormField>
        <FormField label={t('editorPublications.fields.coverAlt')} error={errors.cover_image_alt?.message}>
          {props => <Input {...props} {...form.register('cover_image_alt')} />}
        </FormField>
      </div>
    </fieldset>

    <fieldset disabled={busy} {...stylex.props(styles.fieldset)}>
      <legend {...stylex.props(styles.legend)}>{t('editorPublications.sections.translation')}</legend>
      <p {...stylex.props(styles.note)}>{t('editorPublications.hints.translation')}</p>
      <FormField label={t('editorPublications.fields.translationLanguage')}>
        {props => <NativeSelect {...props} value={target} onChange={event => setChosen(event.target.value as PublicationLocale)}>
          {others.map(value => <option key={value} value={value}>
            {languageName(value, i18n.language)}{form.getValues(`translations.${value}.title`).trim() ? ` · ${t('editorPublications.translated')}` : ''}
          </option>)}
        </NativeSelect>}
      </FormField>
      <div key={target} lang={target} {...stylex.props(styles.form)}>
        <FormField label={t('editorPublications.fields.title')} error={translationErrors?.title?.message}>
          {props => <Input {...props} {...form.register(`translations.${target}.title`)} />}
        </FormField>
        <FormField label={t('editorPublications.fields.summary')} error={translationErrors?.summary?.message}>
          {props => <Textarea {...props} rows={3} {...form.register(`translations.${target}.summary`)} />}
        </FormField>
        <FormField label={t('editorPublications.fields.body')} error={translationErrors?.body_html?.message}>
          {props => <Textarea {...props} rows={10} className="font-mono" {...form.register(`translations.${target}.body_html`)} />}
        </FormField>
      </div>
    </fieldset>

    <fieldset disabled={busy} {...stylex.props(styles.fieldset)}>
      <legend {...stylex.props(styles.legend)}>{t('editorPublications.sections.seo')}</legend>
      <FormField label={t('editorPublications.fields.seoTitle')} hint={`${seoTitle.length}/70`} error={errors.seo_title?.message}>
        {props => <Input {...props} maxLength={70} {...form.register('seo_title')} />}
      </FormField>
      <FormField label={t('editorPublications.fields.seoDescription')} hint={`${seoDescription.length}/170`} error={errors.seo_description?.message}>
        {props => <Textarea {...props} rows={2} maxLength={170} {...form.register('seo_description')} />}
      </FormField>
    </fieldset>

    {error && <p role="alert" {...stylex.props(styles.error)}>{error}</p>}
    <div {...stylex.props(styles.actions)}>
      <Button type="submit" layout="contextual" disabled={busy}>{t(busy ? 'editorPublications.saving' : 'editorPublications.save')}</Button>
      <Button type="button" variant="outline" layout="contextual" disabled={busy} onClick={onCancel}>{t('common.cancel')}</Button>
    </div>
  </form>;
}
