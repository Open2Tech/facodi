import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { CourseEmblem } from '@/components/course/CourseEmblem';
import { challengeAnswers } from '@/features/discoveries/challenges';
import pt from '@/i18n/locales/pt.json';
import en from '@/i18n/locales/en.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';

it('lets a student retry and learn without modifying the discovery reward or academic progress', async () => {
  await i18n.changeLanguage('pt');
  localStorage.clear();
  const user = userEvent.setup();
  renderWithProviders(<CourseEmblem detail course={{ slug: 'engenharia-mecanica', title: 'Engenharia Mecânica' }} />);
  await user.click(screen.getByRole('button', { name: 'Descobrir o símbolo de Engenharia Mecânica' }));
  const saved = localStorage.getItem('facodi.discoveries.v1');
  expect(JSON.parse(saved ?? '[]')).toEqual(['mechanicalEngineering']);
  await user.click(screen.getByText('Experimenta o microdesafio'));
  await user.click(screen.getByRole('button', { name: 'Três vezes maior' }));
  expect(screen.getByText('Ainda não. Experimenta a outra opção.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Um terço da primeira' }));
  expect(screen.getByText(/A razão das velocidades é/)).toBeVisible();
  expect(localStorage.getItem('facodi.discoveries.v1')).toBe(saved);
  localStorage.clear();
});

it('provides complete localized challenge data and valid answer options for all registered micro-challenges', () => {
  expect(Object.keys(challengeAnswers)).toHaveLength(48);
  for (const locale of [pt,en,es,fr]) {
    const challenges: Record<string, { question: string; a: string; b: string; explanation: string }> = locale.discoveries.challenges;
    expect(Object.keys(challenges).sort()).toEqual(Object.keys(challengeAnswers).sort());
    for (const [id, answer] of Object.entries(challengeAnswers)) {
      expect(['a','b']).toContain(answer);
      expect(Object.values(challenges[id]).every(text => text.trim())).toBe(true);
      expect(challenges[id].a).not.toBe(challenges[id].b);
    }
  }
});
