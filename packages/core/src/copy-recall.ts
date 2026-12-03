import { CRYPT_KEEPER_COPY } from './copy-crypt-keeper';
import type { RecallLabel } from './runtime/recall-types';

/** "The Rune Tablet" reads "the Rune Tablet" inside a sentence. */
function inSentence(stationName: string): string {
  return stationName.replace(/^The /, 'the ');
}

/**
 * Fixed copy for the final recall at the final door (final-recall-sigils, Requirement 11). Plain,
 * kind, never generated. No line says a placement is wrong, and none says the puzzle shows what
 * was learned. The two captions are the Crypt Keeper's lines.
 */
export const RECALL_COPY = {
  title: 'THE FINAL RECALL',
  intro: 'Each station you settled dropped a sigil. Put them in order to wake the seals.',
  slotsLabel: 'Slots',
  trayLabel: 'Sigils in the tray',
  trayEmpty: 'Every sigil is in a slot.',
  help: 'Place one sigil',
  skip: 'Skip the recall',
  returnToTray: 'Return to tray',
  continueToSeals: 'Continue to the seals',
  picked: 'Picked',
  placeHere: 'Place here',
  fixed: 'Fixed',
  bright: 'bright',
  cracked: 'cracked',
  solvedLine: (word: string): string => `${word}. The seals are awake.`,
  /** "Sigil H, bright, from the Rune Tablet, in the tray". */
  traySigilName: (letter: string, brightness: 'bright' | 'cracked', stationName: string | null): string =>
    `Sigil ${letter}, ${brightness}${stationName === null ? '' : `, from ${inSentence(stationName)}`}, in the tray`,
  /** "Sigil T, cracked, fixed in slot 5 of 5". */
  fixedSigilName: (letter: string, slot: number, total: number): string =>
    `Sigil ${letter}, cracked, fixed in slot ${slot} of ${total}`,
  /** "Slot 2 of 5, empty" or "Slot 2 of 5, holds sigil E". */
  slotName: (slot: number, total: number, letter: string | null): string =>
    `Slot ${slot} of ${total}, ${letter === null ? 'empty' : `holds sigil ${letter}`}`,
  /** Starts with the visible "Return to tray", so the name holds the label. */
  returnName: (letter: string, slot: number): string => `Return to tray: sigil ${letter} from slot ${slot}`,
  announce: {
    picked: (letter: string): string => `Sigil ${letter} picked. Choose a slot.`,
    cancelled: 'Pick cancelled.',
    placed: (letter: string, slot: number): string => `Sigil ${letter} placed in slot ${slot}.`,
    returned: (letter: string): string => `Sigil ${letter} back in the tray.`,
    helped: (slot: number): string => `A sigil was placed for you in slot ${slot}.`,
    solved: 'The recall is complete. The seals are awake.',
    skipped: 'The recall was skipped. The seals are awake.',
  },
  /** The Autopsy line, outside the outcome counts: "Final recall: HEART (arranged)". */
  autopsyLine: (word: string, label: RecallLabel): string => `Final recall: ${word} (${label})`,
  autopsyLabels: { arranged: 'arranged', helped: 'placed with help', skipped: 'skipped' },
  /** Shown as the card opens, then when the seals become active. */
  captions: { open: CRYPT_KEEPER_COPY.finalDoor, seals: CRYPT_KEEPER_COPY.seals },
} as const;
