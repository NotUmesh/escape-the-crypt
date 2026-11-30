export const AMBIENCE_CUES = ['amb-title', 'amb-desk', 'amb-stairs', 'amb-crypt', 'amb-final-door', 'amb-dawn'] as const;
export const SOUND_CUES = [
  ...AMBIENCE_CUES,
  'thunder-far', 'thunder-near', 'figure-swell', 'ui-hover', 'ui-press', 'seal-press',
  'book-open', 'page-turn', 'chest-open', 'letter-open', 'scroll-unroll', 'scroll-roll',
  'stairs-steps', 'chapter', 'lock-open', 'candle-catch', 'wrong', 'ghost-sweep',
  'ghost-return', 'spirit-candle', 'skip', 'challenge', 'hint', 'chains-fall',
  'door-open', 'seal-break', 'escape-door',
] as const;

export type AmbienceCue = typeof AMBIENCE_CUES[number];
export type SoundCue = typeof SOUND_CUES[number];
