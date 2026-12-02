import { useEffect, useRef, useState } from 'react';
import type { Outcome_Notice } from '@escape-the-crypt/core';
import { useOptionalSound } from '../sound';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';

type Spawn = Extract<Outcome_Notice, { kind: 'ghostSpawned' }>;
interface Beat { readonly id: string; readonly room: string | null; readonly phase: 'waiting' | 'shimmer' | 'sweep' }

export function useHauntBeats(
  room: string | null, notices: readonly Outcome_Notice[], blocked: boolean, enabled: boolean, hasArt: boolean,
) {
  const play = useOptionalSound()?.play;
  const reduced = usePrefersReducedMotion();
  const seen = useRef(new WeakSet<Spawn>());
  const fresh = enabled ? notices.filter((notice): notice is Spawn => notice.kind === 'ghostSpawned' && !seen.current.has(notice)) : [];
  const [beat, setBeat] = useState<Beat | null>(null);
  const next = fresh[0];
  useEffect(() => {
    if (next === undefined) return;
    seen.current.add(next);
    setBeat({ id: next.conceptId, room, phase: 'waiting' });
  }, [next, room]);

  const current = beat?.room === room ? beat : null;
  useEffect(() => {
    if (current?.phase !== 'waiting' || blocked) return;
    setBeat(reduced || !hasArt ? null : { ...current, phase: 'shimmer' });
  }, [blocked, current, hasArt, reduced]);
  useEffect(() => {
    if (current === null || current.phase === 'waiting') return;
    if (reduced || !hasArt) { setBeat(null); return; }
    if (current.phase === 'sweep') play?.('ghost-sweep');
    const timer = setTimeout(
      () => setBeat(current.phase === 'shimmer' ? { ...current, phase: 'sweep' } : null),
      current.phase === 'shimmer' ? 500 : 600,
    );
    return () => clearTimeout(timer);
  }, [current, hasArt, play, reduced]);
  return {
    hidden: next?.conceptId ?? (current?.phase === 'sweep' ? undefined : current?.id),
    shimmer: current?.phase === 'shimmer' && !reduced,
    sweep: current?.phase === 'sweep' && !reduced ? current.id : undefined,
  };
}
