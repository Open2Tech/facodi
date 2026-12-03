import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { courseDiscoveries, discoveryEmblem, hasLegacyDiscoveryCaption } from '@/features/discoveries/catalog';
import { COURSE_EMBLEMS } from '@/entities/course/courseEmblem';
import { CourseEmblem } from '@/components/course/CourseEmblem';

it.each([
  ['neurociencias-cognitivas-neuropsicologia', 'Neurociências', /através da sinapse/],
  ['biologia', 'Biologia', /adenina.*timina/],
  ['engenharia-civil', 'Engenharia Civil', /treliça/],
  ['matematica-aplicada-economia-gestao', 'Matemática', /espiral/],
] as const)('opens the %s discovery with the keyboard and closes it on click', async (slug, title, text) => {
  await i18n.changeLanguage('pt');
  renderWithProviders(<CourseEmblem detail course={{ slug, title }} />);
  const button = screen.getByRole('button', { name: `Descobrir o símbolo de ${title}` });
  const caption = screen.getByText(text);
  const user = userEvent.setup();
  expect(caption).not.toBeVisible();
  await user.tab();
  await user.keyboard('{Enter}');
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(caption).toBeVisible();
  await user.click(button);
  expect(caption).not.toBeVisible();
});

it('keeps catalog symbols and the fallback for new courses decorative', () => {
  renderWithProviders(<>
    <CourseEmblem course={{ slug: 'psicologia', title: 'Psicologia' }} />
    <CourseEmblem detail course={{ slug: 'novo', title: 'Novo curso' }} />
  </>);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('keeps the biology DNA icon decorative in catalogue cards but interactive on the course page', async () => {
  await i18n.changeLanguage('pt');
  renderWithProviders(<>
    <CourseEmblem course={{ slug: 'biologia', title: 'Biologia' }} />
    <CourseEmblem detail course={{ slug: 'biologia', title: 'Biologia' }} />
  </>);
  const icon = screen.getByRole('button', { name: 'Descobrir o símbolo de Biologia' });
  expect(icon).toHaveAttribute('aria-expanded', 'false');
  await userEvent.setup().click(icon);
  expect(icon).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText(/adenina.*timina/)).toBeVisible();
});

it('renders a configured emblem for a new course without granting a discovery', () => {
  const { container } = renderWithProviders(<CourseEmblem detail course={{
    slug: 'new-science-course', title: 'Novo curso',
    metadata: { presentation: { emblem: 'biochemistry' } },
  }} />);
  expect(container.querySelector('[data-emblem="biochemistry"]')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('does not replace the artwork of an existing discovery with unrelated metadata', () => {
  const { container } = renderWithProviders(<CourseEmblem detail course={{
    slug: 'biologia', title: 'Biologia',
    metadata: { presentation: { emblem: 'accounting' } },
  }} />);
  expect(container.querySelector('[data-emblem="biology"]')).toBe(screen.getByRole('button'));
});


it.each(Object.entries(courseDiscoveries))('provides an accessible, localized discovery for %s', async (id, slug) => {
  await i18n.changeLanguage('pt');
  localStorage.clear();
  const discovery = id as keyof typeof courseDiscoveries;
  expect(COURSE_EMBLEMS).toContain(discoveryEmblem(discovery));
  const captionKey = hasLegacyDiscoveryCaption(discovery) ? 'course.emblem.' + id : 'discoveries.messages.' + id;
  for (const language of ['pt', 'en', 'es', 'fr']) {
    expect(i18n.getFixedT(language)(captionKey)).not.toBe(captionKey);
    expect(i18n.getFixedT(language)('discoveries.hints.' + id)).not.toBe('discoveries.hints.' + id);
  }
  renderWithProviders(<CourseEmblem detail course={{ slug, title: slug }} />);
  const button = screen.getByRole('button', { name: i18n.t('course.emblem.discover', { course: slug }) });
  expect(button).toHaveAttribute('aria-expanded', 'false');
  await userEvent.setup().click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText(i18n.t(captionKey))).toBeVisible();
  expect(JSON.parse(localStorage.getItem('facodi.discoveries.v1') ?? '[]')).toContain(id);
  localStorage.clear();
});
