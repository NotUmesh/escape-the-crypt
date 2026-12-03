import type { ReactNode } from 'react';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import type { CryptManifest } from '@escape-the-crypt/core';
import type { JobStageCounts } from '../generate/generation-flow';

/** The rows of the stone bar, in pipeline order. `locksPlaced` comes from the finished crypt. */
export const DIG_COUNT_ROWS = ['conceptsFound', 'questionsDrafted', 'rejectedNotInNotes', 'setAsideByReview', 'locksPlaced'] as const;
export type DigCountRow = (typeof DIG_COUNT_ROWS)[number];

/** Room lock slots across the crypt: the same count the sample cards show. */
export function locksPlacedIn(manifest: CryptManifest): number {
  return manifest.rooms.reduce((sum, room) => sum + room.lockSlots.length, 0);
}

/**
 * The number each row shows, or null while its stage has not finished (or the worker predates
 * counts). Only whole, non-negative numbers are shown. `rejectedByChecks` is never shown: the row
 * says "answer not in your notes", which only `rejectedNotInNotes` counts.
 */
export function digCountValues(
  counts: JobStageCounts | undefined,
  manifest: CryptManifest | null,
): Readonly<Record<DigCountRow, number | null>> {
  const real = (value: number | undefined): number | null =>
    value !== undefined && Number.isInteger(value) && value >= 0 ? value : null;
  return {
    conceptsFound: real(counts?.conceptsFound),
    questionsDrafted: real(counts?.questionsDrafted),
    rejectedNotInNotes: real(counts?.rejectedNotInNotes),
    setAsideByReview: real(counts?.setAsideByReview),
    locksPlaced: manifest === null ? null : locksPlacedIn(manifest),
  };
}

/**
 * The stage counts, one row each: the label always, its number once that stage has finished.
 * A plain list, not a live region: counts ticking up are never announced.
 */
export function DigCounts({ counts, manifest }: {
  readonly counts: JobStageCounts | undefined;
  readonly manifest: CryptManifest | null;
}): ReactNode {
  const copy = FRONT_OF_HOUSE_COPY.dig;
  const values = digCountValues(counts, manifest);
  return (
    <ul className="dig-counts" aria-label={copy.countsLabel} data-testid="dig-counts">
      {DIG_COUNT_ROWS.map((row) => (
        <li key={row} className="dig-count" data-count={row} data-known={values[row] !== null}>
          <span className="dig-count__label">{copy.counts[row]}</span>
          {values[row] === null ? null : <>{' '}<span className="dig-count__value">{values[row]}</span></>}
        </li>
      ))}
    </ul>
  );
}
