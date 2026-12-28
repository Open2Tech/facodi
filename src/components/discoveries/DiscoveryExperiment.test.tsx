import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { DiscoveryExperiment } from '@/components/discoveries/DiscoveryExperiment';
import { CourseEmblem } from '@/components/course/CourseEmblem';
import { discoveryExperiments, discoveryExperimentTranslationKey, type ExperimentId } from '@/features/discoveries/experiments';

it('computes the simplified models at their initial and boundary values', () => {
  expect(Object.keys(discoveryExperiments)).toHaveLength(38);
  expect(discoveryExperiments.accounting.values(100)).toEqual([1000, 1000]);
  expect(discoveryExperiments.schoolBrazil.values(20)[0]).toBeCloseTo(64);
  expect(discoveryExperiments.schoolBrazil.values(20)[1]).toBe(60);
  expect(discoveryExperiments.civil.values(3)).toEqual([70, 30]);
  expect(discoveryExperiments.webInformatics.values(10)).toEqual([80, 8]);
  expect(discoveryExperiments.marineBiology.values(100)).toEqual([35, 35]);
  expect(discoveryExperiments.cinema.values(12)).toEqual([120, 240]);
  expect(discoveryExperiments.cinema.values(24)).toEqual([240, 240]);
  expect(discoveryExperiments.cinema.values(60)).toEqual([600, 240]);
  expect(discoveryExperiments.mechanicalEngineering.values(45)).toEqual([120, 40]);
  expect(discoveryExperiments.mechanicalEngineering.values(15)).toEqual([120, 120]);
  expect(discoveryExperiments.mathematics.values(0)).toEqual([0, 100]);
  expect(discoveryExperiments.mathematics.values(20)).toEqual([100, 100]);
  expect(discoveryExperiments.logistics.values(4)).toEqual([32, 80]);
  expect(discoveryExperiments.production.values(12)).toEqual([12, 15]);
  expect(discoveryExperiments.production.values(25)).toEqual([15, 15]);
  expect(discoveryExperiments.astronomy.values(10)).toEqual([1, 99]);
  expect(discoveryExperiments.electronics.values(5)).toEqual([50, 100]);
  expect(discoveryExperiments.biology.values(40)).toEqual([40, 60]);
  expect(discoveryExperiments.economy.values(10)).toEqual([50, 50]);
  expect(discoveryExperiments.computing.values(64)).toEqual([64, 7]);
  expect(discoveryExperiments.networking.values(26)).toEqual([64, 62]);
  expect(discoveryExperiments.networking.values(30)).toEqual([4, 2]);
  for (const model of Object.values(discoveryExperiments)) {
    for (let value = model.min; value <= model.max; value += model.step) {
      expect(model.values(value).every(metric => Number.isFinite(metric) && metric >= 0 && metric <= model.scale)).toBe(true);
    }
  }
});

it('uses the same localized explanation only for shared models', () => {
  const ids = Object.keys(discoveryExperiments) as ExperimentId[];
  for (const id of ids) {
    const key = discoveryExperimentTranslationKey(id) as ExperimentId;
    expect(discoveryExperiments[key]).toBe(discoveryExperiments[id]);
    expect(discoveryExperimentTranslationKey(key)).toBe(key);
  }
});

it('provides complete localized experiment labels in all four languages', () => {
  for (const language of ['pt', 'en', 'es', 'fr']) {
    const translate = i18n.getFixedT(language);
    for (const id of Object.keys(discoveryExperiments) as ExperimentId[]) {
      for (const field of ['title', 'input', 'first', 'second', 'explanation']) {
        const key = 'discoveryExperiments.' + discoveryExperimentTranslationKey(id) + '.' + field;
        expect(translate(key)).not.toBe(key);
        expect(translate(key).trim()).not.toBe('');
      }
    }
  }
});

it('changes and resets a model without granting extra rewards', async () => {
  await i18n.changeLanguage('pt');
  localStorage.clear();
  const user = userEvent.setup();
  renderWithProviders(<CourseEmblem detail course={{ slug: 'engenharia-mecanica', title: 'Engenharia Mecânica' }} />);
  await user.click(screen.getByRole('button', { name: 'Descobrir o símbolo de Engenharia Mecânica' }));
  const saved = localStorage.getItem('facodi.discoveries.v1');
  await user.click(screen.getByText('Experimenta no laboratório'));
  const slider = screen.getByRole('slider');
  expect(slider).toHaveValue('45');
  const metrics = slider.closest('details')!;
  expect(within(metrics).getByText('40')).toBeVisible();
  fireEvent.change(slider, { target: { value: '30' } });
  expect(within(metrics).getByText('60')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Repor valor' }));
  expect(slider).toHaveValue('45');
  expect(within(metrics).getByText('40')).toBeVisible();
  expect(localStorage.getItem('facodi.discoveries.v1')).toBe(saved);
  localStorage.clear();
});

it('does not render a placeholder for courses without an experiment', () => {
  const { container } = renderWithProviders(<DiscoveryExperiment discovery="german" />);
  expect(container.querySelector('details')).toBeNull();
});
