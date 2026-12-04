import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AUTOPSY_SCROLL_COPY as copy, sampleIdForManifestId } from '@escape-the-crypt/core';
import { restoreRun } from '../../state/storage/restore-run';
import type { RestoreDeps, RestoredRun } from '../../state/storage/restore-run';
import { AutopsyScroll, TiedScroll } from './autopsy-scroll';
import { BookExport } from './book-export';
import type { CryptStartContext } from '../crypt/crypt-start-context';
import { restoreFailureText } from '../start/resume-entry';
import { sampleTitleFor } from './sample-list';

export function SavedAutopsy({ runId, deps, announce, onReplay }: {
  readonly runId: string;
  readonly deps: RestoreDeps;
  readonly announce: (message: string) => void;
  readonly onReplay: CryptStartContext['onStartAgain'];
}): ReactNode {
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState<RestoredRun | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  function close(): void {
    setOpen(false);
    opener.current?.focus();
  }
  useEffect(() => {
    if (!open || run !== null) return;
    let active = true;
    void restoreRun(deps, runId).then((result) => {
      if (!active) return;
      if (result.ok) setRun(result.value);
      else announce(restoreFailureText(result.error.kind));
    });
    return () => { active = false; };
  }, [announce, deps, open, run, runId]);
  // The saved Autopsy opens as the same full-window desk view the end of a crypt shows, not inside the
  // shelf. Roll it up (or press Escape) to come back to the shelf.
  return (
    <>
      <button ref={opener} type="button" className="fh-button autopsy-saved__summary" aria-expanded={open}
        onClick={() => setOpen(true)}><TiedScroll />{copy.tied}</button>
      {open && run && <AutopsyScroll state={run.model.state} assets={run.assets} announce={announce}
        sampleTitle={sampleTitleFor(sampleIdForManifestId(run.crypt.manifestId) ?? undefined)}
        onRollUp={close}
        onReplay={() => onReplay({
          manifest: run.model.manifest,
          content: run.assets.content,
          chunks: run.assets.chunks,
          source: run.assets.source,
          documentDigest: run.crypt.documentDigest,
        }, run.run.settings)}
        exportAction={<BookExport runId={runId} deps={deps} onStatus={announce} />} />}
      {(!open || run === null) && <BookExport runId={runId} deps={deps} onStatus={announce} />}
    </>
  );
}
