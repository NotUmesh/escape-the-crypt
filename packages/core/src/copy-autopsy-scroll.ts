export const AUTOPSY_SCROLL_COPY = {
  roll: 'Roll it up',
  rooms: 'Rooms',
  room: (number: number): string => `Room ${number}`,
  door: 'Final door',
  tally: (solved: number, total: number): string => `${solved} of ${total} solved`,
  challenges: 'Questions challenged',
  review: 'Source passages for review',
  tied: 'Open saved Autopsy',
} as const;
