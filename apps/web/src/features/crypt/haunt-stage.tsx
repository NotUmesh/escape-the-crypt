import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Flame } from './flame';
import { GhostFigure } from './ghost-layer';
import { HAUNT_COPY as copy } from './haunt-copy';
import { DRIFT_SIZE, SETTLED_SIZE, clampPoint, lanePaths, placeReturns } from './haunt-placement';
import { visibleGhosts } from './room-haunt';
import type { RoomHaunt } from './room-haunt';
import type { SceneLayout } from './scene-layout';
import type { Viewport } from './crop-mapping';
import './haunt-stage.css';

function Sprite({ name, fallback }: { readonly name: string; readonly fallback?: ReactNode }): ReactNode {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const url = `/art/ghosts/${name}`;
  return <>
    {status !== 'ready' ? fallback : null}
    {status !== 'failed' && <img className="haunt-sprite" alt="" draggable={false}
      hidden={status !== 'ready'} src={`${url}.webp`} srcSet={`${url}.webp 1x, ${url}@2x.webp 2x`}
      onLoad={() => setStatus('ready')} onError={() => setStatus('failed')} />}
  </>;
}

/** "Banished: …" beside a freshly lit spirit candle, for a few seconds. */
function BanishedLine({ text }: { readonly text: string }): ReactNode {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShown(false), 4000);
    return () => clearTimeout(timer);
  }, []);
  return shown ? <span className="haunt-banished station-tag" data-testid="ghost-banished">{text}</span> : null;
}

/**
 * The ghosts in a room, as antagonists. A wrong answer's ghost bursts out of its station at full size
 * with a brief cold darkening, then drifts in the haunt lane at twice its old size and follows the
 * learner from room to room. When its question is due it takes over a sealed station of the same
 * kind (cold, pulsing, clickable, its tag reading "Haunted: …") or settles large at a ghost anchor.
 * Answered right, it dissolves upward and its spirit candle stays at the station.
 */
