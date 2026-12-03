import { useState } from 'react';
import type { ReactNode } from 'react';
import { apply } from '@escape-the-crypt/core';
import type { Event, State } from '@escape-the-crypt/core';
import { FinalDoor } from '../features/crypt/final-door';
import { LockAnnounceContext } from '../features/crypt/lock-panel-payload';
import type { RoomAction } from '../state/room-actions';
import { actionToEvent } from '../state/room-event-mapper';
import type { EventRoomAction } from '../state/room-actions';
import { failedSceneLoader } from './scene-fixtures';

export interface DoorProbe {
  state: State;
  readonly events: Event[];
  readonly announced: string[];
}

/**
 * The final door over a fixed starting State, with a dispatch that applies each action through the
 * core reducer (a refused one changes nothing). The art fails to load, so the seals are the plain list.
 */
export function DoorHarness({ start, probe, runId = 'run-test' }: {
  readonly start: State;
  readonly probe: DoorProbe;
  readonly runId?: string;
}): ReactNode {
  const [state, setState] = useState(start);
  probe.state = state;
  const dispatch = (action: RoomAction): void => {
    if (action.type === 'startRun' || action.type === 'playAgain' || action.type === 'returnToStart') return;
    const event = actionToEvent(action as EventRoomAction);
    setState((current) => {
      const r = apply(current, event);
      if (!r.ok) return current;
      probe.events.push(event);
      return r.state;
    });
  };
  return (
    <LockAnnounceContext.Provider value={(message) => probe.announced.push(message)}>
      <FinalDoor state={state} dispatch={dispatch} assets={null} rejection={null} eventLog={[]}
        loadSceneImpl={failedSceneLoader} runId={runId} />
    </LockAnnounceContext.Provider>
  );
}

export function newProbe(start: State): DoorProbe {
  return { state: start, events: [], announced: [] };
}
