import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { realScene } from '../../test-support/scene-fixtures';
import { DESK_TOP_PROPS, parseDeskTopScene, parseFinalDoorScene, parseRoomArtScene } from './scene-parsers';

const frame = { size: [1920, 1080] };
const lane = [[0.05, 0.05], [0.30, 0.05], [0.30, 0.12], [0.05, 0.12]];
const anchor = { x: 0.5, y: 0.5 };
const rotated = { ...anchor, rotate: -6 };
const rect = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
const deskBlock = {
  ...frame,
  props: Object.fromEntries(DESK_TOP_PROPS.map((id) => [id, { hotspot: lane, tag: rotated, depth: 2 }])),
  candle: { ...anchor, scale: 1 },
  scrollArea: rect,
  stackDrop: anchor,
  enterCrypt: anchor,
  sampleScrolls: [rotated, rotated, rotated],
  bookPages: { left: rect, right: rect },
  letterPage: rect,
};
const desk = { version: 3, view: 'top-down', desktop: deskBlock };
const door = {
  version: 1,
  desktop: { ...frame, seals: Array.from({ length: 8 }, () => ({ ...anchor, scale: 1 })), hauntLane: lane },
};

describe('art scene contracts', () => {
  it('validates the four-prop desktop desk and its arrow and open states', () => {
    expect(parseDeskTopScene(desk)).toEqual(desk);
    expect(parseDeskTopScene({ ...desk, version: 2 })).toBeNull();
    expect(parseDeskTopScene({ ...desk, desktop: { ...deskBlock, props: {} } })).toBeNull();
    expect(parseDeskTopScene({ ...desk, desktop: { ...deskBlock, enterCrypt: { x: 1.01, y: 0.5 } } })).toBeNull();
    expect(parseDeskTopScene({ ...desk, desktop: { ...deskBlock, letterPage: { ...rect, x: 0.5 } } })).toBeNull();
    expect(parseDeskTopScene({ ...desk, desktop: { ...deskBlock, sampleScrolls: [rotated] } })).toBeNull();
  });

  it('requires all eight final-door positions, positive scales and a normalized haunt lane', () => {
    expect(parseFinalDoorScene(door)).toEqual(door);
    expect(parseFinalDoorScene({ ...door, desktop: { ...door.desktop, seals: door.desktop.seals.slice(1) } })).toBeNull();
    expect(parseFinalDoorScene({ ...door, desktop: { ...door.desktop, hauntLane: [[0, 0], [1, 0], [1.01, 1]] } })).toBeNull();
  });

  it('keeps existing room scenes and rejects haunt lanes crossing a lock, door or HUD', () => {
    const stock = realScene();
    expect(parseRoomArtScene(stock)).toEqual(stock);
    const addLane = (hauntLane: unknown) => ({ ...stock, desktop: { ...stock.desktop, hauntLane } });
    expect(parseRoomArtScene(addLane(lane))?.desktop.hauntLane).toEqual(lane);
    expect(parseRoomArtScene(addLane(stock.desktop.locks['rune-cipher']?.hotspot))).toBeNull();
    expect(parseRoomArtScene(addLane(stock.desktop.door.hotspot))).toBeNull();
    expect(parseRoomArtScene(addLane([[0.55, 0.15], [0.58, 0.12], [0.54, 0.12]]))).toBeNull();
  });
});

const media = () => new Response(null, { headers: { 'Content-Type': 'image/webp' } });
const html = () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

