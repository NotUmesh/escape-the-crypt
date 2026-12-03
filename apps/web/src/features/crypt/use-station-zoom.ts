import { useCallback, useState } from 'react';

/** Where the room zooms to, in px from the art stage's top-left corner. */
export interface ZoomPoint {
  readonly x: number;
  readonly y: number;
}

/** The scale the room reaches as it moves in on a station. */
export const STATION_ZOOM = 2.2;

/**
 * Opening a station drawn in the room moves the camera in on it: the stage scales toward the
 * hotspot's centre (art-stage.css), and the close-up fades in after it. Closing reverses it. A
 * control that is not on the art stage (a plain list button) opens with no zoom.
 */
export function useStationZoom(): {
  readonly at: ZoomPoint | null;
  readonly zoomTo: (opener: HTMLElement) => boolean;
  readonly release: () => void;
} {
  const [at, setAt] = useState<ZoomPoint | null>(null);
  const zoomTo = useCallback((opener: HTMLElement): boolean => {
    const stage = opener.closest('.art-stage');
    if (stage === null) return false;
    const frame = stage.getBoundingClientRect();
    const box = opener.getBoundingClientRect();
    setAt({ x: box.left + box.width / 2 - frame.left, y: box.top + box.height / 2 - frame.top });
    return true;
  }, []);
  const release = useCallback(() => setAt(null), []);
  return { at, zoomTo, release };
}
