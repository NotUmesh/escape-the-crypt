import { useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Flame } from './flame';
import { GhostFigure } from './ghost-layer';
import { HAUNT_COPY as copy } from './haunt-copy';
import { hauntPaths } from './haunt-lane';
import type { ViewportPoint as Point } from './hotspot-geometry';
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

function clampPoint(point: Point, stage: Viewport, margin: number): Point {
  return {
    x: Math.max(margin, Math.min(point.x, stage.width - margin)),
    y: Math.max(margin, Math.min(point.y, stage.height - margin)),
  };
}

function nearest(points: readonly Point[], from: Point): Point {
  return points.reduce((best, point) =>
    Math.hypot(point.x - from.x, point.y - from.y) < Math.hypot(best.x - from.x, best.y - from.y) ? point : best,
  points[0] ?? from);
}

export function HauntStage({ haunt, layout, stage }: {
  readonly haunt: RoomHaunt;
  readonly layout: SceneLayout;
  readonly stage: Viewport;
}): ReactNode {
  const { ghosts, returns, spirits, source, title } = haunt;
  const [tagged, setTagged] = useState<string>();
  const size = 44;
  const paths = useMemo(() => hauntPaths(layout.hauntLane, Math.hypot(size, size) / 2, stage.width, stage.height),
    [layout.hauntLane, stage.width, stage.height]);
  const anchors = layout.ghostAnchors.map((p) => clampPoint(p, stage, size / 2));
  const home = paths[0]?.start ?? anchors[0] ?? clampPoint({ x: stage.width / 2, y: size }, stage, size / 2);
  const ordered = visibleGhosts(ghosts);
  const possessions = new Set<string>();
  const occupied: Point[] = [];
  const radius = size / 2;
  const free = (p: Point) => occupied.every(({ x, y }) => Math.abs(x - p.x) >= size || Math.abs(y - p.y) >= size)
    && layout.locks.every(({ box }) => p.x + radius <= box.x || p.x - radius >= box.x + Math.max(size, box.width)
      || p.y + radius <= box.y || p.y - radius >= box.y + Math.max(size, box.height));
  const candidates = [...paths.map(({ start }) => start), ...[0.2, 0.5, 0.8].flatMap((ratio) =>
    [size, stage.height - size].map((y) => clampPoint({ x: stage.width * ratio, y }, stage, radius)))];
  const returnPositions = new Map(returns.flatMap((slot) => {
    const sealed = layout.sealed.find(({ type, anchor }) => type === slot.currentQuestionType && !possessions.has(type)
      && free(clampPoint(anchor, stage, radius)));
    if (sealed !== undefined) possessions.add(sealed.type);
    const point = sealed === undefined
      ? nearest(anchors.filter(free), nearest(candidates.filter(free), home))
      : clampPoint(sealed.anchor, stage, radius);
    occupied.push(point);
    return [[slot.slotId, { point, possessed: sealed !== undefined }] as const];
  }));
  return (
    <div className="haunt-stage" data-testid="haunt-stage">
      {ghosts.length > 2 && <div className="haunt-frost" aria-hidden="true" />}
      {ghosts.length > 5 && <div className="haunt-mist" aria-hidden="true" style={{
        clipPath: layout.hauntLane.length < 3 ? undefined
          : `polygon(${layout.hauntLane.map(({ x, y }) => `${x}px ${y}px`).join(', ')})`,
      }} />}
      {haunt.shimmer && <div className="haunt-shimmer" aria-hidden="true" />}
      {ordered.map((ghost, index) => {
        const path = paths[Math.floor(index * paths.length / Math.max(ordered.length, 1))];
        const start = path?.start ?? anchors[index % anchors.length] ?? home;
        const end = path?.end ?? (layout.hauntLane.length === 0 ? anchors[(index + 1) % anchors.length] : undefined) ?? start;
        const slot = returns.find((item) => item.conceptId === ghost.conceptId && item.status === 'open');
        const target = slot === undefined ? undefined : returnPositions.get(slot.slotId);
        const at = target?.point ?? start;
        const arriving = slot !== undefined && haunt.arriving.some(({ slotId }) => slotId === slot.slotId);
        const priorReturn = returns.find((item) => item.conceptId === ghost.conceptId && item.returnNumber === ghost.returnNumber - 1);
        const origin = arriving ? start : (priorReturn && returnPositions.get(priorReturn.slotId)?.point)
          ?? layout.locks.find(({ lockType }) => lockType === source(ghost.conceptId))?.candle ?? home;
        const sprite = `ghost-${index % 3 + 1}`;
        const label = slot === undefined ? copy.later(title(ghost.conceptId)) : copy.due(title(ghost.conceptId));
        const sweeping = haunt.sweep === ghost.conceptId;
        const style = {
          left: at.x, top: at.y,
          '--drift-x': `${end.x - start.x}px`, '--drift-y': `${end.y - start.y}px`,
          '--drift-period': `${20 + index * 4}s`, '--sweep-x': `${origin.x - at.x}px`, '--sweep-y': `${origin.y - at.y}px`,
        } as CSSProperties;
        return (
          <div className={`haunt-position${sweeping || arriving ? ' haunt-position--sweep' : ''}`}
            data-ghost={ghost.conceptId} data-state={sweeping ? 'sweeping' : 'present'} data-return={ghost.returnNumber}
            key={ghost.conceptId} style={style}>
            <button type="button" className={`haunt-ghost${slot === undefined ? ' haunt-ghost--drift' : ' room-screen__return-button haunt-ghost--return'}`}
              data-status={slot?.status} data-possession={target?.possessed || undefined}
              aria-label={label} aria-pressed={slot === undefined ? tagged === ghost.conceptId : undefined}
              onClick={(event) => {
                if (slot !== undefined) haunt.activate(slot, event.currentTarget);
                else setTagged(tagged === ghost.conceptId ? undefined : ghost.conceptId);
              }}>
              <span className="haunt-body" aria-hidden="true"><Sprite key={sprite} name={sprite} fallback={<GhostFigure />} /></span>
              <span className="haunt-tag costume-tag" aria-hidden="true">{label}</span>
            </button>
          </div>
        );
      })}
      {spirits.map((spirit) => {
        const at = returnPositions.get(spirit.returnSlotId)?.point ?? home;
        const fresh = haunt.recalled.some(({ returnSlotId }) => returnSlotId === spirit.returnSlotId);
        return (
          <div className="haunt-spirit" key={spirit.returnSlotId} role="img" aria-label={copy.recalled}
            style={{ left: at.x, top: at.y }}>
            {fresh && ghosts.length < 5 && <span className="haunt-dissolve" aria-hidden="true"><GhostFigure /></span>}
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
