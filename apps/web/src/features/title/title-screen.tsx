import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ENTER_CRYPT_LABEL, FRONT_OF_HOUSE_COPY, LANDING_COPY, ROOM_SHELL_COPY } from '@escape-the-crypt/core';
import { motionSources } from '../motion-art';
import { loadArtSet } from '../art-sets/load-art-set';
import { useSceneAmbience, useSound } from '../sound';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';
import { TitleWeather } from './title-weather';
import './title-screen.css';

const loopSources = motionSources('title');
const transitionSources = motionSources('to-desk-top');

export function TitleScreen({ baseUrl, onDone }: {
  readonly baseUrl: string;
  readonly onDone: (fade?: boolean) => void;
}): ReactNode {
  const reduced = usePrefersReducedMotion();
  const { enabled, setEnabled, play } = useSound();
  const [leaving, setLeaving] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [loopFailed, setLoopFailed] = useState(false);
  const transitionPlayable = useRef(false);
  const copy = FRONT_OF_HOUSE_COPY.intro;
  const motion = `${baseUrl}art/motion/`;
  const canLoop = !reduced && !loopFailed && loopSources.length > 0;
  const canTransition = !reduced && transitionSources.length > 0;
  const videoSources = leaving && canTransition ? transitionSources : canLoop && !stopped ? loopSources : [];
  const poster = `${motion}${leaving && canTransition ? 'to-desk-top' : 'title'}-poster.webp`;

  useEffect(() => { void loadArtSet('desk-top'); }, []);

  // The desk's ambience fades in (and the title's fades out) while the camera moves down to the desk,
  // not after it lands.
  useSceneAmbience(leaving ? 'amb-desk' : 'amb-title');

  useEffect(() => {
    if (!leaving) return;
    if (!canTransition) {
      onDone(!reduced);
      return;
    }
    // The title controls remain available while the decorative push-in plays.
    const readyTimer = setTimeout(() => {
      if (!transitionPlayable.current) onDone(true);
    }, 1_500);
    const timer = setTimeout(() => onDone(true), 12_000);
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onDone();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      clearTimeout(readyTimer);
      document.removeEventListener('keydown', onKey);
    };
  }, [canTransition, leaving, onDone, reduced]);

  function onMediaError(): void {
    if (leaving) onDone(true);
    else setLoopFailed(true);
  }

  return (
    <main className="title-screen">
      <div className="title-screen__scene" aria-hidden="true">
        {videoSources.length === 0 ? <img className="title-screen__art" src={poster} alt="" /> : (
          <video key={poster} className="title-screen__art" autoPlay loop={!leaving} muted playsInline
            poster={poster} tabIndex={-1} onError={onMediaError} onEnded={leaving ? () => onDone() : undefined}
            onCanPlay={leaving ? () => { transitionPlayable.current = true; } : undefined}>
            {videoSources.map((file, index) => (
              <source key={file} src={`${motion}${file}`} type={file.endsWith('.webm') ? 'video/webm' : 'video/mp4'}
                onError={index === videoSources.length - 1 ? onMediaError : undefined} />
            ))}
          </video>
        )}
        {!leaving && !stopped && <TitleWeather key={String(reduced)} baseUrl={baseUrl} reduced={reduced} />}
      </div>
      <div className="title-screen__content">
        <h1 className="title-screen__heading costume-stone">{FRONT_OF_HOUSE_COPY.hub.title}</h1>
        <p className="title-screen__tagline">{LANDING_COPY.tagline}</p>
        <ol className="title-screen__cards" role="list">
          {LANDING_COPY.lore.map((line, index) => (
            <li className="costume-paper" key={line} style={{
              backgroundImage: `url("${baseUrl}art/parchment/stain-${index + 1}.webp"), var(--lore-stain)`,
            }}>{line}</li>
          ))}
        </ol>
        <div className="title-screen__actions">
          <button type="button" className="fh-button costume-seal" onClick={() => {
            play('seal-press');
            if (canTransition && !stopped && !leaving) setLeaving(true);
            else onDone(!reduced && !stopped && !leaving);
          }}>{ENTER_CRYPT_LABEL}</button>
          <button type="button" className="fh-button" onClick={() => { play('ui-press'); onDone(); }}>{copy.skip}</button>
          <button type="button" className="fh-button" aria-pressed={enabled} onClick={() => setEnabled(!enabled)}>
            {ROOM_SHELL_COPY.sound}<span aria-hidden="true">: {enabled ? ROOM_SHELL_COPY.on : ROOM_SHELL_COPY.off}</span>
          </button>
          {!reduced && !leaving ? (
            <button type="button" className="fh-button" onClick={() => setStopped((value) => !value)}>
              {stopped ? FRONT_OF_HOUSE_COPY.motion.play : FRONT_OF_HOUSE_COPY.motion.stop}
            </button>
          ) : null}
        </div>
      </div>
    </main>
  );
}
