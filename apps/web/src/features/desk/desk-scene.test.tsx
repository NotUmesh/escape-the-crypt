import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMount } from '../../test-support/flow-dom';
import { DeskScene } from './desk-scene';

function stubMatchMedia(reduced: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reduced : false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)));
}

const scene = (variant: 'hub' | 'book', viewport = { width: 1280, height: 720 }): React.JSX.Element => (
  <DeskScene variant={variant} viewport={viewport}>
    <p>content</p>
  </DeskScene>
);

describe('DeskScene', () => {
  const mount = useMount();
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([{ width: 1280, height: 720 }, { width: 800, height: 1200 }])('draws only the desk-top background at $width x $height', (viewport) => {
    stubMatchMedia(false);
    mount.render(scene('hub', viewport));
    const root = mount.container.querySelector('[data-testid="desk-scene"]');
    const sources = Array.from(root?.querySelectorAll('img') ?? []).map((i) => i.getAttribute('src'));
    // The old three-quarter desk (art/desk) is never drawn, so it cannot flash up while the desk-top loads.
    expect(sources).toEqual(['/art/desk-top/desktop/background.webp']);
    expect(root?.querySelector('.desk-scene__background')?.getAttribute('srcset')).toContain('background@2x.webp 2x');
  });

  it('pushes in on the book screen only, and not under reduced motion', () => {
    stubMatchMedia(false);
    mount.render(scene('book'));
    expect(mount.container.querySelector('[data-testid="desk-scene"]')?.getAttribute('data-push')).toBe('true');
    mount.render(scene('hub'));
    expect(mount.container.querySelector('[data-testid="desk-scene"]')?.getAttribute('data-push')).toBe('false');
    stubMatchMedia(true);
    mount.render(<div />);
    mount.render(scene('book'));
    expect(mount.container.querySelector('[data-testid="desk-scene"]')?.getAttribute('data-push')).toBe('false');
  });

  it('keeps content above the art and the art out of the accessibility tree', () => {
    stubMatchMedia(false);
    mount.render(scene('hub'));
    expect(mount.container.querySelector('.desk-scene__stage')?.getAttribute('aria-hidden')).toBe('true');
    expect(mount.container.querySelector('.desk-scene__content')?.textContent).toBe('content');
  });
});