describe('art set loading', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it('checks every required desktop asset and deduplicates simultaneous and later loads', async () => {
    const fetch = vi.fn((url: string) => Promise.resolve(url.endsWith('/scene.json') ? Response.json(desk) : media()));
    vi.stubGlobal('fetch', fetch);
    const { loadArtSet } = await import('./load-art-set');
    const first = loadArtSet('desk-top');
    expect(loadArtSet('desk-top')).toBe(first);
    expect(await first).toEqual(desk);
    expect(loadArtSet('desk-top')).toBe(first);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/art/desk-top/scene.json',
      ...['background.webp', 'background@2x.webp', ...DESK_TOP_PROPS.flatMap((id) => [`prop-${id}.webp`, `prop-${id}-shadow.webp`]),
        'book-open.webp', 'letter-open.webp', 'chest-open.webp', 'scroll-sample.webp'].map((file) => `/art/desk-top/desktop/${file}`),
    ]);
  });

  it('accepts the shipped desk art with parchment fallbacks for undeclared open states', async () => {
    const publicRoot = join(process.cwd(), 'public');
    const raw: unknown = JSON.parse(readFileSync(join(publicRoot, 'art', 'desk-top', 'scene.json'), 'utf8'));
    const fetch = vi.fn((url: string) => Promise.resolve(url.endsWith('/scene.json')
      ? Response.json(raw)
      : existsSync(join(publicRoot, url)) ? media() : html()));
    vi.stubGlobal('fetch', fetch);
    const { loadArtSet } = await import('./load-art-set');
    expect(await loadArtSet('desk-top')).toEqual(raw);
  });

  it('keeps the desk but omits an open state that returns HTML with status 200', async () => {
    const fetch = vi.fn((url: string) => Promise.resolve(url.endsWith('/scene.json')
      ? Response.json(desk)
      : url.endsWith('/desktop/book-open.webp') ? html() : media()));
    vi.stubGlobal('fetch', fetch);
    const { loadArtSet } = await import('./load-art-set');
    const scene = await loadArtSet('desk-top');
    expect(scene?.desktop.bookPages).toBeUndefined();
    expect(scene?.desktop.letterPage).toEqual(desk.desktop.letterPage);
    expect(await loadArtSet('desk-top')).toBe(scene);
    expect(fetch.mock.calls.filter(([url]) => url.endsWith('/desktop/book-open.webp'))).toHaveLength(1);
  });

  it.each([
    ['HTML fallback', html],
    ['missing', () => new Response(null, { status: 404 })],
    ['malformed JSON', () => new Response('{', { headers: { 'Content-Type': 'application/json' } })],
    ['invalid schema', () => Response.json({ ...door, version: 2 })],
  ])('does not probe assets for %s metadata', async (_label, response) => {
    const fetch = vi.fn(() => Promise.resolve(response()));
    vi.stubGlobal('fetch', fetch);
    const { loadArtSet } = await import('./load-art-set');
    expect(await loadArtSet('final-door')).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('probes room extensions independently and remembers absent and unreachable assets', async () => {
    const fetch = vi.fn((url: string) => url.endsWith('door-chains.webp')
      ? Promise.reject(new TypeError('network'))
      : Promise.resolve(new Response(null, { status: 404 })));
    vi.stubGlobal('fetch', fetch);
    const { assetExists, doorChainsUrl, sealedLockUrl } = await import('./index');
    const lock = sealedLockUrl('rooms/burial-chamber', 'rune-cipher');
    const chains = doorChainsUrl('rooms/burial-chamber');
    const pending = assetExists(lock);
    expect(assetExists(lock)).toBe(pending);
    expect(await pending).toBe(false);
    expect(await assetExists(chains)).toBe(false);
    expect(await assetExists(chains)).toBe(false);
    expect(fetch.mock.calls).toEqual([
      ['/art/rooms/burial-chamber/desktop/lock-rune-cipher-sealed.webp', expect.objectContaining({ mode: 'same-origin' })],
      ['/art/rooms/burial-chamber/desktop/door-chains.webp', expect.objectContaining({ mode: 'same-origin' })],
    ]);
  });

  it('accepts a stock room without probing optional layers and rejects a mismatched room ID', async () => {
    const stock = realScene();
    const fetch = vi.fn((url: string) => Promise.resolve(url.endsWith('/scene.json') ? Response.json(stock) : media()));
    vi.stubGlobal('fetch', fetch);
    const { loadArtSet } = await import('./load-art-set');
    expect(await loadArtSet('rooms/burial-chamber')).toEqual(stock);
    expect(await loadArtSet('rooms/library-of-bones')).toBeNull();
    const urls = fetch.mock.calls.map(([url]) => url);
    expect(urls).toContain('/art/rooms/burial-chamber/desktop/lock-rune-cipher-solved-hover.webp');
    expect(urls).not.toContain('/art/rooms/burial-chamber/desktop/lock-rune-cipher-sealed.webp');
    expect(urls).not.toContain('/art/rooms/burial-chamber/desktop/door-chains.webp');
    expect(urls.filter((url) => url.includes('/library-of-bones/'))).toEqual(['/art/rooms/library-of-bones/scene.json']);
  });

  it('keeps the fallback on a name change instead of exposing the previous set', async () => {
    let finishDesk: (response: Response) => void = () => { throw new Error('desk request did not start'); };
    const fetch = vi.fn((url: string) => url === '/art/desk-top/scene.json'
      ? new Promise<Response>((resolve) => { finishDesk = resolve; })
      : Promise.resolve(url.endsWith('/scene.json') ? html() : media()));
    vi.stubGlobal('fetch', fetch);
    const { useArtSet } = await import('./index');
    function Probe({ name }: { name: 'desk-top' | 'final-door' }) {
      return String(useArtSet(name)?.version ?? 'fallback');
    }
    const container = document.createElement('div');
    const root = createRoot(container);
    const render = (name: 'desk-top' | 'final-door') =>
      act(() => root.render(createElement(StrictMode, null, createElement(Probe, { name }))));
    try {
      render('desk-top');
      expect(container.textContent).toBe('fallback');
      await act(async () => finishDesk(Response.json(desk)));
      expect(container.textContent).toBe('3');
      render('final-door');
      expect(container.textContent).toBe('fallback');
      expect(fetch.mock.calls.filter(([url]) => url === '/art/desk-top/scene.json')).toHaveLength(1);
    } finally {
      act(() => root.unmount());
    }
  });
});
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
