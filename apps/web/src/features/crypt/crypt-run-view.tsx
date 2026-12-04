import { useContext } from 'react';
import type { ReactNode } from 'react';
import { SAMPLE_CRYPT_LABEL } from '@escape-the-crypt/core';
import type { RoomAction } from '../../state/room-actions';
import type { RoomBinding } from '../../state/room-binding';
import { AutopsyScroll } from '../desk/autopsy-scroll';
import { useSceneAmbience } from '../sound';
import { StartFailed } from './crypt-start-failed';
import { FinalDoor } from './final-door';
import { PlayMenuSlot } from './play-stage';
import { RoomPanel } from './room-panel';
import { RoomScreen } from './room-screen';
import { HauntChapter } from './haunt-context';
import type { SceneLoader } from './use-scene';
import type { RenderAutopsy } from './autopsy-context';

export interface CryptRunViewProps {
  readonly binding: RoomBinding;
  readonly dispatch: (action: RoomAction) => void;
  /** What shows while no run is playing. */
  readonly startView: ReactNode;
  readonly loadSceneImpl?: SceneLoader;
  readonly autopsyRequested: boolean;
  readonly onOpenAutopsy: () => void;
  /** View-only: true once the learner closed the Evidence_Panel of the escaping answer. */
  readonly escapeEvidenceDismissed: boolean;
  readonly onEscapeEvidenceDismissed: () => void;
  readonly announce: (message: string) => void;
  readonly sampleTitle: string;
  readonly renderAutopsy?: RenderAutopsy;
  readonly onRollUp: () => void;
  readonly onReplay: () => void;
  readonly rolling: boolean;
}

/** Chooses the screen for the run: the start view, the room, the final door, the escape view or the Autopsy. */
export function CryptRunView({
  binding,
  dispatch,
  startView,
  loadSceneImpl,
  autopsyRequested,
  onOpenAutopsy,
  escapeEvidenceDismissed,
  onEscapeEvidenceDismissed,
  announce,
  sampleTitle,
  renderAutopsy,
  onRollUp,
  onReplay,
  rolling,
}: CryptRunViewProps): ReactNode {
  const { state, notices, phase, startError } = binding;
  const menu = useContext(PlayMenuSlot);
  const hosted = useContext(HauntChapter) !== null;
  // "Sample crypt" sits in the door's header, not in a bar of its own.
  const sampleLabel = binding.assets?.source !== 'notes';
  const escapeEvidence = !escapeEvidenceDismissed && binding.assets !== null &&
    (state?.finalDoor.slots.some((slot) => slot.evidencePanelOpen) ?? false);
  // The dawn (birds) plays over the escape view and stops once the Autopsy opens.
  useSceneAmbience(phase !== 'running' || state === null || autopsyRequested ? null :
    state.status === 'escaped' && !escapeEvidence ? 'amb-dawn' :
    state.atFinalDoor ? 'amb-final-door' : 'amb-crypt');
  let view: ReactNode;
  if (phase === 'start-failed') {
    view = <StartFailed error={startError} dispatch={dispatch} />;
  } else if (phase !== 'running' || state === null) {
    view = startView;
  } else if (state.status === 'escaped') {
    // The answer that escaped the run still shows its Evidence_Panel. Its Continue is local (no Event),
    // because the runtime rejects every Event after the escape. Only then does the escape view appear.
    if (autopsyRequested) {
      const autopsy = renderAutopsy === undefined ? (
        <AutopsyScroll
          state={state}
          assets={binding.assets}
          announce={announce}
          sampleTitle={sampleTitle}
          onReplay={onReplay}
          onRollUp={onRollUp}
          rolling={rolling}
        />
      ) : renderAutopsy({ state, assets: binding.assets, dispatch, announce, sampleTitle, onRollUp, onReplay, rolling });
      view = <>{menu ? <div className="crypt-autopsy-menu">{menu}</div> : null}
        {sampleLabel ? <p className="room-screen__sample-label crypt-autopsy__label">{SAMPLE_CRYPT_LABEL}</p> : null}{autopsy}</>;
    } else if (escapeEvidence) {
      view = (
        <FinalDoor
          state={state}
          dispatch={dispatch}
          notices={binding.notices}
          assets={binding.assets}
          rejection={binding.rejection}
          eventLog={binding.eventLog}
          loadSceneImpl={loadSceneImpl}
          onEscapeEvidenceDismissed={() => onEscapeEvidenceDismissed()}
          showSampleLabel={sampleLabel}
        />
      );
    } else {
      view = <FinalDoor escaped loadSceneImpl={loadSceneImpl} onOpenAutopsy={() => onOpenAutopsy()} showSampleLabel={sampleLabel}
        announce={announce} />;
    }
  } else if (state.status === 'in progress') {
    view = state.atFinalDoor ? (
      <FinalDoor
        state={state}
        dispatch={dispatch}
        notices={binding.notices}
        assets={binding.assets}
        rejection={binding.rejection}
        eventLog={binding.eventLog}
        loadSceneImpl={loadSceneImpl}
        showSampleLabel={sampleLabel}
        runId={binding.runId}
      />
    ) : (
      <RoomScreen
        state={state}
        dispatch={dispatch}
        notices={notices}
        hauntNotices={binding.heldNotices}
        conceptTitle={hosted && binding.assets !== null ? (id) => binding.assets?.content.concepts[id]?.title ?? id : undefined}
        clearedNow={binding.heldNotices?.some((notice) => notice.kind === 'roomCleared' && notice.roomId === state.currentRoomId)}
        loadSceneImpl={loadSceneImpl}
        showSampleLabel={binding.assets?.source !== 'notes'}
        renderPanel={(slot, controls) =>
          binding.assets === null ? null : (
            <RoomPanel
              slot={slot}
              state={state}
              assets={binding.assets}
              rejection={binding.rejection}
              eventLog={binding.eventLog}
              dispatch={dispatch}
              openerRef={controls.openerRef}
              onClose={controls.onClose}
            />
          )
        }
      />
    );
  } else {
    view = startView;
  }

  return view;
}
