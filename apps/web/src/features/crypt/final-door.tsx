import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CRYPT_KEEPER_COPY, ESCAPE_COPY, ROOM_CHAPTER_COPY, ROOM_PLAY_LABELS, ROOM_SHELL_COPY, SAMPLE_CRYPT_LABEL, sealsActive, selectFinalDoor } from '@escape-the-crypt/core';
import type { Event, Outcome_Notice, RecallState, State, Typed_Rejection } from '@escape-the-crypt/core';
import type { RoomAction } from '../../state/room-actions';
import type { RoomAssets } from '../../state/room-assets';
import { doorButtonName, sealTitle } from './accessible-names';
import type { Viewport } from './crop-mapping';
import { LockOverlay } from './lock-overlay';
import { PlayStage } from './play-stage';
import { drawnGhosts } from './drawn-ghosts';
import { FinalDoorStage } from './final-door-stage';
import { LOCK_PANELS } from './lock-panel-registry';
import { RecallCard } from './recall-card';
import { RoomPanel } from './room-panel';
import { sealHaunts, useBanishedSeals } from './seal-haunt';
import { UnplayablePanel } from './unplayable-panel';
import { useRoomArt } from './use-room-art';
import type { SceneLoader } from './use-scene';
import './final-door.css';
import './escape-view.css';

/** The chapter text shown on the escape view ("YOU ESCAPED. WHAT STAYED WITH YOU?"). */
const ROOM_CHAPTER_COPY_ESCAPED = ROOM_CHAPTER_COPY.escaped;

/** Test and layout hooks shared by both door views. */
export interface FinalDoorArtProps {
  /** Shows "Sample crypt" in the header (the sample and imported sample crypts). */
  readonly showSampleLabel?: boolean;
  /** Loads the Scene_File. Tests inject one. */
  readonly loadSceneImpl?: SceneLoader;
  /** Test viewport; the real stage is measured in the browser. */
  readonly viewport?: Viewport;
}
export interface EscapedFinalDoorProps extends FinalDoorArtProps {
  readonly escaped: true;
  /** Asks the flow to show the Autopsy. */
  readonly onOpenAutopsy: () => void;
  /** The one polite region: the escape heading and its caption are read there once. */
  readonly announce?: (message: string) => void;
}

export interface PlayingFinalDoorProps extends FinalDoorArtProps {
  readonly escaped?: false;
  readonly notices?: readonly Outcome_Notice[];
  readonly state: State;
  readonly dispatch: (action: RoomAction) => void;
  readonly assets: RoomAssets | null;
  readonly rejection: Typed_Rejection | null;
  readonly eventLog: readonly Event[];
  /**
   * Called when the learner dismisses the Evidence_Panel of the answer that escaped the run.
   * That Continue is local: it dispatches no Event, because the runtime rejects Events after the escape.
   */
  readonly onEscapeEvidenceDismissed?: () => void;
  /** The run ID, which seeds the final recall's tray order. */
  readonly runId?: string;
}

export type FinalDoorProps = EscapedFinalDoorProps | PlayingFinalDoorProps;

const copy = ROOM_SHELL_COPY;
const sampleLabel = (shown: boolean): ReactNode => (shown ? <p className="room-screen__sample-label">{SAMPLE_CRYPT_LABEL}</p> : null);
const doorTitle = <h1 id="final-door-title" className="room-screen__title" tabIndex={-1}>{copy.finalDoor}</h1>;

/** The final door: closed until available, then one seal per slot. Adds no game rule. */
export function FinalDoor(props: FinalDoorProps): ReactNode {
  if (props.escaped === true) return <EscapedDoor {...props} />;
  return <PlayingDoor {...props} />;
}

