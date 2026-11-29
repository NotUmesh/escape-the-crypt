const KEY = 'escape-the-crypt:intro-seen';

export function hasSeenIntro(): boolean {
  try {
    return globalThis.localStorage.getItem(KEY) === '1';
  } catch {
    console.warn('Could not read the intro preference on this device.');
    return false;
  }
}

export function rememberIntro(): void {
  try {
    globalThis.localStorage.setItem(KEY, '1');
  } catch {
    console.warn('Could not save the intro preference on this device.');
  }
}
