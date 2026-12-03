import { useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import { RECALL_COPY } from '@escape-the-crypt/core';
import type { SigilState } from '@escape-the-crypt/core';
import { SigilGlyph, nameAfterState } from './recall-sigil';

/**
 * Roving focus over a row of buttons: one is in the Tab order, Left and Right move between them
 * (Home and End jump to the ends), skipping places that hold no button. The active index follows focus.
 */
export function useRovingRow(usable: readonly boolean[]): {
  readonly active: number;
  readonly refs: RefObject<(HTMLButtonElement | null)[]>;
  readonly onKeyDown: (event: KeyboardEvent, index: number) => void;
  readonly onFocus: (index: number) => void;
} {
  const [wanted, setWanted] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const open = usable.flatMap((ok, index) => (ok ? [index] : []));
  // The wanted place if it still holds a button, else the nearest one after it, else the last.
  const active = open.find((index) => index >= wanted) ?? open.at(-1) ?? -1;
  const onKeyDown = (event: KeyboardEvent, index: number): void => {
    const at = open.indexOf(index);
    const to = event.key === 'ArrowRight' ? open[at + 1] : event.key === 'ArrowLeft' ? open[at - 1]
      : event.key === 'Home' ? open[0] : event.key === 'End' ? open.at(-1) : undefined;
    if (to === undefined) return;
    event.preventDefault();
    setWanted(to);
    refs.current[to]?.focus();
  };
  return { active, refs, onKeyDown, onFocus: setWanted };
}
export interface RecallTrayProps {
  readonly sigils: readonly SigilState[];
  readonly picked: string | null;
  readonly stationName: (sigil: SigilState) => string | null;
  readonly onPick: (sigilId: string) => void;
  /** The tray row's buttons, so the card can move focus to the first sigil. */
  readonly roving: ReturnType<typeof useRovingRow>;
}

/** The sigils not yet in a slot, in the run's fixed shuffled order. Each is a button: press it to pick it. */
export function RecallTray({ sigils, picked, stationName, onPick, roving }: RecallTrayProps): ReactNode {
  return (
    <div className="recall-card__tray-wrap">
      <h3 className="recall-card__label" id="recall-tray-label">{RECALL_COPY.trayLabel}</h3>
      {sigils.length === 0 ? <p className="recall-card__empty">{RECALL_COPY.trayEmpty}</p> : (
        <ul className="recall-card__tray" aria-labelledby="recall-tray-label">
          {sigils.map((sigil, index) => {
            const isPicked = picked === sigil.sigilId;
            return (
              <li key={sigil.sigilId}>
                <button
                  type="button"
                  ref={(element) => { roving.refs.current[index] = element; }}
                  className="recall-card__sigil-button"
                  data-testid="recall-tray-sigil"
                  data-sigil={sigil.sigilId}
                  aria-pressed={isPicked}
                  tabIndex={index === roving.active ? 0 : -1}
                  onFocus={() => roving.onFocus(index)}
                  onKeyDown={(event) => roving.onKeyDown(event, index)}
                  onClick={() => onPick(sigil.sigilId)}
                >
                  <SigilGlyph sigil={sigil} before="Sigil "
                    after={nameAfterState(RECALL_COPY.traySigilName(sigil.letter, sigil.brightness, stationName(sigil)), sigil)} />
                  {isPicked ? <span className="recall-card__picked">{RECALL_COPY.picked}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
