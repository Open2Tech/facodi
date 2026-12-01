import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { ModuleFormativeQuiz } from './ModuleFormativeQuiz';
const quiz = { version: 1 as const, questions: [{ id: 'q1', prompt: '2+2?', options: ['3', '4'], correct: 1, explanation: '2+2=4.' }] };
beforeEach(async () => { await i18n.changeLanguage('pt'); });
describe('ModuleFormativeQuiz', () => {
  it('hides the solution until the learner answers and checks; supports retry', () => {
    renderWithProviders(<ModuleFormativeQuiz quiz={quiz} />);
    const check = screen.getByRole('button', { name: 'Verificar respostas' });
    expect(check).toBeDisabled();
    expect(screen.queryByText('2+2=4.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '3' }));
    expect(check).toBeEnabled();
    fireEvent.click(check);
    expect(screen.getByText('2+2=4.')).toBeInTheDocument();
    expect(screen.getByText('Revê esta resposta.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('0/1');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(screen.getByRole('radio', { name: '3' })).not.toBeChecked();
    expect(screen.queryByText('2+2=4.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '4' }));
    fireEvent.click(screen.getByRole('button', { name: 'Verificar respostas' }));
    expect(screen.getByRole('status')).toHaveTextContent('1/1');
  });
  it('does not count inherited object property names as answered questions', () => {
    renderWithProviders(<ModuleFormativeQuiz quiz={{ ...quiz, questions: [{ ...quiz.questions[0], id: 'constructor' }] }} />);
    expect(screen.getByRole('button', { name: 'Verificar respostas' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('0/1');
    fireEvent.click(screen.getByRole('radio', { name: '4' }));
    expect(screen.getByRole('button', { name: 'Verificar respostas' })).toBeEnabled();
  });
});
