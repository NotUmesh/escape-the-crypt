/** State of the final recall puzzle at the final door (final-recall-sigils). Plain JSON only. */
export type RecallStatus = 'pending' | 'solved' | 'skipped';

export interface SigilState {
  /** `sigil-${position}`. */
  readonly sigilId: string;
  /** Index in the word. */
  readonly position: number;
  /** `word[position]`. */
  readonly letter: string;
  readonly origin: 'station' | 'preplaced';
  /** The Lock_Slot that dropped it, or null for a preplaced sigil. */
  readonly slotId: string | null;
  readonly brightness: 'bright' | 'cracked';
}

export interface RecallState {
  readonly word: string;
  readonly status: RecallStatus;
  readonly helpCount: number;
  /** By position; length equals the word's length. */
  readonly sigils: readonly SigilState[];
  /** Length equals the word's length; a sigilId or null. */
  readonly slots: readonly (string | null)[];
}

/** The Autopsy line's label for the puzzle. */
export type RecallLabel = 'arranged' | 'placed with help' | 'skipped';