/** The escape view: dawn background, the escape card and one button. No room art, no silhouettes. */
function EscapedDoor({ onOpenAutopsy, showSampleLabel = false, announce }: EscapedFinalDoorProps): ReactNode {
  const buttonRef = useRef<HTMLButtonElement>(null);
  // The view replaces the door or the dismissed Evidence_Panel, so focus would otherwise be lost. The
  // heading and the caption are read once through the polite region; focus waits on the one button.
  useEffect(() => {
    buttonRef.current?.focus();
    announce?.(`${ROOM_CHAPTER_COPY_ESCAPED} ${CRYPT_KEEPER_COPY.escape}`);
  }, []); // once, when the view opens
  return (
    <PlayStage className="final-door final-door--escaped" testId="escape-view"
      title={<h1 id="escape-title" className="room-screen__title final-door__escape-title">{ESCAPE_COPY.message}</h1>} labelledBy="escape-title"
      progress={sampleLabel(showSampleLabel)}>
      <div className="final-door__escape-stage">
        <EscapeDawnBackground />
        <div className="final-door__escape-card">
          <h2 className="final-door__escape-heading">{ROOM_CHAPTER_COPY_ESCAPED}</h2>
          <p className="final-door__escape-caption">{CRYPT_KEEPER_COPY.escape}</p>
        </div>
      </div>
      <button ref={buttonRef} type="button" className="final-door__button costume-seal" onClick={onOpenAutopsy}>
        {ROOM_PLAY_LABELS.openAutopsy}
      </button>
    </PlayStage>
  );
}

/**
 * The held frame behind the escape card: the daylight doorway (the escape clip's poster; the clip itself
 * ends on white), then the dawn desk if that is missing, then the plain stone background colour.
 */
const ESCAPE_FRAMES = ['art/motion/escape-poster.webp', 'art/desk-top/desktop/background-dawn.webp'] as const;

function EscapeDawnBackground(): ReactNode {
  const [frame, setFrame] = useState(0);
  const src = ESCAPE_FRAMES[frame];
  return (
    <div className="final-door__escape-bg" aria-hidden="true">
      {src === undefined ? null : (
        <img
          alt=""
          draggable={false}
          className="final-door__escape-bg-img"
          data-frame={frame === 0 ? 'doorway' : 'dawn-desk'}
          src={`${import.meta.env.BASE_URL}${src}`}
          onError={() => setFrame((current) => current + 1)}
        />
      )}
    </div>
  );
}

