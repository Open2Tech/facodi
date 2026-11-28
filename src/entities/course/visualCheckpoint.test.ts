import { describe, expect, it } from 'vitest';
import { readCheckpoint, readVisualCheckpoint } from './lessonReader';

const question = { question: 'Which field identifies the source?', choices: [
  { label: 'Reference', correct: true, explanation: 'Trace the original record.' },
  { label: 'Color', correct: false, explanation: 'Color is not a reference.' },
] };
describe('visual checkpoint', () => {
  it('preserves the regular checkpoint separately', () => {
    expect(readVisualCheckpoint({ visual_checkpoint: question })).toEqual(question);
    expect(readCheckpoint({ visual_checkpoint: question })).toBeUndefined();
    expect(readCheckpoint({ checkpoint: question, visual_checkpoint: question })).toEqual(question);
  });
  it('ignores missing or invalid visual checkpoints', () => {
    expect(readVisualCheckpoint(null)).toBeUndefined();
    expect(readVisualCheckpoint({ visual_checkpoint: { ...question, choices: question.choices.map(choice => ({ ...choice, correct: true })) } })).toBeUndefined();
    expect(readVisualCheckpoint({ visual_checkpoint: { ...question, choices: [] } })).toBeUndefined();
  });
});
