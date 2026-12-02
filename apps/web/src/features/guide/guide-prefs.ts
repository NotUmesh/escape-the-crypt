/** Two small device-local flags. Storage can be blocked, so every access is guarded. */
export const SKIP_GUIDE_KEY = 'escape-the-crypt:skip-stations-guide';
export const LETTER_READ_KEY = 'escape-the-crypt:letter-read';

export function readFlag(key: string): boolean {
  try {
    return globalThis.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function writeFlag(key: string, on: boolean): void {
  try {
    if (on) globalThis.localStorage.setItem(key, '1');
    else globalThis.localStorage.removeItem(key);
  } catch {
    // The choice lasts until the page closes.
  }
}
