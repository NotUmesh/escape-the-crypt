import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSoundEngine } from './sound-engine';
import { AMBIENCE_CUES, SOUND_CUES } from './sound-cues';

class Media extends EventTarget {
  static play = vi.fn<(source: string) => Promise<void>>();
  static pause = vi.fn();
  src = '';
  loop = false;
  volume = 1;
  getAttribute(): string { return this.src; }
  removeAttribute(): void { this.src = ''; }
  play(): Promise<void> { return Media.play(this.src); }
  pause(): void { Media.pause(); }
  load(): void { /* Test media has no network. */ }
}

describe('sound foundations', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('exports exactly the cue IDs and loop types from the sound contract', () => {
    const text = readFileSync(resolve('..', '..', 'docs', 'briefs', 'sound-contract.md'), 'utf8');
    const rows = [...text.matchAll(/^\| ([^|]+) \| (loop|one-shot) \|/gm)];
    const ids = (row: RegExpMatchArray) => [...(row[1] ?? '').matchAll(/`([^`]+)`/g)].map((match) => match[1]);
    expect([...SOUND_CUES].sort()).toEqual(rows.flatMap(ids).sort());
    expect([...AMBIENCE_CUES].sort()).toEqual(rows.filter((row) => row[2] === 'loop').flatMap(ids).sort());
  });

  it('waits for unlock, falls back to MP3, deduplicates and stops on mute', async () => {
    const fetchManifest = vi.fn(() => Promise.resolve(Response.json({ version: 1, cues: { 'amb-title': { gain: 0.4 } } })));
    vi.stubGlobal('fetch', fetchManifest);
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('Audio', Media);
    Media.play.mockReset().mockRejectedValueOnce(new DOMException('Unavailable', 'NotSupportedError')).mockResolvedValue(undefined);
    Media.pause.mockClear();
    const sound = createSoundEngine('/audio/', true);
    try {
      sound.setAmbience('amb-title');
      expect(fetchManifest).not.toHaveBeenCalled();
      sound.unlock();
      sound.setAmbience('amb-title');
      sound.play('ui-press');
      await vi.waitFor(() => expect(Media.play.mock.calls).toEqual([
        ['/audio/amb-title.webm'], ['/audio/amb-title.mp3'],
      ]));
      expect(fetchManifest).toHaveBeenCalledTimes(1);
      sound.setEnabled(false);
      expect(Media.pause).toHaveBeenCalledTimes(1);
      sound.play('ui-press');
      expect(Media.play).toHaveBeenCalledTimes(2);
    } finally {
      sound.dispose();
    }
  });

  it('uses the Web Audio gain and accepts the static host WebM media type', async () => {
    const source = {
      buffer: null, loop: false, onended: null,
      connect: vi.fn(), start: vi.fn(), stop: vi.fn(), disconnect: vi.fn(),
    };
    const gain = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() };
    const decoded = new ArrayBuffer(4);
    const decodeAudioData = vi.fn(() => Promise.resolve(decoded));
    source.connect.mockReturnValue(gain);
    vi.stubGlobal('AudioContext', class {
      state = 'running';
      destination = {};
      resume = () => Promise.resolve();
      close = () => Promise.resolve();
      createGain = () => gain;
      createBufferSource = () => source;
      decodeAudioData = decodeAudioData;
    });
    const request = vi.fn((path: string) => Promise.resolve(path.endsWith('.json')
      ? Response.json({ version: 1, cues: { 'amb-title': { gain: 0.4 } } })
      : new Response(decoded, { headers: { 'Content-Type': 'video/webm' } })));
    vi.stubGlobal('fetch', request);
    const sound = createSoundEngine('/audio/', true);
    try {
      sound.setAmbience('amb-title');
      sound.unlock();
      await vi.waitFor(() => expect(source.start).toHaveBeenCalledOnce());
      expect(request.mock.calls.map(([url]) => url)).toEqual(['/audio/manifest.json', '/audio/amb-title.webm']);
      expect(source).toMatchObject({ buffer: decoded, loop: true });
      expect(gain.gain.value).toBe(0.4);
    } finally {
      sound.dispose();
    }
    expect(source.stop).toHaveBeenCalledOnce();
  });

  it('does not request clips when the static host returns HTML for a missing manifest', async () => {
    const fetchManifest = vi.fn(() => Promise.resolve(new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } })));
    vi.stubGlobal('fetch', fetchManifest);
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('Audio', Media);
    Media.play.mockClear();
    const sound = createSoundEngine('/audio/', true);
    try {
      sound.unlock();
      sound.play('ui-press');
      await new Promise((done) => setTimeout(done, 0));
      expect(fetchManifest).toHaveBeenCalledTimes(1);
      expect(Media.play).not.toHaveBeenCalled();
    } finally {
      sound.dispose();
    }
  });
});
