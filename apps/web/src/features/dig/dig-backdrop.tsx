import { useState } from 'react';
import type { ReactNode } from 'react';
import { hasMotionPoster, motionSources } from '../motion-art';
import { Cavern } from './cavern';

const CLIP = 'stairs-loop';
export const STAIRS_SOURCES = motionSources(CLIP);
const hasPoster = hasMotionPoster(CLIP);
export const HAS_STAIRS_ART = hasPoster || STAIRS_SOURCES.length > 0;
const base = `${import.meta.env.BASE_URL}art/motion/`;
const poster = `${base}${CLIP}-poster.webp`;

function StairsLoop({ onError }: { readonly onError: () => void }): ReactNode {
  const [playing, setPlaying] = useState(false);
  return (
    <video className="dig__stage-art dig__stage-video" data-playing={playing} aria-hidden="true"
      tabIndex={-1} autoPlay loop muted playsInline onPlaying={() => setPlaying(true)} onError={onError}>
      {STAIRS_SOURCES.map((file, index) => (
        <source key={file} src={`${base}${file}`} type={file.endsWith('.webm') ? 'video/webm' : 'video/mp4'}
          onError={index === STAIRS_SOURCES.length - 1 ? onError : undefined} />
      ))}
    </video>
  );
}

export function DigBackdrop({ play, onClipFailed }: {
  readonly play: boolean;
  readonly onClipFailed: () => void;
}): ReactNode {
  const [posterFailed, setPosterFailed] = useState(false);
  return (
    <>
      {hasPoster && !posterFailed
        ? <img className="dig__stage-art" src={poster} alt="" onError={() => setPosterFailed(true)} />
        : <Cavern />}
      {play ? <StairsLoop onError={onClipFailed} /> : null}
    </>
  );
}
