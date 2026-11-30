import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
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
