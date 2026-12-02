export const HAUNT_COPY = {
  later: (title: string): string => `${title}, returns later`,
  due: (title: string): string => `Haunted: ${title}`,
  returning: (title: string): string => `${title} has returned.`,
  recalled: 'Recalled on retry',
  menu: 'Returning concepts',
} as const;
