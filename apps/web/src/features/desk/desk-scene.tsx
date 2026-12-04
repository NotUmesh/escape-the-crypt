import { useCallback, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';
import { useElementSize, useWindowViewport } from '../crypt/use-stage-size';
import { DESK_ART_SIZE, DESK_BOOK_POINT, coverPoint } from './desk-scene-layout';
import type { Size } from './desk-scene-layout';
import { useDeskPlacement } from './desk-props';
import type { DeskPlacement, DeskProp } from './desk-props';
import { DESK_TOP_ART } from './desk-top';
import { createArtFailureLog } from '../crypt/art-failure-log';
import './desk-scene.css';

export interface DeskSceneProps {
  /** `book` pushes the camera in on the open book when the screen mounts. */
  readonly variant: 'hub' | 'book';
  readonly children: ReactNode | ((placement: DeskPlacement | null, stage: Size) => ReactNode);
  /** Window size; the real window when omitted. Tests pass one. */
  readonly viewport?: Size;
  readonly litProps?: readonly (DeskProp | null)[];
}

const BACKGROUND = `${DESK_TOP_ART}/background.webp`;

/**
 * The desk behind the pre-crypt screens: the straight-down desk-top background only. The old
 * three-quarter desk (art/desk) is no longer drawn, so it can never flash up while the desk-top art
 * loads. The art is decoration: no text, no controls, and `aria-hidden`.
 */
export function DeskScene({ variant, children, viewport }: DeskSceneProps): ReactNode {
  const window = useWindowViewport(viewport);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stage = useElementSize(stageRef, window);
  const reducedMotion = usePrefersReducedMotion();
  const placement = useDeskPlacement(variant === 'hub');
  const [log] = useState(createArtFailureLog);
  const [failed, setFailed] = useState(false);
  const onFail = useCallback((): void => {
    log(BACKGROUND, 'art-load-failed');
    setFailed(true);
  }, [log]);
  const book = useMemo(() => coverPoint(DESK_BOOK_POINT, DESK_ART_SIZE, stage), [stage]);
  const pushes = variant === 'book' && !reducedMotion;
  const stageStyle = { '--push-origin': `${Math.round(book.x)}px ${Math.round(book.y)}px` } as CSSProperties;

  return (
    <div
      className="desk-scene"
      data-testid="desk-scene"
      data-variant={variant}
      data-push={pushes ? 'true' : 'false'}
    >
      <div className="desk-scene__stage" ref={stageRef} style={stageStyle} aria-hidden="true">
        {failed ? null : (
          <img
            alt=""
            draggable={false}
            className="desk-scene__layer desk-scene__background"
            src={BACKGROUND}
            srcSet={`${BACKGROUND} 1x, ${DESK_TOP_ART}/background@2x.webp 2x`}
            onError={onFail}
          />
        )}
      </div>
      <div className="desk-scene__content">
        {typeof children === 'function' ? children(failed ? null : placement, stage) : children}
      </div>
    </div>
  );
}
