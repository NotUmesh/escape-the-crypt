import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { State } from '@escape-the-crypt/core';
import { useOptionalSound } from '../sound';
import { GhostFigure } from './ghost-layer';
import { HAUNT_COPY } from './haunt-copy';
import './final-door-haunt.css';

/** A ghost at a seal: its concept's title, and which of the three ghost sprites it wears. */
export interface SealHaunt {
  readonly title: string;
  readonly sprite: string;
}

/**
 * The seals a ghost has taken over at the final door: each open return seal, keyed by slot, with its
 * concept's title (Step 6: "a ghost whose concept is on a seal takes over that seal").
 */
export function sealHaunts(state: State, title: (conceptId: string) => string): ReadonlyMap<string, SealHaunt> {
  const out = new Map<string, SealHaunt>();
  state.finalDoor.slots.forEach((slot, index) => {
    if (slot.origin === 'return' && slot.status === 'open') {
      out.set(slot.slotId, { title: title(slot.conceptId), sprite: `ghost-${(index % 3) + 1}` });
    }
  });
  return out;
}

/**
 * Seals whose ghost was just banished (its return answered right), with the concept's title. The
 * ghost then dissolves upward with `ghost-return`, "Banished: …" shows for a few seconds, and the
 * spirit candle stays at the seal. Seals already banished when the door mounts do not replay it.
 */
export function useBanishedSeals(state: State, title: (conceptId: string) => string): ReadonlyMap<string, string> {
  const play = useOptionalSound()?.play;
  const spirits = state.finalDoor.spiritCandles;
  const seen = useRef(new Set(spirits.map((s) => s.returnSlotId)));
  const [banished, setBanished] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    const fresh = spirits.filter((s) => !seen.current.has(s.returnSlotId));
    if (fresh.length === 0) return undefined;
    for (const s of fresh) seen.current.add(s.returnSlotId);
    play?.('ghost-return');
    play?.('spirit-candle');
    setBanished(new Map(fresh.map((s) => [s.returnSlotId, title(s.conceptId)])));
    const timer = setTimeout(() => setBanished(new Map()), 4000);
    return () => clearTimeout(timer);
  }, [spirits, play, title]);
  return banished;
}

function GhostSprite({ name }: { readonly name: string }): ReactNode {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const url = `/art/ghosts/${name}`;
  return <>
    {status !== 'ready' ? <GhostFigure /> : null}
    {status !== 'failed' && <img alt="" draggable={false} hidden={status !== 'ready'} src={`${url}.webp`}
      srcSet={`${url}.webp 1x, ${url}@2x.webp 2x`} onLoad={() => setStatus('ready')} onError={() => setStatus('failed')} />}
  </>;
}

/** The ghost hovering in front of its seal, cold and slowly pulsing. Drawn for sight; it takes no input. */
export function SealGhost({ haunt }: { readonly haunt: SealHaunt }): ReactNode {
  return <span className="final-door__seal-ghost" data-testid="seal-ghost" aria-hidden="true"><GhostSprite name={haunt.sprite} /></span>;
}

/** A banished seal: the ghost rising away, the line, and the spirit candle that stays. */
export function SealBanished({ title, fresh }: { readonly title: string | undefined; readonly fresh: boolean }): ReactNode {
  return <>
    {fresh ? <span className="final-door__seal-dissolve" aria-hidden="true"><GhostFigure /></span> : null}
    {fresh && title !== undefined ? <span className="final-door__seal-banished" data-testid="seal-banished">{HAUNT_COPY.banished(title)}</span> : null}
    <span className="final-door__seal-spirit" data-testid="seal-spirit" aria-hidden="true">
      <img alt="" draggable={false} src="/art/ghosts/spirit-candle.webp" onError={(event) => { event.currentTarget.hidden = true; }} />
    </span>
  </>;
}
