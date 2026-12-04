import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSoundEngine } from './sound-engine';
import { AMBIENCE_CUES, SOUND_CUES } from './sound-cues';

class Media extends EventTarget {
  static play = vi.fn<(source: string) => Promise<void>>();
  static pause = vi.fn();
  static instances: Media[] = [];
  src = '';
  loop = false;
  volume = 1;
  playedVolume: number | undefined;
  constructor() {
    super();
    Media.instances.push(this);
  }
  getAttribute(): string { return this.src; }
  removeAttribute(): void { this.src = ''; }
  play(): Promise<void> { this.playedVolume = this.volume; return Media.play(this.src); }
  pause(): void { Media.pause(); }
  load(): void { /* Test media has no network. */ }
}

describe('sound foundations', () => {
  afterEach(() => {
    vi.useRealTimers();
    Media.instances = [];
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('crossfades loops at manifest gains and pauses the retained loop while hidden', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json({
      version: 1, cues: { 'amb-title': { gain: 0.6 }, 'amb-desk': { gain: 0.4 } },
    })));
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('Audio', Media);
    Media.play.mockReset().mockResolvedValue(undefined);
    Media.pause.mockClear();
    const sound = createSoundEngine('/audio/', true);
    try {
      sound.setAmbience('amb-title');
      sound.unlock();
      await vi.waitFor(() => expect(Media.instances).toHaveLength(1));
      const title = Media.instances[0]!;
      sound.setAmbience(null);
      sound.setAmbience('amb-desk');
      await vi.waitFor(() => expect(Media.instances).toHaveLength(2));
      const desk = Media.instances[1]!;
      expect(desk.playedVolume).toBe(0);
      expect(title.src).toContain('amb-title');
      await vi.advanceTimersByTimeAsync(750);
      expect(title.volume).toBeCloseTo(0.3, 1);
      expect(desk.volume).toBeCloseTo(0.2, 1);
      await vi.advanceTimersByTimeAsync(750);
      expect(title.src).toBe('');
      expect(desk.volume).toBe(0.4);
      sound.setHidden(true);
      expect(desk.src).toContain('amb-desk');
      expect(Media.pause).toHaveBeenCalledTimes(2);
      sound.setHidden(false);
      expect(Media.play).toHaveBeenLastCalledWith('/audio/amb-desk.webm');
      expect(Media.instances).toHaveLength(2);
    } finally { sound.dispose(); }
  });

  it('drops repeated hover requests even after the first voice ends, but allows one after 250 ms', async () => {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ version: 1, cues: { 'ui-hover': {} } })));
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('Audio', Media);
    Media.play.mockReset().mockResolvedValue(undefined);
    const sound = createSoundEngine('/audio/', true);
    try {
      sound.unlock();
      sound.play('ui-hover');
      sound.play('ui-hover');
      await vi.waitFor(() => expect(Media.instances).toHaveLength(1));
      Media.instances[0]?.dispatchEvent(new Event('ended'));
      clock.mockReturnValue(249);
      sound.play('ui-hover');
      clock.mockReturnValue(250);
      sound.play('ui-hover');
      await vi.waitFor(() => expect(Media.instances).toHaveLength(2));
      expect(Media.play).toHaveBeenCalledTimes(2);
    } finally { sound.dispose(); }
  });

  it('exports exactly the cue IDs and loop types from the sound contract', () => {
    const text = readFileSync(resolve('..', '..', 'docs', 'briefs', 'sound-contract.md'), 'utf8');
    const rows = [...text.matchAll(/^\| ([^|]+) \| (loop|one-shot) \|/gm)];
    const ids = (row: RegExpMatchArray) => [...(row[1] ?? '').matchAll(/`([^`]+)`/g)].map((match) => match[1]);
    expect([...SOUND_CUES].sort()).toEqual(rows.flatMap(ids).sort());
    expect([...AMBIENCE_CUES].sort()).toEqual(rows.filter((row) => row[2] === 'loop').flatMap(ids).sort());
  });

  it('starts without a press only when the browser already lets audio run', async () => {
    const fetchManifest = vi.fn(() => Promise.resolve(Response.json({ version: 1, cues: { 'amb-desk': { gain: 0.4 } } })));
    vi.stubGlobal('fetch', fetchManifest);
    vi.stubGlobal('Audio', Media);
    Media.play.mockReset().mockResolvedValue(undefined);
    const resume = vi.fn(() => Promise.resolve());
    let state = 'suspended';
    vi.stubGlobal('AudioContext', class { get state() { return state; } resume = resume; close() { return Promise.resolve(); } });
    const blocked = createSoundEngine('/audio/', true);
    try {
      blocked.autoUnlock();
      blocked.setAmbience('amb-desk');
      expect(fetchManifest).not.toHaveBeenCalled();
      // The first press resumes the context made earlier instead of making a second one.
      blocked.unlock();
      expect(resume).toHaveBeenCalledTimes(1);
      await vi.waitFor(() => expect(fetchManifest).toHaveBeenCalledTimes(1));
    } finally {
      blocked.dispose();
    }
    state = 'running';
    fetchManifest.mockClear();
    const allowed = createSoundEngine('/audio/', true);
    try {
      allowed.setAmbience('amb-desk');
      allowed.autoUnlock();
      await vi.waitFor(() => expect(fetchManifest).toHaveBeenCalledTimes(1));
    } finally {
      allowed.dispose();
    }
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

  it('plays through HTML audio when the Web Audio resume promise stays pending', async () => {
    const resume = vi.fn(() => new Promise<void>(() => {}));
    vi.stubGlobal('AudioContext', class {
      state = 'suspended';
      resume = resume;
      close = () => Promise.resolve();
    });
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json({
      version: 1, cues: { 'amb-title': {}, 'amb-crypt': {}, 'lock-open': {} },
    })));
    vi.stubGlobal('Audio', Media);
    Media.play.mockReset().mockResolvedValue(undefined);
    const sound = createSoundEngine('/audio/', true);
    try {
      sound.setAmbience('amb-title');
      sound.unlock();
      await vi.waitFor(() => expect(Media.play).toHaveBeenCalledWith('/audio/amb-title.webm'));
      sound.setAmbience('amb-crypt');
      sound.play('lock-open');
      await vi.waitFor(() => expect(Media.play.mock.calls).toEqual([
        ['/audio/amb-title.webm'], ['/audio/amb-crypt.webm'], ['/audio/lock-open.webm'],
      ]));
      expect(resume).toHaveBeenCalledOnce();
    } finally { sound.dispose(); }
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
