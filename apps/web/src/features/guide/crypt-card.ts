import { FRONT_OF_HOUSE_COPY, RUN_SETUP_COPY, sampleCardLine, sampleIdForManifestId } from '@escape-the-crypt/core';
import type { CryptManifest, LockType } from '@escape-the-crypt/core';
import { sampleTitleFor } from '../desk/sample-list';
import { buildCryptForSample, sampleLengthFor } from '../crypt/sample-sources';

/** What the guide shows before a descent: the card line, and the stations this crypt uses. */
export interface CryptCard {
  readonly line: string;
  readonly types: readonly LockType[];
}

export function cardFromManifest(manifest: CryptManifest, title: string, lengthLabel: string | null): CryptCard {
  const slots = manifest.rooms.flatMap((room) => room.lockSlots);
  const types = [...new Set(slots.map((slot) => slot.stationType))];
  return { line: sampleCardLine(title, lengthLabel, manifest.rooms.length, slots.length), types };
}

/** The card for a bundled sample. Null if the sample cannot be built, and then no guide is shown. */
export function sampleCardFor(id: string | undefined): CryptCard | null {
  const built = buildCryptForSample(id)();
  if (!built.ok) return null;
  return cardFromManifest(built.value.manifest, sampleTitleFor(id), RUN_SETUP_COPY.lengths[sampleLengthFor(id)].label);
}

/** The card for a saved crypt about to be continued. */
export function cardForSaved(manifest: CryptManifest, source: 'sample' | 'generated'): CryptCard {
  if (source === 'generated') return cardFromManifest(manifest, FRONT_OF_HOUSE_COPY.book.fromNotes, null);
  const id = sampleIdForManifestId(manifest.manifestId) ?? undefined;
  return cardFromManifest(manifest, sampleTitleFor(id), RUN_SETUP_COPY.lengths[sampleLengthFor(id)].label);
}
