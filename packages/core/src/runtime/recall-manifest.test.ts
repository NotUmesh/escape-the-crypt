import { describe, expect, it } from 'vitest';
import { buildManifest } from '../test-support/manifest-fixture';
import { isEvent } from './event-guard';
import { parseManifest } from './manifest-schema';

// final-recall-sigils tasks 1.2 and 1.3: the optional word on the manifest, and the four events' guard.
describe('recallWord on the manifest', () => {
  const plain = JSON.parse(JSON.stringify(buildManifest())) as Record<string, unknown>;

  it('accepts a manifest without the field, and the fixture adds none', () => {
    expect('recallWord' in plain).toBe(false);
    const parsed = parseManifest(plain);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect('recallWord' in parsed.value).toBe(false);
  });

  it.each(['HEART', 'HTTPS', 'PRESS', 'ABCD', 'ABCDEFGH'])('accepts %s', (recallWord) => {
    const parsed = parseManifest({ ...plain, recallWord });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.recallWord).toBe(recallWord);
    expect(buildManifest({ recallWord }).recallWord).toBe(recallWord);
  });

  it.each([['abc'], ['ABC'], ['ABCDEFGHI'], ['HEART1'], ['heart'], ['HE RT'], [null], [5]])('rejects %p', (recallWord) => {
    expect(parseManifest({ ...plain, recallWord }).ok).toBe(false);
  });
});

describe('isEvent for the recall events', () => {
  it.each([
    { kind: 'RecallSigilPlaced', sigilId: 'sigil-0', slotIndex: 0 },
    { kind: 'RecallSigilPlaced', sigilId: 'sigil-4', slotIndex: 7 },
    { kind: 'RecallSigilReturned', slotIndex: 3 },
    { kind: 'RecallHelpUsed' },
    { kind: 'RecallSkipped' },
  ])('accepts %o', (event) => {
    expect(isEvent(event)).toBe(true);
  });

  it.each([
    { kind: 'RecallSigilPlaced', slotIndex: 0 },
    { kind: 'RecallSigilPlaced', sigilId: 3, slotIndex: 0 },
    { kind: 'RecallSigilPlaced', sigilId: 'sigil-0' },
    { kind: 'RecallSigilPlaced', sigilId: 'sigil-0', slotIndex: -1 },
    { kind: 'RecallSigilPlaced', sigilId: 'sigil-0', slotIndex: 1.5 },
    { kind: 'RecallSigilPlaced', sigilId: 'sigil-0', slotIndex: '1' },
    { kind: 'RecallSigilReturned' },
    { kind: 'RecallSigilReturned', slotIndex: -2 },
    { kind: 'RecallSigilReturned', slotIndex: 0.5 },
    { kind: 'RecallSigilReturned', slotIndex: '0' },
  ])('refuses %o', (event) => {
    expect(isEvent(event)).toBe(false);
  });
});
