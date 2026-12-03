import { useEffect, useRef, useState } from 'react';
import type { ReturnSlotState, State } from '@escape-the-crypt/core';
import { useOptionalSound } from '../sound';

export function useHauntReturns(returns: readonly ReturnSlotState[], spirits: State['rooms'][number]['spiritCandles'], enabled: boolean) {
  const play = useOptionalSound()?.play;
  const seen = useRef(new Set(returns.map(({ slotId }) => slotId)));
  const lit = useRef(new Set(spirits.map(({ returnSlotId }) => returnSlotId)));
  const [arrivals, setArrivals] = useState<readonly ReturnSlotState[]>([]);
  const [recalled, setRecalled] = useState<State['rooms'][number]['spiritCandles']>([]);
  useEffect(() => {
    if (!enabled) return;
    const arriving = returns.filter(({ slotId, status }) => status === 'open' && !seen.current.has(slotId));
    const recalling = spirits.filter(({ returnSlotId }) => !lit.current.has(returnSlotId));
    for (const { slotId } of arriving) {
      seen.current.add(slotId);
      play?.('ghost-return');
    }
    for (const { returnSlotId } of recalling) {
      lit.current.add(returnSlotId);
      // The ghost is banished (it dissolves upward), and its spirit candle lights.
      play?.('ghost-return');
      play?.('spirit-candle');
    }
    if (arriving.length > 0) setArrivals(arriving);
    if (recalling.length > 0) setRecalled(recalling);
  }, [enabled, play, returns, spirits]);
  return { arrivals, recalled };
}
