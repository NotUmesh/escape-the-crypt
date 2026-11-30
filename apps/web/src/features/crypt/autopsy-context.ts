import { useEffect, useRef } from 'react';
import type { State } from '@escape-the-crypt/core';
import type { ReactNode } from 'react';
import type { RoomAction } from '../../state/room-actions';
import type { RoomBinding } from '../../state/room-binding';

export interface AutopsyContext {
  readonly state: State;
  readonly assets: RoomBinding['assets'];
  readonly dispatch: (action: RoomAction) => void;
  readonly announce: (message: string) => void;
  readonly sampleTitle: string;
  readonly onRollUp: () => void;
  readonly onReplay: () => void;
}

export type RenderAutopsy = (context: AutopsyContext) => ReactNode;

export function useAfterRunSave(binding: RoomBinding): (save: (() => Promise<boolean>) | undefined, action: () => void) => void {
  const pending = useRef<object | null>(null);
  useEffect(() => () => { pending.current = null; }, [binding.runId, binding.state]);
  return (save, action) => {
    if (pending.current !== null) return;
    if (save === undefined) {
      action();
      return;
    }
    const request = {};
    pending.current = request;
    void save().then((saved) => {
      if (pending.current !== request) return;
      pending.current = null;
      if (saved) action();
    });
  };
}
