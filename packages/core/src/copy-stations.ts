import type { LockType } from './types';

/** The six stations, in the order the guide shows them. Names are the learner-facing ones (D14). */
export const STATION_ORDER = [
  'rune-cipher',
  'seance-board',
  'bone-ordering',
  'bound-threads',
  'cursed-object',
  'combination-dial',
] as const satisfies readonly LockType[];

export interface StationCopy {
  readonly name: string;
  readonly asks: string;
  readonly lore: string;
}

export const STATION_COPY: Readonly<Record<LockType, StationCopy>> = {
  'rune-cipher': {
    name: 'The Rune Tablet',
    asks: 'Spell the missing word',
    lore: 'Its runes light only for the exact word your notes use.',
  },
  'seance-board': {
    name: 'The Séance Board',
    asks: 'Choose the true answer',
    lore: 'The planchette answers once. Make it count.',
  },
  'bone-ordering': {
    name: 'The Ossuary Shelf',
    asks: 'Put the steps in order',
    lore: 'The bones were laid out in sequence. Someone disturbed them.',
  },
  'bound-threads': {
    name: 'The Binding Loom',
    asks: 'Match each pair',
    lore: 'Every thread belongs to one pin. Tie them true.',
  },
  'cursed-object': {
    name: 'The Cursed Reliquary',
    asks: "Find the one that doesn't belong",
    lore: 'One relic here is false. The others know which.',
  },
  'combination-dial': {
    name: 'The Vault Dial',
    asks: 'Turn in the number',
    lore: 'It opens to a single number, and it remembers every wrong turn.',
  },
};

/** The parchment tag at each station's base in a room. A live station's tag shows its name. */
export const STATION_TAG_COPY = {
  sealed: 'Sealed in this crypt',
} as const;

/** The stations guide: one component, three places (the letter, before a descent, the Menu). */
export const STATIONS_GUIDE_COPY = {
  heading: 'The stations',
  beforeDescent: 'Before you descend',
  beforeDescentNote: 'The stations lit below are in this crypt. The dim ones are not.',
  sealedNote: 'Not in this crypt',
  begin: 'Begin',
  skipTick: "Don't show this before every crypt",
  menuButton: 'Stations guide',
  close: 'Close',
  back: 'Back to the desk',
  gridLabel: 'The six stations',
} as const;

/** The desk letter: unread it says "Read this first". */
export const LETTER_COPY = {
  unreadTag: 'Read this first',
  readTag: 'The scholar’s letter',
  heading: 'A note from the last scholar',
  note: 'You found the desk. Good. Sit, and read before you go down.',
  lore: [
    'The crypt keeps everything scholars forget.',
    'Others came before you. They stopped remembering, and never found their way out.',
    'Their notes are still on the desk.',
  ],
  howHeading: 'How it works',
  how: [
    'Your notes become the locks.',
    'Every answer shows the passage that proves it.',
    'Mistakes come back as ghosts, and you can meet them again.',
  ],
  fold: 'Fold the letter',
  openLabel: 'Read this first: the scholar’s letter and the stations guide',
} as const;

/** What a sample card says before the guide: "The human heart · Short · 2 rooms, 6 locks". */
export function sampleCardLine(title: string, lengthLabel: string | null, rooms: number, locks: number): string {
  const size = `${rooms} ${rooms === 1 ? 'room' : 'rooms'}, ${locks} ${locks === 1 ? 'lock' : 'locks'}`;
  return lengthLabel === null ? `${title} · ${size}` : `${title} · ${lengthLabel} · ${size}`;
}

/** The one-line tag under a scroll in the sample chest. */
export function sampleScrollTag(title: string, lengthLabel: string): string {
  return `${title} · ${lengthLabel}`;
}

/** The open notes book. Its left page is the privacy notice, headed "Before you bring your notes". */
export const BRING_NOTES_COPY = {
  useExample: 'Use example notes',
  exampleLoaded: 'Example notes added. Edit them or replace them.',
  trySample: 'Try a sample instead',
} as const;

/** About 200 words of original notes on photosynthesis, for the "Use example notes" plaque. */
export const EXAMPLE_NOTES = [
  'Photosynthesis is the process by which plants, algae and some bacteria turn light energy into chemical energy. It takes place in the chloroplasts, which contain the green pigment chlorophyll.',
  'The process has two stages. In the light-dependent reactions, chlorophyll absorbs sunlight in the thylakoid membranes. This energy splits water molecules into hydrogen ions, electrons and oxygen. The oxygen is released as a waste gas. The energy is stored in two carrier molecules, ATP and NADPH.',
  'In the Calvin cycle, which takes place in the stroma, the plant uses ATP and NADPH to build sugar from carbon dioxide. An enzyme called rubisco fixes carbon dioxide onto a five-carbon sugar. The cycle then produces glucose, which the plant uses for energy or stores as starch.',
  'Carbon dioxide enters the leaf through small pores called stomata. Water travels up from the roots through the xylem. The overall equation is that carbon dioxide and water, with light energy, make glucose and oxygen.',
  'Three things limit the rate of photosynthesis: the amount of light, the concentration of carbon dioxide and the temperature. If any one of them is in short supply, the plant makes glucose more slowly, even when the other two are plentiful.',
].join('\n\n');
