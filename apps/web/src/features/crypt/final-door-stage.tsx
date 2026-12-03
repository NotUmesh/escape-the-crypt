import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Outcome_Notice, State } from '@escape-the-crypt/core';
import { useArtSet } from '../art-sets';
import type { FinalDoorScene } from '../art-sets';
import { artEffectsFrom } from './art-effects';
import type { Viewport } from './crop-mapping';
import { DoorStage } from './door-stage';
import { drawnGhosts } from './drawn-ghosts';
import { SealList } from './final-door-seals';
import type { SealListProps } from './final-door-seals';
import { GhostLayer } from './ghost-layer';
import { momentsForStage } from './motion-moments';
import { placeSeals } from './seal-layout';
import type { PlacedSeal } from './seal-layout';
import { evenSealPoints } from './seal-spacing';
import { useElementSize, useWindowViewport } from './use-stage-size';
import type { RoomArt } from './use-room-art';

const DIRECTORY = '/art/final-door/desktop';

function ghostsBySeal(state: State, points: readonly PlacedSeal[]) {
  return {
    anchors: points.map(({ x, y, size = 44 }, index) => ({
      x: x + (index % 2 === 0 ? -1 : 1) * (size / 2 + 22), y: y + 10,
    })),
    anchorFor: (id: string, number: number) => state.finalDoor.slots.findIndex(
      (slot) => slot.conceptId === id && slot.returnNumber === number,
    ),
  };
}

interface Props extends Omit<SealListProps, 'points' | 'directory' | 'onFocus'> {
  readonly art: RoomArt;
  readonly state: State;
  readonly notices?: readonly Outcome_Notice[];
  readonly viewport?: Viewport;
}

export function FinalDoorStage({ art, ...props }: Props): ReactNode {
  const scene = useArtSet('final-door')?.desktop;
  const [usingFallback, setUsingFallback] = useState(false);
  if (scene !== undefined && !usingFallback) return <DedicatedStage scene={scene} {...props} />;
  const { state, notices, viewport, ...list } = props;
  // Don't replace a fallback seal after the learner has focused it or opened its question.
  const keepFallback = (): void => setUsingFallback(true);
  const onOpen: SealListProps['onOpen'] = (id, opener) => {
    keepFallback();
    list.onOpen(id, opener);
  };
  const fallbackList = { ...list, onFocus: keepFallback, onOpen };
  if (art.sceneState.status === 'loading') return null;
  if (art.sceneState.status !== 'ready' || art.artRoom === null) return <SealList {...fallbackList} points={null} />;
  return <DoorStage art={art} state={state} notices={notices} viewport={viewport} open={false}
    ghostPlacement={(layout) => {
      const points = placeSeals(layout.door.polygon, list.slots.length);
      return points === null ? { anchors: layout.ghostAnchors } : ghostsBySeal(state, points);
    }} overlay={(layout) => {
    const points = placeSeals(layout.door.polygon, list.slots.length);
    const seals = <SealList {...fallbackList} points={points} />;
    return points === null ? <div className="final-door__seals-fallback">{seals}</div> : seals;
  }} />;
}

function DedicatedStage({ state, notices = [], viewport, scene, ...list }: Omit<Props, 'art'> & {
  readonly scene: FinalDoorScene['desktop'];
}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const windowSize = useWindowViewport(viewport);
  const ratio = scene.size[0] / scene.size[1];
  const box = useElementSize(ref, { width: windowSize.width, height: windowSize.width / ratio });
  // The art covers the stage below the HUD: no letterbox and no page scroll, the edges crop.
  const width = Math.max(box.width, box.height * ratio);
  const height = width / ratio;
  const seals = evenSealPoints(scene.seals, Math.min(list.slots.length, scene.seals.length));
  const points = seals.map(({ x, y, scale }) => ({
    x: x * width, y: y * height, size: Math.max(44, scale * width / scene.size[0] * 320), labelAbove: false,
  }));
  // A ghost on a seal is drawn on that seal; the rest drift beside the seals as before.
  const onSeals = new Set(state.finalDoor.slots.filter((s) => list.haunts?.has(s.slotId) === true).map((s) => s.conceptId));
  const ghosts = drawnGhosts(state).filter((ghost) => !onSeals.has(ghost.conceptId)).slice(0, 5);
  const effects = artEffectsFrom(notices);
  const moments = momentsForStage(notices, {
    litSlotIds: new Set(state.finalDoor.slots.filter((slot) => slot.candleLit).map((slot) => slot.slotId)),
    pendingConceptIds: new Set(ghosts.map((ghost) => ghost.conceptId)),
  });
  return (
    <>
      <div ref={ref} className="final-door__viewport" style={{ '--door-ratio': String(ratio) } as CSSProperties}>
        <div className="final-door__art" data-testid="art-stage" data-door-set="dedicated"
          data-moment={moments.map((moment) => moment.kind).join(' ')}
          style={{ width, height, left: (box.width - width) / 2, top: (box.height - height) / 2 }}>
          <img className="final-door__background" alt="" src={`${DIRECTORY}/background.webp`}
            srcSet={`${DIRECTORY}/background.webp 1x, ${DIRECTORY}/background@2x.webp 2x`} />
          <GhostLayer {...ghostsBySeal(state, points)} frameWidth={width} ghosts={ghosts}
            effects={effects} spiritCandleCount={state.finalDoor.spiritCandles.length} />
          <SealList {...list} slots={list.slots.slice(0, points.length)} points={points} directory={DIRECTORY} />
        </div>
      </div>
      {list.slots.length > points.length && <SealList {...list} slots={list.slots.slice(points.length)}
        points={null} directory={DIRECTORY} offset={points.length} />}
    </>
  );
}