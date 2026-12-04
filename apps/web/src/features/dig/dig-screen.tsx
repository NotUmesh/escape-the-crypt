import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { GENERATION_COPY } from '@escape-the-crypt/core';
import { FRONT_OF_HOUSE_COPY, formatElapsed } from '@escape-the-crypt/core';
import { isGenerating } from '../generate/generation-flow';
import { useOptionalSound } from '../sound';
import type { GenerationState } from '../generate/generation-flow';
import { GenerationNotice } from '../generate/generation-notice';
import { cardFromManifest } from '../guide/crypt-card';
import { StationsGuide } from '../guide/stations-guide';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';
import { DigBackdrop, HAS_STAIRS_ART, STAIRS_SOURCES } from './dig-backdrop';
import { DigCounts } from './dig-counts';
import { activeStageMessage, digStageRows } from './dig-stages';
import type { DigStageInput } from './dig-stages';
import { DigStageList } from './dig-stage-list';
import { useElapsed } from './use-elapsed';
import type { Clock } from './use-elapsed';
import './dig.css';

export interface DigScreenProps {
  readonly state: GenerationState;
  readonly onCancel: () => void;
  /** Starts the finished crypt. Without it the dig shows no stations guide (older hosts and tests). */
  readonly onDescend?: () => void;
  /** What was sent: real counts from the confirmed notes. */
  readonly notes: { readonly pieces: number; readonly words: number };
  /** Stage data from the job status. Absent until the worker sends it; then no stage list shows. */
  readonly stages?: readonly DigStageInput[];
  /** The shell announcer's `announce`. */
  readonly announce: (message: string) => void;
  /** Test seam for the clock. */
  readonly now?: Clock;
}

/**
 * Generation progress over the stairs or the fallback cavern. A stone bar on top shows real elapsed
 * time, the size of the notes, Cancel and the stage counts as each stage finishes; there is no
 * percentage, because nothing reports one. Below it the stations guide fills the wait. When the crypt
 * is ready, the guide's Begin seal becomes "Descend" and starts the descent. The "Don't show this
 * before every crypt" tick never hides the guide here: it is what fills the wait.
 */
export function DigScreen({ state, onCancel, onDescend, notes, stages, announce, now }: DigScreenProps): ReactNode {
  const copy = FRONT_OF_HOUSE_COPY.dig;
  const generating = isGenerating(state);
  const ready = state.status === 'ready';
  const reducedMotion = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  const [clipFailed, setClipFailed] = useState(false);
  const canPlay = (generating || ready) && !reducedMotion && !clipFailed && STAIRS_SOURCES.length > 0;
  const seconds = useElapsed(generating, now);
  const minutes = Math.floor(seconds / 60);
  const labelId = useId();
  const timerLabelId = useId();
  const rows = digStageRows(stages);
  const activeId = rows.find((row) => row.status === 'active')?.id ?? null;
  const activeText = useRef<string | null>(null);
  activeText.current = activeStageMessage(rows);
  const manifest = ready ? state.bundle.manifest : null;
  const counts = state.status === 'polling' || state.status === 'ready' ? state.counts : undefined;
  const card = manifest === null ? null : cardFromManifest(manifest, FRONT_OF_HOUSE_COPY.book.fromNotes, null);
  // The progress sentence is read once, when the dig starts, and footsteps go down into the dig.
  const play = useOptionalSound()?.play;
  useEffect(() => {
    if (generating) announce(GENERATION_COPY.progress);
  }, [generating, announce]);
  useEffect(() => {
    if (generating) play?.('stairs-steps');
  }, [generating, play]);
  // A full minute passes: say so once. Counts ticking is never announced.
  useEffect(() => {
    if (generating && minutes > 0) announce(copy.stillWorking(minutes));
  }, [generating, minutes, announce, copy]);
  // A new stage starts: say its name and count once. A change of count alone stays silent.
  useEffect(() => {
    if (generating && activeId !== null && activeText.current !== null) announce(activeText.current);
  }, [generating, activeId, announce]);
  useEffect(() => {
    if (ready) announce(copy.ready);
  }, [ready, announce, copy]);
  return (
    <div className={`dig${HAS_STAIRS_ART ? ' dig--stairs' : ''}${onDescend === undefined ? '' : ' dig--guided'}`} data-testid="dig-screen">
      <DigBackdrop play={canPlay && !paused} onClipFailed={() => setClipFailed(true)} />
      <main className="dig__content">
        <section className="fh-panel costume-stone dig__panel" aria-labelledby={labelId}>
          <div className="dig__head">
            <h1 className="fh-title" id={labelId}>
              {copy.title}
            </h1>
            <GenerationNotice state={state} onCancel={onCancel} />
            {ready ? (
              <div className="crypt-generation" data-testid="generation-ready">
                <p>{copy.ready}</p>
                <button type="button" onClick={onCancel}>{GENERATION_COPY.cancel}</button>
              </div>
            ) : null}
          </div>
          <div className="dig__facts">
            <p className="dig__fact">
              <span id={timerLabelId}>{copy.elapsed}</span>{' '}
              <span role="timer" aria-labelledby={timerLabelId} data-testid="dig-elapsed">
                {formatElapsed(seconds)}
              </span>
            </p>
            <p className="dig__fact" data-testid="dig-notes">
              <span>{copy.notes}</span> <span>{copy.notesStats(notes.pieces, notes.words)}</span>
            </p>
            {canPlay ? (
              <button type="button" className="dig__motion" onClick={() => setPaused((value) => !value)}>
                {paused ? FRONT_OF_HOUSE_COPY.motion.play : FRONT_OF_HOUSE_COPY.motion.stop}
              </button>
            ) : null}
          </div>
          <DigCounts counts={counts} manifest={manifest} />
          <DigStageList stages={stages} />
        </section>
        {onDescend === undefined ? null : (
          <StationsGuide
            mode="before-descent"
            autoFocus={false}
            usedTypes={card?.types}
            cardLine={card?.line}
            note={ready ? undefined : copy.waiting}
            beginLabel={ready ? copy.descend : undefined}
            beginUnavailable={!ready}
            focusBegin={ready}
            onBegin={onDescend}
          />
        )}
      </main>
    </div>
  );
}
