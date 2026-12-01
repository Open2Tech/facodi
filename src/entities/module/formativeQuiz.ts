export type FormativeQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
};
export type FormativeQuiz = { version: 1; questions: FormativeQuestion[] };
const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));
const nonblank = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

/** Public editorial practice only: reject malformed content rather than guessing answers. */
export function parseFormativeQuiz(metadata: unknown): FormativeQuiz | null {
  if (!record(metadata) || !record(metadata.formative_quiz)) return null;
  const raw = metadata.formative_quiz;
  if (raw.version !== 1 || !Array.isArray(raw.questions) || raw.questions.length < 1 || raw.questions.length > 12) return null;
  const questions: FormativeQuestion[] = [];
  const ids = new Set<string>();
  for (const q of raw.questions) {
    if (!record(q) || !nonblank(q.id, 80) || ids.has(q.id) || !nonblank(q.prompt, 1000) ||
        !nonblank(q.explanation, 2000) || !Array.isArray(q.options) || q.options.length < 2 || q.options.length > 5 ||
        !q.options.every((option: unknown) => nonblank(option, 500)) ||
        new Set(q.options.map((option: string) => option.trim())).size !== q.options.length ||
        typeof q.correct !== 'number' || !Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length) return null;
    ids.add(q.id);
    questions.push({ id: q.id, prompt: q.prompt, options: [...q.options] as string[], correct: q.correct, explanation: q.explanation });
  }
  return { version: 1, questions };
}
