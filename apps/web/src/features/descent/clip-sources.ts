export interface DescentClip {
  readonly webm: string;
  readonly mp4: string;
  readonly poster: string;
}

/**
 * The descent in two clips: the desk candle snuffed, then down into the first room. Both are the
 * desktop 1920x1080 clips. WebM first, MP4
 * as the fallback. No clip has an audio track.
 */
export const DESCENT_CLIPS: readonly DescentClip[] = [
  {
    webm: '/art/motion/descent-desk.webm',
    mp4: '/art/motion/descent-desk.mp4',
    poster: '/art/motion/descent-desk-poster.webp',
  },
  {
    webm: '/art/motion/descent.webm',
    mp4: '/art/motion/descent.mp4',
    poster: '/art/motion/descent-poster.webp',
  },
];

/**
 * Single clips played over a running crypt: the door into the next room (asset contract v2.4
 * section 15, picked by destination), the final door, and the escape.
 */
export type EndgameClip = 'final-door' | 'escape' | RoomClip;
export type RoomClip = 'room-to-room-library' | 'room-to-room-chapel';
/** The clip into a room, by its 1-based position, or null where none was made (rooms 1 and 4 on). */
export function roomClipFor(position: number): RoomClip | null {
  return position === 2 ? 'room-to-room-library' : position === 3 ? 'room-to-room-chapel' : null;
}
export function isRoomClip(clip: string): clip is RoomClip {
  return clip === 'room-to-room-library' || clip === 'room-to-room-chapel';
}

function motionClip(clip: string): DescentClip {
  const path = `/art/motion/${clip}`;
  return { webm: `${path}.webm`, mp4: `${path}.mp4`, poster: `${path}-poster.webp` };
}

export const DESK_TOP_DESCENT = [motionClip('desk-top-tilt'), motionClip('descent-desk')];

export function endgameClips(clip: EndgameClip): readonly DescentClip[] {
  return [motionClip(clip)];
}

/** How long a clip may take to become playable before the descent gives up on it (ms). */
export const CAN_PLAY_TIMEOUT_MS = 1500;
