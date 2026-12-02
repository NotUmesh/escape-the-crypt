import { afterEach, describe, expect, it, vi } from 'vitest';
import { LETTER_READ_KEY, readFlag, writeFlag } from './guide-prefs';

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

describe('guide prefs', () => {
  it('reads back what it wrote, and clears it', () => {
    expect(readFlag(LETTER_READ_KEY)).toBe(false);
    writeFlag(LETTER_READ_KEY, true);
    expect(readFlag(LETTER_READ_KEY)).toBe(true);
    writeFlag(LETTER_READ_KEY, false);
    expect(readFlag(LETTER_READ_KEY)).toBe(false);
  });

  it('survives blocked storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } });
    expect(readFlag(LETTER_READ_KEY)).toBe(false);
    expect(() => writeFlag(LETTER_READ_KEY, true)).not.toThrow();
  });
});
