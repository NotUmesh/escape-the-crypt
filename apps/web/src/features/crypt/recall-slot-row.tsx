import type { ReactNode } from 'react';
import { RECALL_COPY } from '@escape-the-crypt/core';
import type { RecallState, SigilState } from '@escape-the-crypt/core';
import { SigilGlyph } from './recall-sigil';
import type { useRovingRow } from './recall-tray';

export interface RecallSlotRowProps {
  readonly recall: RecallState;
  readonly picked: string | null;
  readonly flare: boolean;
  readonly resolved: boolean;
  readonly onSlot: (slotIndex: number) => void;
  readonly onReturn: (slotIndex: number) => void;
  readonly roving: ReturnType<typeof useRovingRow>;
}

/**
 * The slot row, one slot per letter. A slot is a button: with a sigil picked it places it there; with
 * none picked it picks up the movable sigil it holds, to move it. A filled movable slot also offers
 * "Return to tray"; a preplaced sigil shows "Fixed" and has no control.
 */
export function RecallSlotRow({ recall, picked, flare, resolved, onSlot, onReturn, roving }: RecallSlotRowProps): ReactNode {
  const total = recall.slots.length;
  const sigilOf = (id: string | null): SigilState | undefined => recall.sigils.find((s) => s.sigilId === id);
  return (
    <div className="recall-card__slots-wrap">
      <h3 className="recall-card__label" id="recall-slots-label">{RECALL_COPY.slotsLabel}</h3>
      <ol className="recall-card__slots" aria-labelledby="recall-slots-label" data-flare={flare ? 'true' : undefined}
        style={{ gridTemplateColumns: `repeat(${total}, minmax(44px, 1fr))` }}>
        {recall.slots.map((id, index) => {
          const sigil = sigilOf(id);
          const fixed = sigil?.origin === 'preplaced';
          const name = fixed && sigil !== undefined
            ? RECALL_COPY.fixedSigilName(sigil.letter, index + 1, total)
            : RECALL_COPY.slotName(index + 1, total, sigil?.letter ?? null);
          return (
            <li key={index} className="recall-card__slot" data-filled={sigil === undefined ? undefined : 'true'}
              data-fixed={fixed ? 'true' : undefined}>
              {fixed || resolved ? (
                <span className="recall-card__slot-face" role="img" aria-label={name} data-testid="recall-slot">
                  {sigil === undefined ? null : <SigilGlyph sigil={sigil} />}
                  {fixed ? <span className="recall-card__note">{RECALL_COPY.fixed}</span> : null}
                </span>
              ) : (
                <button
                  type="button"
                  ref={(element) => { roving.refs.current[index] = element; }}
                  className="recall-card__slot-face recall-card__slot-button"
                  data-testid="recall-slot"
                  tabIndex={index === roving.active ? 0 : -1}
                  onFocus={() => roving.onFocus(index)}
                  onKeyDown={(event) => roving.onKeyDown(event, index)}
                  onClick={() => onSlot(index)}
                >
                  {/* The name is the text: the slot and what it holds ("Slot 2 of 5, holds sigil E, cracked"). */}
                  {sigil === undefined ? <span className="visually-hidden">{name}</span>
                    : <SigilGlyph sigil={sigil} before={name.slice(0, -sigil.letter.length)} />}
                  {picked !== null && picked !== id ? <span className="recall-card__note">{RECALL_COPY.placeHere}</span> : null}
                </button>
              )}
              {sigil !== undefined && !fixed && !resolved ? (
                <button type="button" className="recall-card__return" aria-label={RECALL_COPY.returnName(sigil.letter, index + 1)}
                  onClick={() => onReturn(index)}>
                  {RECALL_COPY.returnToTray}
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
