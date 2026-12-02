import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useOptionalSound } from '../sound';
import { ArtImage } from './art-image';
import type { ArtContext } from './art-image';

const DROP_MS = 600;

export function useRoomDoor(cleared: boolean, animate: boolean, reduced: boolean) {
  const [hasChains, setHasChains] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'dropping' | 'open'>('idle');
  const playedChains = useRef(false);
  const playedDoor = useRef(false);
  const play = useOptionalSound()?.play;
  const dropping = cleared && !reduced &&
    (phase === 'dropping' || (phase === 'idle' && animate && hasChains));
  const open = cleared && !dropping;

  useLayoutEffect(() => {
    if (cleared && animate && phase === 'idle') setPhase(dropping ? 'dropping' : 'open');
    else if (phase === 'dropping' && reduced) setPhase('open');
  }, [animate, cleared, dropping, phase, reduced]);

  useEffect(() => {
    if (!cleared || phase === 'idle') return;
    if (hasChains && !playedChains.current) {
      playedChains.current = true;
      play?.('chains-fall');
    }
    if (open && !playedDoor.current) {
      playedDoor.current = true;
      play?.('door-open');
    }
  }, [cleared, hasChains, open, phase, play]);

  useEffect(() => {
    if (!dropping) return;
    const timer = setTimeout(() => setPhase('open'), DROP_MS);
    return () => clearTimeout(timer);
  }, [dropping]);

  return { dropping, open, crossfade: open && !reduced && (animate || phase === 'open'),
    loadChains: () => { if (!cleared) setHasChains(true); } };
}

export function DoorChains({ ctx, dropping, onLoad }: {
  readonly ctx: ArtContext;
  readonly dropping: boolean;
  readonly onLoad: () => void;
}): ReactNode {
  return <ArtImage ctx={ctx} layer="door" file="door-chains.webp"
    className={dropping ? 'art-layer--chains-drop' : undefined} onLoad={onLoad} />;
}
