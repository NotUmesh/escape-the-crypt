import { FRONT_OF_HOUSE_COPY, formatShelfDate, sampleIdForManifestId } from '@escape-the-crypt/core';
import { savedTitle } from './crypt-titles';
import { sampleTitleFor } from './sample-list';

/**
 * One saved crypt on this device. The shape `listShelf` in `state/storage` is asked to return;
 * until it exists, `use-shelf.ts` builds at most one from the latest active run.
 */
export interface ShelfEntry {
  readonly manifestId: string;
  /** The run to continue, or null when the crypt has no run that can be opened. */
  readonly runId: string | null;
  readonly status: 'active' | 'escaped' | 'left';
  /** Epoch ms of the latest run. */
  readonly createdAt: number;
  readonly source: 'sample' | 'generated';
  readonly roomCount: number;
  /** Concepts still due for review. Absent when it is not known, and then nothing is shown. */
  readonly dueConceptCount?: number;
}

/** A sample the hub offers. Building and restoring it is the sample registry's job, not the hub's. */
export interface SampleEntry {
  readonly id: string;
  readonly title: string;
}

export interface BookLabel {
  readonly title: string;
  readonly meta: string;
  readonly status: string;
  readonly reviewDue: string | null;
}

/**
 * What the spine and the card say about a crypt. Never a file name. A crypt from notes shows the
 * title the learner gave it, or else "Notes crypt N", numbered oldest first among the crypts on `shelf`.
 */
export function bookLabel(entry: ShelfEntry, shelf: readonly ShelfEntry[] = [entry]): BookLabel {
  const copy = FRONT_OF_HOUSE_COPY.book;
  const due = entry.dueConceptCount;
  return {
    // A sample is named by its own title too, so two saved samples can be told apart.
    title: entry.source === 'sample' ? sampleTitle(entry.manifestId) : savedTitle(entry.manifestId) ?? copy.notesTitle(notesNumber(entry, shelf)),
    meta: `${formatShelfDate(entry.createdAt)} · ${copy.rooms(entry.roomCount)}`,
    status: copy.status[entry.status],
    reviewDue: due === undefined || due <= 0 ? null : copy.reviewDue(due),
  };
}

/** A stable key for a crypt on the shelf. */
export function shelfKey(entry: ShelfEntry): string {
  return entry.manifestId;
}

/** "The human heart · Sample crypt", or just "Sample crypt" for a sample this build no longer knows. */
function sampleTitle(manifestId: string): string {
  const id = sampleIdForManifestId(manifestId);
  const label = FRONT_OF_HOUSE_COPY.book.sample;
  return id === null ? label : `${sampleTitleFor(id)} · ${label}`;
}

/** 1 for the oldest crypt from notes on the shelf, 2 for the next, and so on. */
function notesNumber(entry: ShelfEntry, shelf: readonly ShelfEntry[]): number {
  const older = shelf.filter((other) => other.source === 'generated' && other.manifestId !== entry.manifestId
    && (other.createdAt < entry.createdAt || (other.createdAt === entry.createdAt && other.manifestId < entry.manifestId)));
  return older.length + 1;
}
