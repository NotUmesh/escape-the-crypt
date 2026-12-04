import { describe, expect, it } from 'vitest';
import { ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import { answerShape } from './rune-cipher-panel';

describe('a rune answer of more than one word', () => {
  it('is counted in letters per word, not characters', () => {
    // "left ventricle" is 14 characters, 13 letters, 2 words.
    expect(answerShape({ answer: 'left ventricle' }, 14)).toEqual([4, 9]);
    expect(answerShape({ answer: 'left ventricle' }, 13)).toEqual([4, 9]);
    expect(ROOM_PLAY_LABELS.runeLetterCount(13, 2)).toBe('The answer has 13 letters in 2 words.');
    expect(ROOM_PLAY_LABELS.runeHint('l', 13, 2)).toBe('Hint: the answer starts with "l" and has 13 letters in 2 words.');
  });
  it('leaves one-word answers, unknown payloads and mismatched lengths alone', () => {
    expect(answerShape({ answer: 'chest' }, 5)).toBeNull();
    expect(answerShape({ answer: 'left ventricle' }, 9)).toBeNull();
    expect(answerShape(null, 14)).toBeNull();
    expect(answerShape({ answer: 'left ventricle' }, null)).toBeNull();
    expect(ROOM_PLAY_LABELS.runeLetterCount(5)).toBe('The answer has 5 letters.');
    expect(ROOM_PLAY_LABELS.runeLetterCount(1)).toBe('The answer has 1 letter.');
  });
});
