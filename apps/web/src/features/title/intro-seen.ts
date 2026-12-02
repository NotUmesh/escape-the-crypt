const KEY = 'escape-the-crypt:desk-reached';

/**
 * The title plays on every page load, including a reload or a new tab. Coming back to the desk inside
 * the same tab session (Menu, Back, Roll it up) skips it. This lives in sessionStorage, so it never
 * outlives the tab, and a reload is told apart by the navigation type.
 */
export function shouldPlayIntro(): boolean {
  try {
    const type = (globalThis.performance?.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
    if (type === 'reload') return true;
    return globalThis.sessionStorage.getItem(KEY) !== '1';
  } catch {
    return true;
  }
}

/** Marks that this tab has reached the desk, so returning to it skips the title. */
export function rememberDeskReached(): void {
  try {
    globalThis.sessionStorage.setItem(KEY, '1');
  } catch {
    // The title simply plays again on the next load.
  }
}
