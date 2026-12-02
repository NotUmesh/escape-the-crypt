import { useEffect, useState } from 'react';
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
  return (
    <>
      <details onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="fh-button autopsy-saved__summary"><TiedScroll />{copy.tied}</summary>
        {open && run && <AutopsyScroll saved state={run.model.state} assets={run.assets} announce={announce}
          sampleTitle={sampleTitleFor(sampleIdForManifestId(run.crypt.manifestId) ?? undefined)}
          onReplay={() => onReplay({
            manifest: run.model.manifest,
            content: run.assets.content,
            chunks: run.assets.chunks,
            source: run.assets.source,
            documentDigest: run.crypt.documentDigest,
          }, run.run.settings)}
          exportAction={<BookExport runId={runId} deps={deps} onStatus={announce} />} />}
      </details>
      {(!open || run === null) && <BookExport runId={runId} deps={deps} onStatus={announce} />}
    </>
  );
}
