import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { RECALL_COPY, STATION_COPY, letterOf } from '@escape-the-crypt/core';
import type { RecallState, SigilState, State } from '@escape-the-crypt/core';
import type { RoomAction } from '../../state/room-actions';
import { selectTray } from '../../state/room-selectors';
import { useOptionalSound } from '../sound';
import { useLockAnnounce } from './lock-panel-payload';
import { RecallControls } from './recall-controls';
import { RecallSlotRow } from './recall-slot-row';
import { RecallTray, useRovingRow } from './recall-tray';
import './recall-card.css';

export interface RecallCardProps {
  readonly state: State & { readonly recall: RecallState };
  readonly runId: string | undefined;
  readonly dispatch: (action: RoomAction) => void;
  /** The learner pressed "Continue to the seals" after solving it. */
  readonly onContinue: () => void;
}

/**
 * The final recall card at the door, before the seals (final-recall-sigils, Requirement 9). Pick a
 * sigil, then a slot; or arrows, Enter and Escape. "Place one sigil" and "Skip the recall" are always
 * there while it is pending. No drag, no timer, and no placement is ever called wrong. Every rule is
 * the reducer's: the card only dispatches the four recall actions.
 */
export function RecallCard({ state, runId, dispatch, onContinue }: RecallCardProps): ReactNode {
  const recall = state.recall;
  const announce = useLockAnnounce();
  const play = useOptionalSound()?.play;
  const tray = selectTray(state, runId);
  const [picked, setPicked] = useState<string | null>(null);
  const [flare, setFlare] = useState(false);
  const status = useRef(recall.status);
  const skipRef = useRef<HTMLButtonElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const solved = recall.status === 'solved';
  const trayRoving = useRovingRow(tray.map(() => true));
  const slotRoving = useRovingRow(recall.slots.map((id) => !solved && recall.sigils.find((s) => s.sigilId === id)?.origin !== 'preplaced'));
  const pickedSigil = picked === null ? undefined : recall.sigils.find((s) => s.sigilId === picked);

  // Focus opens on the first tray sigil, or on Skip when the tray is empty.
  useEffect(() => {
    (trayRoving.refs.current[0] ?? skipRef.current)?.focus();
  }, []); // only when the card opens
  // Solved: the sigils flare once, the seal-press plays, and focus goes to Continue.
  useEffect(() => {
    if (status.current === 'pending' && recall.status === 'solved') {
      setFlare(true);
      setPicked(null);
      play?.('seal-press');
      continueRef.current?.focus();
    }
    status.current = recall.status;
  }, [recall.status, play]);

  const stationName = (sigil: SigilState): string | null => {
    const station = state.rooms.flatMap((r) => r.lockSlots).find((s) => s.slotId === sigil.slotId);
    return station === undefined ? null : STATION_COPY[station.stationType].name;
  };
  function pick(sigilId: string): void {
    if (picked === sigilId) {
      setPicked(null);
      announce(RECALL_COPY.announce.cancelled);
      return;
    }
    setPicked(sigilId);
    announce(RECALL_COPY.announce.picked(recall.sigils.find((s) => s.sigilId === sigilId)?.letter ?? ''));
  }
  function slot(index: number): void {
    const held = recall.slots[index] ?? null;
    if (pickedSigil === undefined) {
      if (held !== null) pick(held);
      return;
    }
    if (held === pickedSigil.sigilId) return;
    dispatch({ type: 'placeSigil', sigilId: pickedSigil.sigilId, slotIndex: index });
    announce(RECALL_COPY.announce.placed(pickedSigil.letter, index + 1));
    setPicked(null);
  }
  function giveBack(index: number): void {
    const letter = letterOf(recall, recall.slots[index] ?? null);
    if (letter === null) return;
    dispatch({ type: 'returnSigil', slotIndex: index });
    announce(RECALL_COPY.announce.returned(letter));
    if (picked === recall.slots[index]) setPicked(null);
  }
  function help(): void {
    const target = recall.slots.findIndex((id, index) => letterOf(recall, id) !== recall.word[index]);
    if (target < 0) return;
    setPicked(null);
    dispatch({ type: 'useRecallHelp' });
    announce(RECALL_COPY.announce.helped(target + 1));
  }
  function skip(): void {
    dispatch({ type: 'skipRecall' });
    announce(RECALL_COPY.announce.skipped);
  }

  return (
    <section className="recall-card costume-paper" data-testid="recall-card" data-status={recall.status}
      aria-labelledby="recall-card-title"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || picked === null) return;
        event.preventDefault();
        event.stopPropagation();
        setPicked(null);
        announce(RECALL_COPY.announce.cancelled);
      }}>
      <h2 id="recall-card-title" className="recall-card__title">{RECALL_COPY.title}</h2>
      <p className="recall-card__intro">{solved ? RECALL_COPY.solvedLine(recall.word) : RECALL_COPY.intro}</p>
      <RecallSlotRow recall={recall} picked={picked} flare={flare} resolved={solved}
        onSlot={slot} onReturn={giveBack} roving={slotRoving} />
      {solved ? null : <RecallTray sigils={tray} picked={picked} stationName={stationName} onPick={pick} roving={trayRoving} />}
      <RecallControls solved={solved} skipRef={skipRef} continueRef={continueRef}
        onHelp={help} onSkip={skip} onContinue={onContinue} />
    </section>
  );
}