export function HauntStage({ haunt, layout, stage }: {
  readonly haunt: RoomHaunt;
  readonly layout: SceneLayout;
  readonly stage: Viewport;
}): ReactNode {
  const { ghosts, returns, spirits, source, title } = haunt;
  const [tagged, setTagged] = useState<string>();
  const paths = useMemo(() => lanePaths(layout, stage), [layout, stage]);
  const anchors = layout.ghostAnchors.map((p) => clampPoint(p, stage, DRIFT_SIZE / 2));
  const home = paths[0]?.start ?? anchors[0] ?? clampPoint({ x: stage.width / 2, y: DRIFT_SIZE }, stage, DRIFT_SIZE / 2);
  const ordered = visibleGhosts(ghosts);
  const placed = placeReturns(returns, layout, stage);
  const chilled = haunt.shimmer || haunt.sweep !== undefined;
  return (
    <div className="haunt-stage" data-testid="haunt-stage">
      {ghosts.length > 2 && <div className="haunt-frost" aria-hidden="true" />}
      {ghosts.length > 5 && <div className="haunt-mist" aria-hidden="true" style={{
        clipPath: layout.hauntLane.length < 3 ? undefined
          : `polygon(${layout.hauntLane.map(({ x, y }) => `${x}px ${y}px`).join(', ')})`,
      }} />}
      {chilled && <div className="haunt-chill" data-testid="haunt-chill" aria-hidden="true" />}
      {haunt.shimmer && <div className="haunt-shimmer" aria-hidden="true" />}
      {ordered.map((ghost, index) => {
        const path = paths[Math.floor(index * paths.length / Math.max(ordered.length, 1))];
        const start = path?.start ?? anchors[index % anchors.length] ?? home;
        const end = path?.end ?? (layout.hauntLane.length === 0 ? anchors[(index + 1) % anchors.length] : undefined) ?? start;
        const slot = returns.find((item) => item.conceptId === ghost.conceptId && item.status === 'open');
        const target = slot === undefined ? undefined : placed.get(slot.slotId);
        const at = target?.point ?? start;
        const arriving = slot !== undefined && haunt.arriving.some(({ slotId }) => slotId === slot.slotId);
        // It bursts out of the centre of the station it was missed at.
        const station = layout.locks.find(({ lockType }) => lockType === source(ghost.conceptId))?.box;
        const origin = arriving ? start : station === undefined ? home : { x: station.x + station.width / 2, y: station.y + station.height / 2 };
        const sprite = `ghost-${index % 3 + 1}`;
        const label = slot === undefined ? copy.later(title(ghost.conceptId)) : copy.due(title(ghost.conceptId));
        const sweeping = haunt.sweep === ghost.conceptId;
        const possessed = target?.possessed;
        const size = slot === undefined ? DRIFT_SIZE : SETTLED_SIZE;
        const style = {
          left: at.x, top: at.y,
          '--ghost-size': `${size}px`,
          '--drift-x': `${end.x - start.x}px`, '--drift-y': `${end.y - start.y}px`,
          '--drift-period': `${20 + index * 4}s`, '--sweep-x': `${origin.x - at.x}px`, '--sweep-y': `${origin.y - at.y}px`,
          '--burst-scale': String(Math.max(2, Math.min(5, (stage.height * 0.55) / size))),
          ...(possessed === undefined ? {} : {
            '--possess-w': `${possessed.box.width}px`, '--possess-h': `${possessed.box.height}px`,
          }),
        } as CSSProperties;
        return (
          <div className={`haunt-position${sweeping || arriving ? ' haunt-position--sweep' : ''}${sweeping ? ' haunt-position--burst' : ''}`}
            data-ghost={ghost.conceptId} data-state={sweeping ? 'sweeping' : 'present'} data-return={ghost.returnNumber}
            key={ghost.conceptId} style={style}>
            <button type="button" className={`haunt-ghost${slot === undefined ? ' haunt-ghost--drift' : ' room-screen__return-button haunt-ghost--return'}`}
              data-status={slot?.status} data-possession={possessed === undefined ? undefined : 'true'}
              data-station={possessed?.type}
              aria-label={label} aria-pressed={slot === undefined ? tagged === ghost.conceptId : undefined}
              onClick={(event) => {
                if (slot !== undefined) haunt.activate(slot, event.currentTarget);
                else setTagged(tagged === ghost.conceptId ? undefined : ghost.conceptId);
              }}>
              <span className="haunt-body" aria-hidden="true"><Sprite key={sprite} name={sprite} fallback={<GhostFigure />} /></span>
              {possessed === undefined ? <span className="haunt-tag costume-tag" aria-hidden="true">{label}</span> : null}
            </button>
          </div>
        );
      })}
      {spirits.map((spirit) => {
        const at = placed.get(spirit.returnSlotId)?.point ?? spiritHome(spirit.returnSlotId, haunt, layout) ?? home;
        const fresh = haunt.recalled.some(({ returnSlotId }) => returnSlotId === spirit.returnSlotId);
        return (
          <div className="haunt-spirit" key={spirit.returnSlotId} role="img" aria-label={copy.recalled}
            style={{ left: at.x, top: at.y }}>
            {fresh && ghosts.length < 5 && <span className="haunt-dissolve" aria-hidden="true"><GhostFigure /></span>}
            {fresh ? <BanishedLine text={copy.banished(title(spirit.conceptId))} /> : null}
            <span className="haunt-spirit__body" aria-hidden="true">
              <Sprite name="spirit-candle" fallback={<span className="haunt-spirit__wax" />} />
            </span>
            <Flame kind="spirit" x={0} y={-13} scale={1} frameWidth={layout.frame.width}
              ignite={fresh} />
          </div>
        );
      })}
    </div>
  );
}

/** A spirit candle stays where its ghost was answered: the sealed station of that question's kind. */
function spiritHome(returnSlotId: string, haunt: RoomHaunt, layout: SceneLayout) {
  const slot = haunt.returns.find((item) => item.slotId === returnSlotId);
  const sealed = slot === undefined ? undefined : layout.sealed.find(({ type }) => type === slot.currentQuestionType);
  return sealed === undefined ? undefined : { x: sealed.box.x + sealed.box.width / 2, y: sealed.box.y + sealed.box.height / 2 };
}
