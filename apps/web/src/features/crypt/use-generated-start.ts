import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeneratedCrypt } from '../generate/generated-crypt';
import type { GenerationState } from '../generate/generation-flow';
import { saveCrypt } from '../../state/storage/crypt-repository';

export interface GeneratedStart {
  /** True while a finished crypt waits for the learner's "Descend" (hosted flow only). */
  readonly waiting: boolean;
  /** Starts room 1 of the finished crypt. Does nothing when no crypt is waiting. */
  readonly descend: () => void;
}

/**
 * Starts a generated crypt through the same binding as the sample. In the hosted flow (the desk and
 * the notes book) the finished crypt waits on the dig screen until the learner presses "Descend", so
 * the stations guide can be read first. While it waits, its crypt record is already saved (the same
 * record a started run saves; saving it again is a no-op), so a reload or a Cancel leaves it in Your
 * crypts. No run is created until Descend. Without a host it starts at once, as it always did.
 */
export function useGeneratedStart(
  state: GenerationState,
  readyCrypt: () => GeneratedCrypt | null,
  hosted: boolean,
  start: (crypt: GeneratedCrypt) => void,
  factory: IDBFactory | undefined,
): GeneratedStart {
  // The bundle that has been started, so a crypt is never started twice.
  const [started, setStarted] = useState<object | null>(null);
  const saved = useRef<object | null>(null);
  const bundle = state.status === 'ready' ? state.bundle : null;
  const descend = useCallback((): void => {
    if (bundle === null || started === bundle) return;
    const crypt = readyCrypt();
    if (crypt === null) return;
    setStarted(bundle);
    start(crypt);
  }, [bundle, started, readyCrypt, start]);
  useEffect(() => {
    if (!hosted) descend();
  }, [hosted, descend]);
  useEffect(() => {
    if (!hosted || bundle === null || saved.current === bundle) return;
    const crypt = readyCrypt();
    if (crypt === null) return;
    saved.current = bundle;
    // A failed save changes nothing here: Descend saves the record again with the run, as before.
    void saveCrypt(factory, {
      bundle: { manifest: crypt.manifest, content: crypt.content },
      source: 'generated',
      ...(crypt.documentDigest === undefined ? {} : { documentDigest: crypt.documentDigest }),
      ...(crypt.settings === undefined ? {} : { settings: crypt.settings }),
    });
  }, [hosted, bundle, readyCrypt, factory]);
  return { waiting: hosted && bundle !== null && started !== bundle && readyCrypt() !== null, descend };
}
