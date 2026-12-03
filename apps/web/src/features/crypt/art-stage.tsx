import { useCallback, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { LockSlotState, LockType, Outcome_Notice } from '@escape-the-crypt/core';
import { artEffectsFrom } from './art-effects';
import { ArtImage } from './art-image';
import type { ArtContext } from './art-image';
import type { ArtFailureLog } from './art-failure-log';
import type { Viewport } from './crop-mapping';
import { DoorLayers } from './door-layers';
import { DoorChains, useRoomDoor } from './room-door';
import { SealedStation } from './sealed-station';
import { HauntStage } from './haunt-stage';
import type { RoomHaunt } from './room-haunt';
import { Flame } from './flame';
import { GhostLayer } from './ghost-layer';
import type { GhostItem } from './ghost-list';
import { HotspotButton } from './hotspot-button';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';
import { LockLayer, lightImageFile, shouldDrawFlame } from './lock-layer';
import { momentsForStage } from './motion-moments';
import { layoutScene } from './scene-layout';
import type { SceneLayout } from './scene-layout';
import type { SceneFile } from './scene-types';
import { useParallax } from './use-parallax';
import { ArchwayFigure, DressingLayer, MistLayer, SealedTags } from './room-atmosphere';
import { hauntedStations } from './haunt-placement';
import { HAUNT_COPY } from './haunt-copy';
import { useElementSize, useWindowViewport } from './use-stage-size';
import './art-stage.css';

export interface ArtStageProps {
  readonly artRoom: string;
  readonly scene: SceneFile;
  /** The slots that have art (see `partitionDrawnSlots`). */
  readonly slots: readonly LockSlotState[];
  readonly cleared: boolean;
  readonly clearedNow?: boolean;
  /** The room this stage draws, to match 
oomCleared notices. */
  readonly roomId?: string;
  readonly log: ArtFailureLog;
  /** Opens a lock. Without it the stage draws no lock buttons (the final door and the escape view). */
  readonly onActivate?: (slot: LockSlotState, opener: HTMLButtonElement) => void;
  /** Notices from the latest accepted dispatch. Only these start animations. */
  readonly notices?: readonly Outcome_Notice[];
  readonly ghosts?: readonly GhostItem[];
  readonly ghostPlacement?: (layout: SceneLayout) => Pick<Parameters<typeof GhostLayer>[0], 'anchors' | 'anchorFor'>;
  readonly haunt?: RoomHaunt;
  readonly spiritCandleCount?: number;
  readonly fullBleed?: boolean;
  /** Drawn in the controls layer, above the art (the seals). */
  readonly overlay?: (layout: SceneLayout) => ReactNode;
  /** Room progression follows the lock buttons in tab order. */
  readonly exit?: (door: SceneLayout['door']) => ReactNode;
  /** Window size; the real window when omitted. Tests pass one. */
  readonly viewport?: Viewport;
  /** True while a question is open: the archway figure never shows then. */
  readonly questionOpen?: boolean;
  /** Where the camera moves in while a station is open, in stage px. */
  readonly zoomAt?: { readonly x: number; readonly y: number } | null;
}

const NO_NOTICES: readonly Outcome_Notice[] = [];
const NO_GHOSTS: readonly GhostItem[] = [];
function toggled<T>(set: ReadonlySet<T>, value: T, on: boolean): ReadonlySet<T> {
  if (set.has(value) === on) return set;
  const next = new Set(set);
  if (on) next.add(value);
  else next.delete(value);
  return next;
}

/**
 * The room as layers: background, one lock layer per drawn lock, light passes, the door, the foreground,
 * all at 0,0 in that order (Requirement 7.4), with a native button over each lock (Requirement 10.1).
 */
export function ArtStage({
  artRoom,
  scene,
  slots,
  cleared,
  clearedNow,
  roomId,
  log,
  onActivate,
  notices = NO_NOTICES,
  ghosts = NO_GHOSTS,
  ghostPlacement,
  haunt,
  spiritCandleCount = 0,
  fullBleed = false,
  overlay,
  exit,
  viewport,
  questionOpen = false,
  zoomAt = null,
}: ArtStageProps): ReactNode {
  const windowSize = useWindowViewport(viewport);
  const block = scene.desktop;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fallback = useMemo<Viewport>(
    () =>
      fullBleed ? windowSize : { width: windowSize.width, height: (windowSize.width * block.size[1]) / block.size[0] },
    [fullBleed, windowSize, block.size],
  );
  const stage = useElementSize(stageRef, fallback);
  const reducedMotion = usePrefersReducedMotion();
  useParallax(stageRef, !reducedMotion);
  const layout = useMemo(() => layoutScene(scene, slots, stage, fullBleed), [scene, slots, stage, fullBleed]);
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [hovering, setHovering] = useState<ReadonlySet<LockType>>(new Set());
  const [focused, setFocused] = useState<ReadonlySet<LockType>>(new Set());
  const onFail = useCallback(
    (path: string) => {
      log(path, 'art-load-failed');
      setFailed((prev) => toggled(prev, path, true));
    },
    [log],
  );
  const ctx: ArtContext = { artRoom, directory: layout.directory, frame: layout.frame, failed, onFail };
  const haunted = haunt === undefined ? undefined : new Map([...hauntedStations(haunt.returns, layout, stage)]
    .map(([type, concept]) => [type, HAUNT_COPY.due(haunt.title(concept))] as const));
  const effects = artEffectsFrom(notices);
  // Which moments are playing, for tests and styles to read. Derived from the notices and what is drawn.
  const moments = momentsForStage(notices, {
    litSlotIds: new Set(slots.filter((s) => s.candleLit).map((s) => s.slotId)),
    pendingConceptIds: new Set(ghosts.map((g) => g.conceptId)),
  });
  const doorAnimates = cleared && roomId !== undefined && (clearedNow ?? effects.clearedRooms.has(roomId));
  const { open: doorOpen, dropping, crossfade, loadChains } = useRoomDoor(cleared, doorAnimates, reducedMotion);
  const stations = [
    ...(roomId === undefined ? [] : layout.sealed.map(({ type, depth, anchor }) => ({
      depth, node: <SealedStation key={type} ctx={ctx} type={type} anchor={anchor} />,
    }))),
    ...layout.stacked.map((lock) => ({
      depth: lock.depth,
      node: <LockLayer
        key={lock.slot.slotId}
        ctx={ctx}
        lockType={lock.lockType}
        status={lock.slot.status}
        hovered={hovering.has(lock.lockType) || focused.has(lock.lockType)}
        animateSolve={effects.litSlots.has(lock.slot.slotId) && shouldDrawFlame(lock.slot.status, lock.slot.candleLit)}
      />,
    })),
  ].sort((a, b) => a.depth - b.depth);
  const stageStyle = {
    ...(fullBleed ? {} : { aspectRatio: `${block.size[0]} / ${block.size[1]}` }),
    '--parallax-background': String(block.parallax.background),
    '--parallax-locks': String(block.parallax.locks),
    '--parallax-door': String(block.parallax.door ?? block.parallax.locks),
    '--parallax-foreground': String(block.parallax.foreground),
    ...(zoomAt === null ? {} : { '--zoom-x': `${zoomAt.x}px`, '--zoom-y': `${zoomAt.y}px` }),
  } as CSSProperties;
  const base = `/art/rooms/${artRoom}/desktop/background`;
  // Only the desktop set has an @2x background.
  const backgroundSrcSet = `${base}.webp 1x, ${base}@2x.webp 2x`;
  return (
    <div
      ref={stageRef}
      className={`art-stage${fullBleed ? ' art-stage--full-bleed' : ''}`}
      data-testid="art-stage"
      data-cropped={layout.cropped ? 'true' : 'false'}
      data-directory={layout.directory}
      data-parallax={reducedMotion ? 'off' : 'on'}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-moment={moments.length === 0 ? undefined : moments.map((m) => m.kind).join(' ')}
      data-haunt={haunt?.sweep ? 'gutter' : (haunt?.ghosts.length ?? 0) >= 2 ? 'uneasy' : undefined}
      data-zoom={zoomAt === null ? undefined : 'in'}
      style={stageStyle}
    >
      <ArtImage ctx={ctx} layer="background" file="background.webp" srcSet={backgroundSrcSet} />
      {roomId === undefined ? null : <>
        <DressingLayer artRoom={artRoom} frame={layout.frame} which="back" />
        <MistLayer frame={layout.frame} />
        <ArchwayFigure spots={layout.figureSpots} frame={layout.frame} paused={questionOpen} reducedMotion={reducedMotion} />
      </>}
      {stations.map(({ node }) => node)}
      {layout.stacked.map((lock) =>
        shouldDrawFlame(lock.slot.status, lock.slot.candleLit) ? (
          <ArtImage
            key={lock.slot.slotId}
            ctx={ctx}
            layer="light"
            file={lightImageFile(lock.lockType)}
            className={effects.litSlots.has(lock.slot.slotId) ? 'art-layer--fade-in' : undefined}
            data={{ lock: lock.lockType }}
          />
        ) : null,
      )}
      <DoorLayers ctx={ctx} open={doorOpen} animate={crossfade} />
      {roomId !== undefined && !doorOpen ? <DoorChains ctx={ctx} dropping={dropping} onLoad={loadChains} /> : null}
      <div className="art-stage__flames" data-testid="art-flames">
        {layout.ambientCandles.map((candle, index) => (
          <Flame
            key={`ambient-${index}`}
            kind="ambient"
            x={candle.x}
            y={candle.y}
            scale={candle.scale}
            frameWidth={layout.frame.width}
            ignite={false}
          />
        ))}
        {layout.stacked.map((lock) =>
          shouldDrawFlame(lock.slot.status, lock.slot.candleLit) ? (
            <Flame
              key={lock.slot.slotId}
              kind="progress"
              x={lock.candle.x}
              y={lock.candle.y}
              scale={lock.candle.scale}
              frameWidth={layout.frame.width}
              ignite={effects.litSlots.has(lock.slot.slotId)}
              data={{ lock: lock.lockType }}
            />
          ) : null,
        )}
      </div>
      {roomId === undefined ? null : <DressingLayer artRoom={artRoom} frame={layout.frame} which="front" />}
      <ArtImage ctx={ctx} layer="foreground" file="foreground.webp" />
      {haunt === undefined && <GhostLayer
        anchors={layout.ghostAnchors}
        frameWidth={layout.frame.width}
        ghosts={ghosts}
        {...ghostPlacement?.(layout)}
        spiritCandleCount={spiritCandleCount}
        effects={effects}
      />}
      <div className="art-stage__controls">
        {overlay?.(layout)}
        {roomId === undefined || onActivate === undefined ? null : <SealedTags tags={layout.tags} haunted={haunted} />}
        {onActivate === undefined ? null : layout.locks.map((lock, index) => (
          <HotspotButton
            key={lock.slot.slotId}
            lock={lock}
            zIndex={layout.stacked.indexOf(lock) + 1}
            tag={roomId === undefined ? undefined : layout.tags.find((tag) => tag.live && tag.type === lock.lockType)}
            glint={reducedMotion ? undefined : index}
            onActivate={(opener) => onActivate(lock.slot, opener)}
            onHoverChange={(on) => setHovering((prev) => toggled(prev, lock.lockType, on))}
            onFocusChange={(on) => setFocused((prev) => toggled(prev, lock.lockType, on))}
          />
        ))}
        {haunt && <HauntStage haunt={haunt} layout={layout} stage={stage} />}
        {dropping ? null : exit?.(layout.door)}
      </div>
    </div>
  );
}
