import { routeFor } from './routes';

/**
 * Moving between the desk (`/`) and the notes book (`/ingest`) without a page load. A page load drops
 * the sound (browsers want a fresh press on every new page before audio may play), so these two
 * screens swap in place: the address changes with history.pushState, Back and Forward still work,
 * and the screen is rebuilt from scratch just as a load would.
 */
export const NAVIGATE_EVENT = 'escape-the-crypt:navigate';

export function navigate(href: string): void {
  const url = new URL(href, globalThis.location.href);
  if (url.origin !== globalThis.location.origin) {
    globalThis.location.assign(href);
    return;
  }
  globalThis.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
  globalThis.dispatchEvent(new Event(NAVIGATE_EVENT));
}

/** A plain left click on a link to the desk or the notes book, which can swap in place. */
export function inAppLink(event: MouseEvent, baseUrl: string): URL | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(link instanceof HTMLAnchorElement) || (link.target !== '' && link.target !== '_self') || link.hasAttribute('download')) return null;
  const url = new URL(link.href);
  if (url.origin !== globalThis.location.origin) return null;
  // A same-page anchor (#something) is the browser's to handle.
  if (url.pathname === globalThis.location.pathname && url.hash !== '') return null;
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const path = url.pathname.replace(/\/+$/, '/');
  const known = path === base || routeFor(url.pathname, baseUrl) === 'ingest';
  return known ? url : null;
}
