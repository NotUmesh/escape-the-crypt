import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { z } from '@escape-the-crypt/core';
import type { LockType } from '@escape-the-crypt/core';

/**
 * Moving parts of two close-ups (asset contract v2.4 section 15): the Séance Board's planchette and
 * the Vault Dial's face. A lock panel says what the learner did (an option chosen, a wheel turned);
 * the close-up moves its layer to match. Without the layers nothing moves and nothing breaks.
 */
export type CloseUpMove =
  | { readonly kind: 'planchette'; readonly option: number | null }
  | { readonly kind: 'dial'; readonly turns: number };

export const CloseUpMotion = createContext<((move: CloseUpMove) => void) | null>(null);

/** For lock panels: reports a move, or does nothing outside a close-up. */
export function useCloseUpMotion(): (move: CloseUpMove) => void {
  const report = useContext(CloseUpMotion);
  return report ?? (() => undefined);
}

const point = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
const SeanceSceneSchema = z.object({ options: z.array(point).min(1).max(6), rest: point });
const DialSceneSchema = z.object({ pivot: point, stepDegrees: z.number().positive().max(360) });
type SeanceScene = z.infer<typeof SeanceSceneSchema>;
type DialScene = z.infer<typeof DialSceneSchema>;

function useLockScene<T>(lockType: LockType, wanted: LockType, schema: z.ZodType<T>): T | null {
  const [scene, setScene] = useState<T | null>(null);
  useEffect(() => {
    if (lockType !== wanted) return undefined;
    const request = new AbortController();
    void fetch(`/art/locks/${lockType}/scene.json`, { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const parsed = schema.safeParse(await response.json());
        if (parsed.success && !request.signal.aborted) setScene(parsed.data);
      })
      .catch(() => undefined);
    return () => request.abort();
  }, [lockType, wanted, schema]);
  return lockType === wanted ? scene : null;
}

/** Two full-frame layers that show only once both have loaded, so a missing one leaves the still close-up. */
function useBothLoaded(): readonly [boolean, () => void, () => void] {
  const [count, setCount] = useState(0);
  const [failed, setFailed] = useState(false);
  return [count >= 2 && !failed, () => setCount((n) => n + 1), () => setFailed(true)] as const;
}

function Planchette({ scene, option, className }: { readonly scene: SeanceScene; readonly option: number | null; readonly className: string }): ReactNode {
  const [ready, loaded, failed] = useBothLoaded();
  const target = option === null ? scene.rest : scene.options[option] ?? scene.rest;
  const dx = (target.x - scene.rest.x) * 100;
  const dy = (target.y - scene.rest.y) * 100;
  const base = '/art/locks/seance-board';
  return <>
    <img alt="" draggable={false} className={className} data-visible={ready} data-part="board"
      src={`${base}/closed-board.webp`} onLoad={loaded} onError={failed} />
    <img alt="" draggable={false} className={`${className} lock-overlay__moving`} data-visible={ready} data-part="planchette"
      data-option={option ?? 'rest'} src={`${base}/planchette.webp`} onLoad={loaded} onError={failed}
      style={{ translate: `${dx}% ${dy}%` }} />
  </>;
}

function DialFace({ scene, turns, className }: { readonly scene: DialScene; readonly turns: number; readonly className: string }): ReactNode {
  const [ready, loaded, failed] = useBothLoaded();
  const base = '/art/locks/combination-dial';
  return <>
    <img alt="" draggable={false} className={className} data-visible={ready} data-part="body"
      src={`${base}/closed-body.webp`} onLoad={loaded} onError={failed} />
    <img alt="" draggable={false} className={`${className} lock-overlay__moving`} data-visible={ready} data-part="dial"
      data-turns={turns} src={`${base}/dial-face.webp`} onLoad={loaded} onError={failed}
      style={{ transformOrigin: `${scene.pivot.x * 100}% ${scene.pivot.y * 100}%`, rotate: `${turns * scene.stepDegrees}deg` }} />
  </>;
}

/** The moving layers over the closed close-up. Drawn only while the lock is not yet open. */
export function MovingParts({ lockType, move, className }: {
  readonly lockType: LockType;
  readonly move: CloseUpMove | null;
  readonly className: string;
}): ReactNode {
  const seance = useLockScene(lockType, 'seance-board', SeanceSceneSchema);
  const dial = useLockScene(lockType, 'combination-dial', DialSceneSchema);
  if (seance !== null) return <Planchette scene={seance} option={move?.kind === 'planchette' ? move.option : null} className={className} />;
  if (dial !== null) return <DialFace scene={dial} turns={move?.kind === 'dial' ? move.turns : 0} className={className} />;
  return null;
}
