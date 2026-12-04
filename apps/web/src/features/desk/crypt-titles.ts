/**
 * Titles the learner gives their crypts, kept on this device only (like the other desk preferences),
 * keyed by manifest id. A crypt without one shows its default title.
 */
const KEY = 'escape-the-crypt:crypt-titles';
export const TITLE_MAX = 60;

function read(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(globalThis.localStorage.getItem(KEY) ?? '{}');
    return parsed !== null && typeof parsed === 'object' ? parsed as Record<string, string> : {};
  } catch {
    return {};
  }
}

export function savedTitle(manifestId: string): string | undefined {
  const title = read()[manifestId];
  return typeof title === 'string' && title.trim() !== '' ? title : undefined;
}

/** Saves a title; an empty one goes back to the default. Returns false when storage refuses. */
export function saveTitle(manifestId: string, title: string): boolean {
  const titles = read();
  const clean = title.trim().slice(0, TITLE_MAX);
  if (clean === '') delete titles[manifestId];
  else titles[manifestId] = clean;
  try {
    globalThis.localStorage.setItem(KEY, JSON.stringify(titles));
    return true;
  } catch {
    return false;
  }
}
