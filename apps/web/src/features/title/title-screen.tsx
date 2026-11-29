import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ENTER_CRYPT_LABEL, FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';
import './title-screen.css';

// Vite lists only the optional clips present in public/art/motion at build time.
declare const __INTRO_CLIPS__: readonly string[];

const clips = typeof __INTRO_CLIPS__ === 'undefined' ? [] : __INTRO_CLIPS__;
const sources = (clip: 'title' | 'to-desk') => clips.filter((file) => file.startsWith(`${clip}.`));
const loopSources = sources('title');
const transitionSources = sources('to-desk');

export function TitleScreen({ baseUrl, onDone }: {
  readonly baseUrl: string;
  readonly onDone: () => void;
}): ReactNode {
  const reduced = usePrefersReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [loopFailed, setLoopFailed] = useState(false);
  const copy = FRONT_OF_HOUSE_COPY.intro;
  const motion = `${baseUrl}art/motion/`;
  const canLoop = !reduced && !loopFailed && loopSources.length > 0;
  const canTransition = !reduced && transitionSources.length > 0;
  const videoSources = leaving && canTransition ? transitionSources : canLoop && !stopped ? loopSources : [];
  const poster = `${motion}${leaving && canTransition ? 'to-desk' : 'title'}-poster.webp`;

  useEffect(() => {
    if (!leaving) return;
    if (!canTransition) {
      onDone();
      return;
    }
    // The title controls remain available while the decorative push-in plays.
    const timer = setTimeout(onDone, 4_000);
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onDone();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
    };
  }, [canTransition, leaving, onDone]);

  function onMediaError(): void {
    if (leaving) onDone();
    else setLoopFailed(true);
  }

  return (
    <main className="title-screen">
      {videoSources.length === 0 ? <img className="title-screen__art" src={poster} alt="" /> : (
        <video key={poster} className="title-screen__art" autoPlay loop={!leaving} muted playsInline
          poster={poster} aria-hidden="true" tabIndex={-1}
          onError={onMediaError} onEnded={leaving ? onDone : undefined}>
          {videoSources.map((file, index) => (
            <source key={file} src={`${motion}${file}`} type={file.endsWith('.webm') ? 'video/webm' : 'video/mp4'}
              onError={index === videoSources.length - 1 ? onMediaError : undefined} />
          ))}
        </video>
      )}
      {!leaving && canLoop && !stopped ? <div className="title-screen__lightning" aria-hidden="true" /> : null}
      <div className="title-screen__content">
        <h1 className="title-screen__heading costume-stone">{FRONT_OF_HOUSE_COPY.hub.title}</h1>
        <ol className="title-screen__cards" role="list">
          {[FRONT_OF_HOUSE_COPY.hub.bringNotes, copy.question, copy.escape].map((step) => (
            <li className="costume-paper" key={step}>{step}</li>
          ))}
        </ol>
        <div className="title-screen__actions">
          <button type="button" className="fh-button costume-seal" onClick={() => {
            if (canTransition && !stopped && !leaving) setLeaving(true);
            else onDone();
          }}>{ENTER_CRYPT_LABEL}</button>
          <button type="button" className="fh-button" onClick={onDone}>{copy.skip}</button>
          {canLoop && !leaving ? (
            <button type="button" className="fh-button" onClick={() => setStopped((value) => !value)}>
              {stopped ? copy.playMotion : copy.stopMotion}
            </button>
          ) : null}
        </div>
      </div>
    </main>
  );
}
