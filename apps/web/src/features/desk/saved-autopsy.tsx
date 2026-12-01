import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ROOM_PLAY_LABELS, sampleIdForManifestId } from '@escape-the-crypt/core';
import { restoreRun } from '../../state/storage/restore-run';
import type { RestoreDeps, RestoredRun } from '../../state/storage/restore-run';
import { AutopsyView } from '../crypt/autopsy-view';
import { restoreFailureText } from '../start/resume-entry';
import { sampleTitleFor } from './sample-list';

export function SavedAutopsy({ runId, deps, announce }: {
  readonly runId: string;
  readonly deps: RestoreDeps;
  readonly announce: (message: string) => void;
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
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="fh-button">{ROOM_PLAY_LABELS.autopsyHeading}</summary>
      {open && run && <AutopsyView state={run.model.state} assets={run.assets} announce={announce}
        sampleTitle={sampleTitleFor(sampleIdForManifestId(run.crypt.manifestId) ?? undefined)} />}
    </details>
  );
}
