import { describe, expect, it } from 'vitest';
import { parseFormativeQuiz } from './formativeQuiz';
const question = { id: 'q1', prompt: '2+2?', options: ['3', '4'], correct: 1, explanation: '2+2=4.' };
const wrap = (questions: unknown[]) => ({ formative_quiz: { version: 1, questions } });
describe('parseFormativeQuiz', () => {
  it('accepts a valid quiz', () => expect(parseFormativeQuiz(wrap([question]))?.questions).toEqual([question]));
  it('rejects missing and malformed quizzes', () => {
    expect(parseFormativeQuiz(null)).toBeNull();
    expect(parseFormativeQuiz({})).toBeNull();
    expect(parseFormativeQuiz(wrap([]))).toBeNull();
    expect(parseFormativeQuiz(wrap([{ ...question, correct: 2 }]))).toBeNull();
    expect(parseFormativeQuiz(wrap([{ ...question, options: ['4', '4'] }]))).toBeNull();
    expect(parseFormativeQuiz(wrap([question, question]))).toBeNull();
    expect(parseFormativeQuiz(wrap([{ ...question, explanation: ' ' }]))).toBeNull();
  });
});
