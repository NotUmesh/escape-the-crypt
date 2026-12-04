import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AUTOPSY_OUTCOME_ORDER, AUTOPSY_SCROLL_COPY as copy, ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import type { ConceptOutcome } from '@escape-the-crypt/core';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';
import './autopsy-reveal.css';

/** Time between two outcome rows, and the length of each row's count-up. */
export const ROW_STEP_MS = 250;
/** The pause after the last row before the verdict stamps, and after it before the caption. */
export const VERDICT_DELAY_MS = 300;
export const CAPTION_DELAY_MS = 700;

export type RevealStage = { readonly rows: number; readonly verdict: boolean; readonly caption: boolean };

/**
 * The Autopsy you watch (Step 8 item 3): the outcome rows one by one about 250 ms apart, then the
 * verdict, then the caption. Under reduced motion, or when `watch` is false, everything is there at once.
 */
export function useAutopsyReveal(rows: number, watch: boolean): RevealStage {
  const reduced = usePrefersReducedMotion();
  const still = reduced || !watch;
  const [shown, setShown] = useState(still ? rows : 0);
  const [verdict, setVerdict] = useState(still);
  const [caption, setCaption] = useState(still);
  useEffect(() => {
    if (still) {
      setShown(rows);
      setVerdict(true);
      setCaption(true);
      return undefined;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i <= rows; i += 1) timers.push(setTimeout(() => setShown(i), i * ROW_STEP_MS));
    const afterRows = rows * ROW_STEP_MS + VERDICT_DELAY_MS;
    timers.push(setTimeout(() => setVerdict(true), afterRows));
    timers.push(setTimeout(() => setCaption(true), afterRows + CAPTION_DELAY_MS));
    return () => timers.forEach(clearTimeout);
  }, [rows, still]);
  return { rows: shown, verdict, caption };
}

/** A number that counts up from 0 to its value over one row step (a quarter second), then holds it. */
function CountUp({ value, running }: { readonly value: number; readonly running: boolean }): ReactNode {
  const [current, setCurrent] = useState(running ? 0 : value);
  useEffect(() => {
    if (!running || value === 0) {
      setCurrent(value);
      return undefined;
    }
    const steps = Math.min(value, 10);
    const timers = Array.from({ length: steps }, (_, i) =>
      setTimeout(() => setCurrent(Math.round(((i + 1) / steps) * value)), ((i + 1) / steps) * ROW_STEP_MS));
    return () => timers.forEach(clearTimeout);
  }, [running, value]);
  return <>{current}</>;
}

/**
 * The outcome counts. A row not revealed yet is kept in place but not shown, so nothing shifts; its
 * text is still there for a screen reader.
 */
export function CountsSection({ counts, revealed, mark, watching }: {
  readonly counts: Readonly<Record<ConceptOutcome, number>>;
  readonly revealed: number;
  readonly mark: (outcome: ConceptOutcome) => ReactNode;
  readonly watching: boolean;
}): ReactNode {
  return (
    <section className="autopsy-counts" aria-labelledby="autopsy-counts-heading">
      <h3 id="autopsy-counts-heading">{ROOM_PLAY_LABELS.autopsyCountsHeading}</h3>
      <ul>
        {AUTOPSY_OUTCOME_ORDER.map((outcome, index) => (
          <li key={outcome} data-outcome={outcome} data-revealed={index < revealed ? 'true' : 'false'}>
            {mark(outcome)}
            <span className="autopsy-count" data-testid={`autopsy-count-${outcome}`}>
              <CountUp value={counts[outcome]} running={watching && index < revealed} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The wax-seal verdict: "Escaped clean" when no ghost is left to meet again, else "Escaped haunted". */
export function Verdict({ haunted, shown }: { readonly haunted: boolean; readonly shown: boolean }): ReactNode {
  return (
    <p className="autopsy-verdict" data-testid="autopsy-verdict" data-verdict={haunted ? 'haunted' : 'clean'}
      data-shown={shown ? 'true' : 'false'}>
      <span className="autopsy-verdict__seal" aria-hidden="true" />
      <span className="autopsy-verdict__text">{haunted ? copy.verdictHaunted : copy.verdictClean}</span>
    </p>
  );
}