function PlayingDoor({
  state,
  dispatch,
  assets,
  rejection,
  eventLog,
  onEscapeEvidenceDismissed,
  notices,
  loadSceneImpl,
  viewport,
  showSampleLabel = false,
  runId,
}: PlayingFinalDoorProps): ReactNode {
  const art = useRoomArt(state, loadSceneImpl);
  const [openSlotId, setOpenSlotId] = useState<string | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const door = selectFinalDoor(state);
  const remaining = door.slots.filter((slot) => slot.status === 'open').length;
  const playing = state.status === 'in progress';
  const escaped = state.status === 'escaped';
  // The answer that completed the run keeps its evidence until Continue.
  const openSlot = escaped
    ? state.finalDoor.slots.find((s) => s.evidencePanelOpen)
    : state.finalDoor.slots.find((s) => s.slotId === openSlotId && (s.status === 'open' || s.evidencePanelOpen));
  const stageRef = useRef<HTMLDivElement>(null);
  const conceptTitle = useCallback((id: string): string => assets?.content.concepts[id]?.title ?? id, [assets]);
  const banishedNow = useBanishedSeals(state, conceptTitle);
  const spirits = new Map(state.finalDoor.spiritCandles.map((s) => [s.returnSlotId, banishedNow.get(s.returnSlotId)]));
  // The final recall comes before the seals: they wake once it is solved or skipped.
  const recall = state.recall;
  const [recallDone, setRecallDone] = useState(() => recall === null || recall.status !== 'pending');
  const showRecall = recall !== null && !recallDone && playing && openSlot === undefined;
  const firstSeal = (): void => {
    stageRef.current?.parentElement?.querySelector<HTMLElement>('.final-door__seal-button')?.focus();
  };
  useEffect(() => {
    if (recall?.status !== 'skipped' || recallDone) return;
    setRecallDone(true);
  }, [recall?.status, recallDone]);
  useEffect(() => {
    if (recallDone && recall !== null) firstSeal();
  }, [recallDone]); // only when the card closes

  useLayoutEffect(() => {
    if (state.atFinalDoor && !escaped && document.activeElement === document.body) {
      stageRef.current?.parentElement?.querySelector<HTMLElement>('#final-door-title')?.focus();
    }
  }, [escaped, state.atFinalDoor]);

  useLayoutEffect(() => {
    if (openSlot !== undefined || openerRef.current === null || escaped) return;
    const opener = openerRef.current;
    openerRef.current = null;
    if (openSlotId !== null) setOpenSlotId(null);
    if (opener.isConnected) opener.focus();
    else firstSeal();
  }, [escaped, openSlot, openSlotId]);

  function close(): void {
    setOpenSlotId(null);
    if (escaped) {
      // The escape view takes over and moves focus to its own button.
      onEscapeEvidenceDismissed?.();
    }
  }

  function openSeal(slotId: string, opener: HTMLButtonElement): void {
    openerRef.current = opener;
    dispatch({ type: 'openLock', slotId });
    setOpenSlotId(slotId);
  }
  if (!door.available) {
    return (
      <PlayStage className="final-door" testId="final-door" title={doorTitle} labelledBy="final-door-title"
        progress={sampleLabel(showSampleLabel)}>
        <p>{copy.doorLocked}</p>
      </PlayStage>
    );
  }

  if (!state.atFinalDoor) {
    return (
      <PlayStage className="final-door" testId="final-door" title={doorTitle} labelledBy="final-door-title"
        progress={sampleLabel(showSampleLabel)}>
        <p>{copy.doorReady}</p>
        {playing ? (
          <button
            type="button"
            className="final-door__button costume-seal"
            aria-label={doorButtonName()}
            onClick={() => dispatch({ type: 'enterFinalDoor' })}
          >
            {doorButtonName()}
          </button>
        ) : null}
      </PlayStage>
    );
  }

  const heading = openSlot === undefined ? '' : sealTitle(state.finalDoor.slots.indexOf(openSlot) + 1);
  return (
    <PlayStage className="final-door final-door--stage" testId="final-door" title={doorTitle} labelledBy="final-door-title"
      progress={<>
        <p>{copy.seals(remaining)}</p>
        <p>{copy.returning(new Set(drawnGhosts(state).map((ghost) => ghost.conceptId)).size)}</p>
        {sampleLabel(showSampleLabel)}
      </>}
      hints={{ total: state.settings.hintAllowance, remaining: state.remainingHints }}
      notes={escaped ? undefined : <p>{copy.doorLocked}</p>}
    >
      <div className="final-door__stage" ref={stageRef}>
        <FinalDoorStage art={art} state={state} notices={notices} viewport={viewport}
          slots={door.slots} playing={playing && sealsActive(state)} onOpen={openSeal}
          haunts={sealHaunts(state, conceptTitle)} spirits={spirits} />
        {showRecall ? (
          <div className="final-door__recall">
            <RecallCard state={state as State & { readonly recall: RecallState }} runId={runId} dispatch={dispatch}
              onContinue={() => setRecallDone(true)} />
          </div>
        ) : null}
      </div>
      <div className="final-door__panel-slot" data-testid="panel-slot">
        {openSlot === undefined || assets === null ? null : (
          <LockOverlay heading={heading} lockType={openSlot.currentQuestionType} solved={openSlot.status === 'solved'}
            evidence={openSlot.evidencePanelOpen} ghostRises={false}
            hints={state.settings.hintAllowance > 0 ? state.remainingHints : null} log={art.log} onClose={close}>
            {LOCK_PANELS[openSlot.currentQuestionType] === undefined ? (
              <UnplayablePanel slotId={openSlot.slotId} heading={heading} dispatch={dispatch} onClose={close} />
            ) : (
              <RoomPanel slot={openSlot} state={state} heading={heading} assets={assets} rejection={rejection}
                eventLog={eventLog} dispatch={dispatch} openerRef={openerRef} onClose={close} continueLocally={escaped} />
            )}
          </LockOverlay>
        )}
      </div>
    </PlayStage>
  );
}