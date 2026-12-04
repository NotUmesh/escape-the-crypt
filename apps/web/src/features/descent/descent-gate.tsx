import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { DESCENT_CLIPS, DESK_TOP_DESCENT, endgameClips, isRoomClip } from './clip-sources';
import { motionSources } from '../motion-art';
import { useOptionalSound } from '../sound';
import type { DescentClip, EndgameClip } from './clip-sources';
import { useDescentSequence } from './use-descent-sequence';
import type { DescentEnd } from './use-descent-sequence';
import './descent.css';

export interface DescentGateProps {
  /**
   * `clips` plays the two clips, for a newly generated or newly started crypt.
   * `desk-top` resumes through the desk camera move, `fade` resumes without clips,
   * and `final-door` and `escape` each play a single clip.
   */
  readonly variant: 'clips' | 'desk-top' | 'fade' | 'room-fade' | EndgameClip;
  /** Called once when the descent is over. The host then lifts `inert` and moves focus into the room. */
  readonly onDone: (reason: DescentEnd) => void;
  /** Sends text to the one live region on screen. */
  readonly announce?: (message: string) => void;
  readonly clips?: readonly DescentClip[];
}

const FADE_MS = 400;

function Clips({
  onDone, announce, clips, label,
}: Required<Pick<DescentGateProps, 'clips'>> & Omit<DescentGateProps, 'variant' | 'clips'> & { readonly label: string }): ReactNode {
  const copy = FRONT_OF_HOUSE_COPY.descent;
  const sequence = useDescentSequence({ clipCount: clips.length, onDone });
  const skipRef = useRef<HTMLButtonElement | null>(null);
  const { skip } = sequence;
  useEffect(() => {
    announce?.(copy.announce);
    skipRef.current?.focus();
  }, [announce, copy]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') skip();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [skip]);
  const clip = clips[Math.min(sequence.index, clips.length - 1)];
  if (clip === undefined) return null;
  return (
    <div className="descent" role="region" aria-label={label} data-testid="descent-gate" data-clip={sequence.index}>
      {/* Decorative and silent: no audio track, no controls. The Skip button is the way out. */}
      <video
        key={sequence.index}
        className="descent__video"
        autoPlay
        muted
        playsInline
        preload="auto"
        poster={clip.poster}
        aria-hidden="true"
        tabIndex={-1}
        onEnded={sequence.onEnded}
        onError={sequence.onError}
        onCanPlay={sequence.onCanPlay}
      >
        <source src={clip.webm} type="video/webm" />
        <source src={clip.mp4} type="video/mp4" onError={sequence.onError} />
      </video>
      <button type="button" className="fh-button descent__skip" ref={skipRef} onClick={sequence.skip}>
        {copy.skip}
      </button>
    </div>
  );
}

function Fade({ onDone }: Pick<DescentGateProps, 'onDone'>): ReactNode {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    // A backstop in case the animation never reports its end.
    const timer = setTimeout(() => done.current('ended'), FADE_MS + 100);
    return () => clearTimeout(timer);
  }, []);
  return <div className="descent descent--fade" aria-hidden="true" data-testid="descent-fade" onAnimationEnd={() => done.current('ended')} />;
}

/**
 * The cover over a freshly started run. With reduced motion it does not draw at all: it announces
 * the descent and finishes at once. The fade never takes input (pointer events pass through) and the
 * clips always have a Skip button, so nothing blocks the learner.
 */
export function DescentGate({ variant, onDone, announce, clips }: DescentGateProps): ReactNode {
  const reduced = usePrefersReducedMotion();
  // A door clip that fails falls back to the short fade, so the room change is never a hard cut.
  const [clipFailed, setClipFailed] = useState(false);
  const play = useOptionalSound()?.play;
  const entering = variant === 'desk-top';
  // Footsteps walk the learner from one room to the next. The descent into the crypt has none: the
  // dig screen plays them while the crypt is dug.
  useEffect(() => {
    if (!reduced && (variant === 'room-fade' || isRoomClip(variant))) play?.('stairs-steps');
  }, [play, reduced, variant]);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const announced = useRef(announce);
  announced.current = announce;
  useEffect(() => {
    if (!reduced) return;
    if (variant === 'clips' || variant === 'desk-top') announced.current?.(FRONT_OF_HOUSE_COPY.descent.announce);
    // Under reduced motion a room change fades instead (the fade has no movement).
    if (variant !== 'room-fade' && !isRoomClip(variant)) doneRef.current('reduced-motion');
  }, [reduced, variant]);
  const roomChange = variant === 'room-fade' || isRoomClip(variant);
  if (roomChange && (reduced || clipFailed || variant === 'room-fade' || motionSources(variant).length === 0)) {
    return <Fade onDone={onDone} />;
  }
  if (reduced) return null;
  const deskClips = entering ? clips ?? DESK_TOP_DESCENT.filter((clip) => {
    const name = clip.webm.split('/').pop()?.replace(/\.webm$/, '');
    return name !== undefined && motionSources(name).length > 0;
  }) : [];
  if (variant === 'fade' || (entering && deskClips.length === 0)) return <Fade onDone={onDone} />;
  const copy = FRONT_OF_HOUSE_COPY.descent;
  const arrival = variant === 'clips' || entering;
  const label = arrival ? copy.label : roomChange ? copy.nextRoom : variant === 'final-door' ? copy.finalDoor : copy.escape;
  return (
    <Clips
      onDone={roomChange ? (reason) => (reason === 'error' ? setClipFailed(true) : onDone(reason)) : onDone}
      announce={arrival ? announce : undefined}
      clips={clips ?? (variant === 'desk-top' ? deskClips : variant === 'clips' ? DESCENT_CLIPS : endgameClips(variant))}
      label={label}
    />
  );
}
