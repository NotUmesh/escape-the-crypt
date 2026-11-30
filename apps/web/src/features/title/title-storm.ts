import type { SoundCue } from '../sound';

const EVENT_MS = 3_000;
const MAIN_LIGHT_MS = 600;
const FIGURE_MS = 900;

export interface TitleStormEvent {
  readonly figure: boolean;
}

export function startTitleStorm(
  show: (event: TitleStormEvent | null) => void,
  play: (cue: SoundCue) => void,
  random = Math.random,
): () => void {
  const interval = (): number => 10_000 + 10_000 * random();
  let next = setTimeout(strike, interval());
  let finish: ReturnType<typeof setTimeout>;
  let thunder: ReturnType<typeof setTimeout>;
  let swell: ReturnType<typeof setTimeout> | undefined;

  function strike(): void {
    const figure = random() < 1 / 3;
    show({ figure });
    if (figure) swell = setTimeout(() => play('figure-swell'), FIGURE_MS);
    thunder = setTimeout(() => play(figure ? 'thunder-near' : 'thunder-far'),
      MAIN_LIGHT_MS + 400 + 1_600 * random());
    finish = setTimeout(() => show(null), EVENT_MS);
    next = setTimeout(strike, interval());
  }

  return () => {
    clearTimeout(next);
    clearTimeout(finish);
    clearTimeout(thunder);
    clearTimeout(swell);
  };
}
