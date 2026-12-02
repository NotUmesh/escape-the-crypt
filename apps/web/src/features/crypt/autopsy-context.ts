import { useEffect, useRef, useState } from 'react';
import type { State } from '@escape-the-crypt/core';
import type { ReactNode } from 'react';
import type { RoomAction } from '../../state/room-actions';
import type { RoomBinding } from '../../state/room-binding';
import { useOptionalSound } from '../sound';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';

export interface AutopsyContext {
  readonly state: State;
  readonly assets: RoomBinding['assets'];
  readonly dispatch: (action: RoomAction) => void;
  readonly announce: (message: string) => void;
  readonly sampleTitle: string;
  readonly onRollUp: () => void;
  readonly onReplay: () => void;
  readonly rolling: boolean;
}

export type RenderAutopsy = (context: AutopsyContext) => ReactNode;

export function useAutopsyRoll(onClosed: (() => void) | undefined, finish: () => void) {
  const [rolling, setRolling] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const play = useOptionalSound()?.play;
  useEffect(() => {
    if (!rolling) return;
    const timer = setTimeout(() => { setRolling(false); finish(); }, reducedMotion ? 180 : 700);
    return () => clearTimeout(timer);
  }, [finish, reducedMotion, rolling]);
  return {
    rolling,
    start: (leave: () => void): void => {
      if (onClosed === undefined) leave();
      else {
        play?.('scroll-roll');
        setRolling(true);
      }
    },
  };
}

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
