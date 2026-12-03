export const HAUNT_COPY = {
  later: (title: string): string => `${title}, returns later`,
  due: (title: string): string => `Haunted: ${title}`,
  returning: (title: string): string => `${title} has returned.`,
  recalled: 'Recalled on retry',
  /** The top bar while a returning ghost's question is due in this room. */
  waits: 'A ghost waits: answer it to open the way',
  banished: (title: string): string => `Banished: ${title}`,
  menu: 'Returning concepts',
} as const;
