import { describe, expect, it } from 'vitest';
import { formSelectClass } from './formSelectClass';

describe('formSelectClass', () => {
  it('keeps native selects within narrow columns with accessible focus and disabled states', () => {
    expect(formSelectClass.split(' ')).toEqual(expect.arrayContaining(['h-11', 'min-w-0', 'max-w-full', 'focus-visible:ring-2', 'disabled:opacity-50']));
  });
});
