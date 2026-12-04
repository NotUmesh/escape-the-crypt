import { afterEach, describe, expect, it, vi } from 'vitest';
import { NAVIGATE_EVENT, inAppLink, navigate } from './navigation';

function clickOn(href: string, init: MouseEventInit = {}): MouseEvent {
  const link = document.createElement('a');
  link.href = href;
  document.body.append(link);
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
  Object.defineProperty(event, 'target', { value: link });
  return event;
}

describe('in-app navigation between the desk and the notes book', () => {
  afterEach(() => {
    document.body.replaceChildren();
    globalThis.history.replaceState(null, '', '/');
  });

  it('swaps the desk and the notes book in place, and leaves other links alone', () => {
    expect(inAppLink(clickOn('/ingest'), '/')?.pathname).toBe('/ingest');
    expect(inAppLink(clickOn('/'), '/')?.pathname).toBe('/');
    expect(inAppLink(clickOn('/other'), '/')).toBeNull();
    expect(inAppLink(clickOn('https://example.com/ingest'), '/')).toBeNull();
    expect(inAppLink(clickOn('/#main'), '/')).toBeNull();
    expect(inAppLink(clickOn('/ingest', { ctrlKey: true }), '/')).toBeNull();
  });

  it('changes the address without a page load and says so', () => {
    const moved = vi.fn();
    globalThis.addEventListener(NAVIGATE_EVENT, moved);
    navigate('/ingest');
    expect(globalThis.location.pathname).toBe('/ingest');
    expect(moved).toHaveBeenCalledOnce();
    globalThis.removeEventListener(NAVIGATE_EVENT, moved);
  });
});
