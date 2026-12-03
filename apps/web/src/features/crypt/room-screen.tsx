import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import {
  LOCK_OBJECT_NAMES,
  ROOM_CHAPTER_COPY,
  ROOM_PLAY_LABELS,
  ROOM_SHELL_COPY,
  SAMPLE_CRYPT_LABEL,
  SLOT_STATUS_WORDS,
  cryptTargetFor,
  roomDisplayName,
  selectFinalDoor,
} from '@escape-the-crypt/core';
import type { LockSlotState, Outcome_Notice, ReturnSlotState, State } from '@escape-the-crypt/core';
import type { RoomAction } from '../../state/room-actions';
import { doorButtonName, lockName } from './accessible-names';
import { ArtStage } from './art-stage';
import type { Viewport } from './crop-mapping';
import type { Box } from './hotspot-geometry';
import { drawnGhosts } from './drawn-ghosts';
import { GhostList } from './ghost-list';
import { HAUNT_COPY } from './haunt-copy';
import { focusAfterReturn, hauntReturnName, originStation, visibleGhosts } from './room-haunt';
import { useHauntBeats } from './use-haunt-beats';
import { useHauntReturns } from './use-haunt-returns';
import { LockOverlay } from './lock-overlay';
import { PlayStage } from './play-stage';
import { SealGraphic } from './seal-graphic';
import { sealedSceneStations } from './scene-layout';
import { useOptionalSound } from '../sound';
import { useRoomArt } from './use-room-art';
import { useStationZoom } from './use-station-zoom';
import type { SceneLoader } from './use-scene';
import './room-screen.css';

const NO_NOTICES: readonly Outcome_Notice[] = [];

/** What the room screen hands the panel: the opener to refocus and a close that sends no Event. */
export interface PanelControls {
  readonly openerRef: RefObject<HTMLElement | null>;
  readonly onClose: () => void;
}

export interface RoomScreenProps {
  readonly state: State;
  readonly dispatch: (action: RoomAction) => void;
  /** Notices from the latest accepted dispatch (Room_Binding). */
  readonly notices?: readonly Outcome_Notice[];
  readonly clearedNow?: boolean;
  readonly hauntNotices?: readonly Outcome_Notice[];
  readonly conceptTitle?: (id: string) => string;
  /** Loads the Scene_File. Tests inject one; the default fetches /art/rooms/<art-room>/scene.json. */
  readonly loadSceneImpl?: SceneLoader;
  /** Test viewport; the real stage is measured in the browser. */
  readonly viewport?: Viewport;
  /** False for a generated crypt, which is not the sample. Defaults to true. */
  readonly showSampleLabel?: boolean;
  readonly renderPanel?: (slot: LockSlotState | ReturnSlotState, controls: PanelControls) => ReactNode;
}

/** The current room as one native button per Lock_Slot, in slot order (Requirements 10.1, 10.2, 10.3).
 * While the Scene_File loads no lock button is drawn, so a click cannot land on a button that is about to be replaced. */
