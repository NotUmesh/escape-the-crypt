import type { ReactNode } from 'react';
import type { Outcome_Notice, State } from '@escape-the-crypt/core';
import { ArtStage } from './art-stage';
import type { ArtStageProps } from './art-stage';
import { drawnGhosts } from './drawn-ghosts';
import type { Viewport } from './crop-mapping';
import type { SceneLayout } from './scene-layout';
import type { RoomArt } from './use-room-art';

export interface DoorStageProps {
  readonly art: RoomArt;
  readonly state: State;
  readonly open?: boolean;
  readonly ghostPlacement?: ArtStageProps['ghostPlacement'];
  readonly notices?: readonly Outcome_Notice[];
  readonly viewport?: Viewport;
  /** Drawn over the art, in stage px (the seals). */
  readonly overlay?: (layout: SceneLayout) => ReactNode;
}

/**
 * The last room's art for the sealed-door fallback and the escape view.
 * It has no lock buttons. Draws nothing until the scene is ready.
 */
export function DoorStage({ art, state, notices, viewport, overlay, ghostPlacement, open = true }: DoorStageProps): ReactNode {
  if (art.sceneState.status !== 'ready' || art.artRoom === null) return null;
  return (
    <ArtStage
      artRoom={art.artRoom}
      scene={art.sceneState.scene}
      slots={art.drawn}
      cleared={open}
      log={art.log}
      notices={notices}
      ghosts={drawnGhosts(state).slice(0, 5)}
      ghostPlacement={ghostPlacement}
      spiritCandleCount={
        (state.rooms.find((r) => r.roomId === state.currentRoomId)?.spiritCandles.length ?? 0) +
        state.finalDoor.spiritCandles.length
      }
      overlay={overlay}
      viewport={viewport}
      fullBleed
    />
  );
}
