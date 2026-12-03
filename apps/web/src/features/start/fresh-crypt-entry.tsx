import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { runSettingsFor } from '@escape-the-crypt/core';
import type { BuiltCrypt } from '../../state/room-binding';
import { loadCrypt } from '../../state/storage/crypt-repository';
import { notesChunks } from '../../state/storage/notes-chunks';
import type { RestoreDeps } from '../../state/storage/restore-run';
import type { StorageErrorKind } from '../../state/storage/storage-error';
import { CONTINUE_LABEL, RESUME_GROUP_LABEL } from './resume-entry';

/** What a crypt with no run says when it cannot be opened. There is no run to start again from. */
export function freshFailureText(kind: StorageErrorKind): string {
  return kind === 'notes-unavailable'
    ? 'The notes for this crypt are missing from this device, so it cannot be opened. Bring your notes again to make a new one.'
    : 'This crypt could not be opened on this device. Bring your notes again to make a new one.';
}

/**
 * Loads a saved generated crypt that has no run yet (it was ready but never entered) and rebuilds its
 * citations from the notes on this device. Reads only. It plays with the length and difficulty kept
 * on the record; an older record without them plays at the defaults (Apprentice).
 */
export async function loadFreshCrypt(deps: RestoreDeps, manifestId: string): Promise<{ ok: true; value: BuiltCrypt } | { ok: false; kind: StorageErrorKind }> {
  const record = await loadCrypt(deps.factory, manifestId);
  if (!record.ok) return { ok: false, kind: record.error.kind };
  const chunks = await notesChunks(deps, record.value);
  if (!chunks.ok) return { ok: false, kind: chunks.error.kind };
  return {
    ok: true,
    value: {
      manifest: record.value.manifest,
      content: record.value.content,
      chunks: chunks.value,
      source: 'notes',
      ...(record.value.documentDigest === undefined ? {} : { documentDigest: record.value.documentDigest }),
      ...(record.value.difficulty === undefined && record.value.length === undefined ? {} : {
        settings: runSettingsFor(record.value.length ?? 'short', record.value.difficulty ?? 'apprentice'),
      }),
    },
  };
}

export interface FreshCryptEntryProps {
  readonly deps: RestoreDeps;
  readonly manifestId: string;
  /** Called with the crypt, ready to start a first run. */
  readonly onStart: (crypt: BuiltCrypt) => void;
  /** The host's announcer, which reads a failure. */
  readonly announce: (message: string) => void;
}

/** "Continue your crypt" for a crypt that was made and saved but never entered. */
export function FreshCryptEntry({ deps, manifestId, onStart, announce }: FreshCryptEntryProps): ReactNode {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<StorageErrorKind | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (failure !== null) announce(freshFailureText(failure));
  }, [failure, announce]);
  const start = useCallback((): void => {
    setBusy(true);
    void loadFreshCrypt(deps, manifestId).then((result) => {
      if (!alive.current) return;
      setBusy(false);
      if (result.ok) onStart(result.value);
      else setFailure(result.kind);
    });
  }, [deps, manifestId, onStart]);
  return (
    <div className="resume-entry" role="group" aria-label={RESUME_GROUP_LABEL} data-testid="fresh-crypt-entry">
      {failure === null ? (
        <button type="button" className="resume-entry__button costume-seal" onClick={start} disabled={busy} aria-disabled={busy || undefined}>
          {CONTINUE_LABEL}
        </button>
      ) : <p className="resume-entry__message">{freshFailureText(failure)}</p>}
    </div>
  );
}
