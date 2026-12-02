import type { SoundCue } from '../sound';

const FIRST_EVENT_MS = 1_500;
const MIN_GAP_MS = 5_000;
const GAP_RANGE_MS = 3_000;
const FIGURE_SWELL_MS = 900;
const MAX_QUIET_RUN = 2;
/** How long each kind of event stays on screen. CSS animation durations match these. */
export const STORM_EVENT_MS = { full: 3_000, short: 1_600 } as const;

export type TitleStormKind = keyof typeof STORM_EVENT_MS;

export interface TitleStormEvent {
  readonly figure: boolean;
  /** `full`: flicker, main flash, afterglow, small second flash. `short`: one soft flash. */
  readonly kind: TitleStormKind;
}

/**
 * Schedules the window storm. The first event comes 1.5 s after the title appears and always shows
 * the figure. After that an event comes every 5-8 s. The figure shows on about every other event and
 * never stays away for more than two events in a row. Full and short events alternate.
 */
export function startTitleStorm(
  show: (event: TitleStormEvent | null) => void,
  play: (cue: SoundCue) => void,
  random = Math.random,
): () => void {
  let count = 0;
  let quiet = 0;
  let next = setTimeout(strike, FIRST_EVENT_MS);
  let finish: ReturnType<typeof setTimeout> | undefined;
  let thunder: ReturnType<typeof setTimeout> | undefined;
  let swell: ReturnType<typeof setTimeout> | undefined;

  function strike(): void {
    const kind: TitleStormKind = count % 2 === 0 ? 'full' : 'short';
    const figure = count === 0 || quiet >= MAX_QUIET_RUN || random() < 0.5;
    count += 1;
    quiet = figure ? 0 : quiet + 1;
    show({ figure, kind });
    if (figure) swell = setTimeout(() => play('figure-swell'), FIGURE_SWELL_MS);
    thunder = setTimeout(() => play(figure ? 'thunder-near' : 'thunder-far'), 400 + 1_600 * random());
    finish = setTimeout(() => show(null), STORM_EVENT_MS[kind]);
    next = setTimeout(strike, MIN_GAP_MS + GAP_RANGE_MS * random());
  }

  return () => {
    clearTimeout(next);
    clearTimeout(finish);
    clearTimeout(thunder);
    clearTimeout(swell);
  };
}
