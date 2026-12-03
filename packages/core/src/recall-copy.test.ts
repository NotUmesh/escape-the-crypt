import { describe, expect, it } from 'vitest';
import { BANNED_COPY_PHRASES } from './copy';
import { CRYPT_KEEPER_COPY } from './copy-crypt-keeper';
import { RECALL_COPY } from './copy-recall';

/** Every fixed string, plus every builder called with sample arguments. */
function strings(): string[] {
  const c = RECALL_COPY;
  const only = (values: readonly unknown[]): string[] => values.filter((v): v is string => typeof v === 'string');
  return [
    ...only(Object.values(c)),
    ...only(Object.values(c.announce)),
    ...Object.values(c.autopsyLabels),
    ...Object.values(c.captions),
    c.solvedLine('HEART'),
    c.traySigilName('E', 'cracked', 'The Seance Board'),
    c.traySigilName('E', 'bright', null),
    c.fixedSigilName('T', 5, 5),
    c.slotName(1, 5, 'H'),
    c.slotName(1, 5, null),
    c.returnName('E', 2),
    c.announce.picked('E'),
    c.announce.placed('E', 2),
    c.announce.returned('E'),
    c.announce.helped(3),
    c.autopsyLine('HEART', 'skipped'),
  ];
}
describe('final recall copy', () => {
  it('names the card, the help and the skip as the spec says', () => {
    expect(RECALL_COPY.title).toBe('THE FINAL RECALL');
    expect(RECALL_COPY.help).toBe('Place one sigil');
    expect(RECALL_COPY.skip).toBe('Skip the recall');
    expect(RECALL_COPY.returnToTray).toBe('Return to tray');
  });

  it('builds the accessible names of the design', () => {
    expect(RECALL_COPY.traySigilName('H', 'bright', 'The Rune Tablet')).toBe('Sigil H, bright, from the Rune Tablet, in the tray');
    expect(RECALL_COPY.fixedSigilName('T', 5, 5)).toBe('Sigil T, cracked, fixed in slot 5 of 5');
    expect(RECALL_COPY.slotName(2, 5, null)).toBe('Slot 2 of 5, empty');
    expect(RECALL_COPY.slotName(2, 5, 'E')).toBe('Slot 2 of 5, holds sigil E');
  });

  it('announces as the design says, and never that a placement is wrong', () => {
    expect(RECALL_COPY.announce.placed('E', 2)).toBe('Sigil E placed in slot 2.');
    expect(RECALL_COPY.announce.returned('E')).toBe('Sigil E back in the tray.');
    expect(RECALL_COPY.announce.helped(1)).toBe('A sigil was placed for you in slot 1.');
    expect(RECALL_COPY.announce.solved).toBe('The recall is complete. The seals are awake.');
    expect(RECALL_COPY.announce.skipped).toBe('The recall was skipped. The seals are awake.');
    for (const line of strings()) expect(line.toLowerCase()).not.toMatch(/\bwrong\b|\bincorrect\b|\bmistake\b/);
  });

  it('writes the Autopsy line with its three labels', () => {
    expect(RECALL_COPY.autopsyLine('HEART', 'arranged')).toBe('Final recall: HEART (arranged)');
    expect(RECALL_COPY.autopsyLine('HEART', 'placed with help')).toBe('Final recall: HEART (placed with help)');
    expect(RECALL_COPY.autopsyLine('HEART', 'skipped')).toBe('Final recall: HEART (skipped)');
  });

  it('uses the Crypt Keeper captions', () => {
    expect(RECALL_COPY.captions.open).toBe(CRYPT_KEEPER_COPY.finalDoor);
    expect(RECALL_COPY.captions.open.startsWith('The final recall')).toBe(true);
    expect(RECALL_COPY.captions.seals).toBe('Every seal is something you were taught.');
  });

  it('uses none of the language we never use, and claims nothing about learning', () => {
    for (const line of strings()) {
      for (const phrase of BANNED_COPY_PHRASES) expect(line.toLowerCase()).not.toContain(phrase.toLowerCase());
      expect(line.toLowerCase()).not.toMatch(/\blearned\b|\bretained\b|\bremember(ed)?\b/);
    }
  });
});