export function RoomScreen({ state, dispatch, notices = NO_NOTICES, clearedNow, hauntNotices = notices,
  conceptTitle, renderPanel, loadSceneImpl, viewport, showSampleLabel = true }: RoomScreenProps): ReactNode {
  const [openSlotId, setOpenSlotId] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string>('');
  const [hasOpenedLock, setHasOpenedLock] = useState(false);
  const [enteredRoomId, setEnteredRoomId] = useState<string | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const zoom = useStationZoom();
  const room = state.rooms.find((r) => r.roomId === state.currentRoomId);
  const roomIndex = state.rooms.findIndex((r) => r.roomId === state.currentRoomId);
  const slots = room?.lockSlots ?? [];
  const { artRoom, log, sceneState, drawn, plain } = useRoomArt(state, loadSceneImpl);
  const rooms = state.finalRoomCount ?? state.rooms.length;
  // A generated crypt (no sample label) with fewer rooms than its length asked for.
  const requested = cryptTargetFor(state.settings.length).rooms;
  const shortened = !showSampleLabel && rooms < requested;
  const nextRoom = room?.cleared === true ? state.rooms[roomIndex + 1] : undefined;
  const canGoOn = nextRoom !== undefined && nextRoom.published && roomIndex + 1 < rooms;
  const canEnterDoor = selectFinalDoor(state).available && !state.atFinalDoor;
  const showEntranceHint = !hasOpenedLock && roomIndex === 0 && slots.length > 0 && slots.every((s) => s.status === 'open');
  // A new room moves focus to its title, so a keyboard or screen-reader user starts at the top.
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shownRoom = useRef(state.currentRoomId);
  useEffect(() => {
    if (shownRoom.current === state.currentRoomId) return;
    shownRoom.current = state.currentRoomId;
    setEnteredRoomId(state.currentRoomId);
    titleRef.current?.focus();
  }, [state.currentRoomId]);
  const ghosts = drawnGhosts(state);
  const spiritCandleCount =
    (room?.spiritCandles.length ?? 0) + (state.atFinalDoor ? state.finalDoor.spiritCandles.length : 0);
  const returnSlots = room?.dueReturnSlots ?? [];
  const openSlot: LockSlotState | ReturnSlotState | undefined = [...slots, ...returnSlots].find(
    (s) => s.slotId === openSlotId && (s.status === 'open' || s.evidencePanelOpen),
  );

  useLayoutEffect(() => {
    if (openSlot !== undefined || openerRef.current === null) return;
    const opener = openerRef.current;
    openerRef.current = null;
    if (openSlotId !== null) setOpenSlotId(null);
    zoom.release();
    const lastLock = opener.matches('.room-hotspot') && slots.every((s) => s.status !== 'open') && returnSlots.some((s) => s.status === 'open');
    if (opener.isConnected && !lastLock) opener.focus();
    else focusAfterReturn(titleRef.current); // the last lock, and a ghost waits: focus goes to the ghost
  }, [openSlot, openSlotId, slots, returnSlots, zoom]);

  const close = (): void => setOpenSlotId(null);

  function activate(slot: LockSlotState | ReturnSlotState, opener: HTMLElement): void {
    if (slot.status !== 'open') {
      setStatusText(SLOT_STATUS_WORDS[slot.status]);
      return;
    }
    setStatusText('');
    setHasOpenedLock(true);
    openerRef.current = opener;
    zoom.zoomTo(opener);
    dispatch({ type: 'openLock', slotId: slot.slotId });
    setOpenSlotId(slot.slotId);
  }

  const scene = sceneState.status === 'ready' ? sceneState.scene : null;
  const hasStage = scene !== null && artRoom !== null;
  // The ghost bursts out as soon as the evidence closes; the "Something followed you" card follows it.
  const beats = useHauntBeats(state.currentRoomId, hauntNotices, openSlot !== undefined,
    conceptTitle !== undefined, hasStage);
  const paintedGhosts = ghosts.filter((ghost) => ghost.conceptId !== beats.hidden);
  const spirits = (room?.spiritCandles ?? []).filter(({ returnSlotId }) => returnSlotId !== openSlot?.slotId);
  const { arrivals, recalled } = useHauntReturns(returnSlots, spirits, conceptTitle !== undefined);
  const haunt = conceptTitle === undefined || !hasStage ? undefined : {
    title: conceptTitle, ghosts: paintedGhosts, returns: returnSlots, spirits, arriving: arrivals, recalled,
    source: (id: string) => originStation(state, id), activate, sweep: beats.sweep, shimmer: beats.shimmer,
  };
  const placedReturns = haunt === undefined ? [] : visibleGhosts(paintedGhosts).filter((ghost) => ghost.due);
  const listReturns = returnSlots.filter((slot) => !placedReturns.some((ghost) => ghost.conceptId === slot.conceptId));
  const sealedCount = scene === null ? 0 : sealedSceneStations(scene, slots).length;
  const playSound = useOptionalSound()?.play;
  const animatingDoor = clearedNow ?? notices.some((notice) => notice.kind === 'roomCleared' && notice.roomId === state.currentRoomId);
  const clearedWithoutArt = sceneState.status === 'failed' && animatingDoor;
  useEffect(() => {
    if (clearedWithoutArt) playSound?.('door-open');
  }, [clearedWithoutArt, playSound]);
  let panel: ReactNode = null;
  if (openSlot !== undefined && renderPanel !== undefined) {
    const content = renderPanel(openSlot, { openerRef, onClose: close });
    if (content !== null) {
      const concept = 'conceptId' in openSlot
        ? openSlot.conceptId
        : state.manifest.rooms[roomIndex]?.lockSlots.find((slot) => slot.slotId === openSlot.slotId)?.conceptId;
      panel = (
        <LockOverlay
          heading={LOCK_OBJECT_NAMES[openSlot.currentQuestionType]?.kind ?? ROOM_PLAY_LABELS.unplayableType}
          lockType={openSlot.currentQuestionType}
          solved={openSlot.status === 'solved'}
          evidence={openSlot.evidencePanelOpen}
          ghostRises={conceptTitle === undefined && openSlot.evidencePanelOpen && notices.some((notice) => notice.kind === 'ghostSpawned' && notice.conceptId === concept)}
          hints={state.settings.hintAllowance > 0 ? state.remainingHints : null}
          log={log}
          zoomed={zoom.at !== null}
          onClose={close}
        >
          {content}
        </LockOverlay>
      );
    }
  }

  function exits(box?: Box): ReactNode {
    if (!canGoOn && !canEnterDoor) return null;
    return (
      <div
        className={`room-screen__exits${box === undefined ? '' : ' room-screen__exits--placed'}`}
        style={box === undefined ? undefined : {
          '--exit-x': `${box.x + box.width / 2}px`,
          '--exit-y': `${box.y + box.height * 0.75}px`,
        } as CSSProperties}
      >
        {canGoOn ? (
          <button type="button" className="room-screen__next-room costume-seal" onClick={() => dispatch({ type: 'enterRoom', roomId: nextRoom.roomId })}>
            {ROOM_PLAY_LABELS.nextRoom}
          </button>
        ) : null}
        {canEnterDoor ? (
          <button
            type="button"
            className={`room-screen__door-button${canGoOn ? '' : ' costume-seal'}`}
            aria-label={doorButtonName()}
            onClick={() => dispatch({ type: 'enterFinalDoor' })}
          >
            {doorButtonName()}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <PlayStage className="room-screen" labelledBy="room-screen-title"
      describedBy={sealedCount > 0 ? 'room-sealed-description' : undefined}
      title={<h1 id="room-screen-title" className="room-screen__title" ref={titleRef} tabIndex={-1}>
        {room === undefined ? '' : roomDisplayName(roomIndex)}
      </h1>}
      progress={roomIndex < 0 ? null : <>
        <p className="room-screen__position">
          {ROOM_SHELL_COPY.roomPosition(roomIndex + 1, rooms)}
        </p>
        <p>{ROOM_SHELL_COPY.locks(slots.filter((slot) => slot.status !== 'open').length, slots.length)}</p>
        <p>{ROOM_SHELL_COPY.returning(new Set(ghosts.map((ghost) => ghost.conceptId)).size)}</p>
        {showSampleLabel ? <p className="room-screen__sample-label">{SAMPLE_CRYPT_LABEL}</p> : null}
      </>}
      hints={{ total: state.settings.hintAllowance, remaining: state.remainingHints }}
      notes={<>
        {shortened && roomIndex === 0 ? <p className="room-screen__shortened" data-testid="crypt-shortened">
          {ROOM_PLAY_LABELS.cryptShortened(rooms, requested)}
        </p> : null}
        {returnSlots.some((s) => s.status === 'open') && haunt !== undefined ? <p className="room-screen__ghost-waits" data-testid="ghost-waits">{HAUNT_COPY.waits}</p> : null}
        {showEntranceHint ? <p className="room-screen__entrance-hint visually-hidden">{ROOM_PLAY_LABELS.chooseLock}</p> : null}
        {sealedCount > 0 ? <p id="room-sealed-description" className="visually-hidden">{ROOM_CHAPTER_COPY.sealed(sealedCount)}</p> : null}
      </>}
    >
      <div className={`room-screen__scene${hasStage ? ' room-screen__scene--full-bleed' : ''}`}
        data-room-entered={enteredRoomId !== null && enteredRoomId === state.currentRoomId ? 'true' : undefined}>
        {hasStage ? (
          <ArtStage
            key={room?.roomId}
            artRoom={artRoom}
            scene={scene}
            slots={drawn}
            cleared={room?.cleared ?? false}
            clearedNow={animatingDoor}
            roomId={room?.roomId}
            log={log}
            onActivate={activate}
            notices={notices}
            ghosts={ghosts}
            haunt={haunt}
            spiritCandleCount={spiritCandleCount}
            viewport={viewport} questionOpen={openSlot !== undefined} zoomAt={zoom.at} fullBleed
            exit={({ box }) => exits(box)}
          />
        ) : null}
      </div>
      <div className="room-screen__details">
        {plain.length > 0 ? (
          <ul className="room-screen__locks">
            {plain.map((slot) => (
              <li key={slot.slotId} className="room-screen__lock">
                <button
                  type="button"
                  className="room-screen__lock-button"
                  data-status={slot.status}
                  aria-label={lockName(slot.stationType, slot.status)}
                  onClick={(event) => activate(slot, event.currentTarget)}
                >
                  {lockName(slot.stationType, slot.status)}
                  {slot.status === 'settled' ? <SealGraphic broken className="room-screen__broken-seal" /> : null}
                </button>
                {slot.status === 'challenged' ? (
                  <span className="room-screen__challenged">{ROOM_PLAY_LABELS.challengedLabel}</span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {listReturns.length > 0 ? (
          <ul className="room-screen__returns" data-testid="return-slots">
            {listReturns.map((slot) => {
              const name = hauntReturnName(slot, conceptTitle);
              return (
                <li key={slot.slotId} className="room-screen__lock">
                  <button
                    type="button"
                    className="room-screen__return-button"
                    data-status={slot.status}
                    aria-label={name}
                    onClick={(event) => activate(slot, event.currentTarget)}
                  >
                    {name}
                    {slot.status === 'settled' ? <SealGraphic broken className="room-screen__broken-seal" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
        {hasStage ? null : exits()}
        <GhostList visuallyHidden={hasStage} ghosts={haunt === undefined && conceptTitle !== undefined ? visibleGhosts(paintedGhosts) : ghosts}
          spiritCandleCount={spiritCandleCount} conceptTitle={hasStage ? undefined : conceptTitle} />
        <p className="room-screen__status" data-testid="slot-status">{statusText}</p>
      </div>
      <div className="room-screen__panel-slot" data-testid="panel-slot">
        {panel}
      </div>
    </PlayStage>
  );
}
