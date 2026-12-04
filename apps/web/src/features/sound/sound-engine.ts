import { audioSources, readAudioManifest } from './audio-manifest';
import { playVoice } from './play-voice';
import type { Voice } from './play-voice';
import type { AmbienceCue, SoundCue } from './sound-cues';

interface Playback {
  readonly controller: AbortController;
  readonly loop: boolean;
  voice?: Voice;
  volume: number;
  level: number;
  fade?: ReturnType<typeof setInterval>;
}

const FADE_MS = 1500;

export function createSoundEngine(base: string, initiallyEnabled: boolean) {
  const lifetime = new AbortController();
  const active = new Map<SoundCue, Playback>();
  let manifest: ReturnType<typeof readAudioManifest> | undefined;
  let context: AudioContext | null = null;
  // A context made before any press, kept suspended until a press resumes it.
  let waiting: AudioContext | null = null;
  let unlocked = false;
  let enabled = initiallyEnabled;
  let hidden = false;
  let ambience: AmbienceCue | null = null;
  let lastHover = -Infinity;

  function clearFade(voice: Playback): void {
    clearInterval(voice.fade);
    voice.fade = undefined;
  }

  function stop(cue: SoundCue): void {
    const voice = active.get(cue);
    if (voice === undefined) return;
    active.delete(cue);
    voice.controller.abort();
    clearFade(voice);
    voice.voice?.stop();
  }

  function fade(cue: SoundCue, voice: Playback, to: number): void {
    clearFade(voice);
    const from = voice.level;
    if (from === to) {
      if (to === 0) stop(cue);
      return;
    }
    const start = performance.now();
    voice.fade = setInterval(() => {
      const progress = Math.min(1, (performance.now() - start) / FADE_MS);
      voice.level = from + (to - from) * progress;
      voice.voice?.setVolume(voice.volume * voice.level);
      if (progress === 1) {
        clearFade(voice);
        if (to === 0) stop(cue);
      }
    }, 25);
  }

  function mix(): void {
    for (const [cue, voice] of active) {
      if (voice.loop && voice.voice !== undefined) fade(cue, voice, cue === ambience ? 1 : 0);
    }
  }

  function start(existing: AudioContext | null): void {
    unlocked = true;
    waiting = null;
    context = existing;
    if (context === null && typeof AudioContext !== 'undefined') {
      try {
        context = new AudioContext();
      } catch {
        // Browsers without usable Web Audio play through HTML audio.
      }
    }
    // A suspended context can leave resume pending. playVoice uses HTML audio until it is running.
    if (context !== null) void context.resume().catch(() => undefined);
    if (ambience !== null) play(ambience, true);
  }

  const play = (cue: SoundCue, loop = false): void => {
    if (!enabled || !unlocked || hidden || lifetime.signal.aborted || active.has(cue)) return;
    if (cue === 'ui-hover') {
      const now = performance.now();
      if (now - lastHover < 250) return;
      lastHover = now;
    }
    const voice: Playback = {
      controller: new AbortController(), loop, volume: 0,
      level: loop && [...active.values()].some((other) => other.loop && other.voice !== undefined) ? 0 : 1,
    };
    active.set(cue, voice);
    const done = (): void => { if (active.get(cue) === voice) stop(cue); };
    manifest ??= readAudioManifest(base, lifetime.signal);
    void manifest.then(async (cues) => {
      const volume = cues.get(cue);
      if (volume === undefined || volume === 0 || voice.controller.signal.aborted) {
        done();
        if (loop && ambience === cue) mix();
        return;
      }
      voice.volume = volume;
      const started = await playVoice(context, audioSources(base, cue), volume * voice.level, loop, voice.controller.signal, done);
      if (started === null) {
        done();
        if (loop && ambience === cue) mix();
      }
      else if (voice.controller.signal.aborted) started.stop();
      else {
        voice.voice = started;
        if (loop) mix();
      }
    });
  };

  return {
    unlock: () => {
      if (unlocked || lifetime.signal.aborted) return;
      start(waiting);
    },
    /**
     * Starts sound without a press when the browser already allows it: in Chrome, after a press on the
     * page this one was opened from on the same site (desk to notes and back), so the sound carries on
     * across those page loads. Otherwise the context waits, suspended, for the first press.
     */
    autoUnlock: () => {
      if (unlocked || waiting !== null || lifetime.signal.aborted || typeof AudioContext === 'undefined') return;
      let probe: AudioContext;
      try {
        probe = new AudioContext();
      } catch {
        return;
      }
      const policy = (navigator as Navigator & { getAutoplayPolicy?: (type: string) => string }).getAutoplayPolicy?.('audiocontext');
      if (probe.state === 'running' || policy === 'allowed') start(probe);
      else waiting = probe;
    },
    play: (cue: SoundCue) => play(cue),
    setAmbience: (cue: AmbienceCue | null) => {
      if (ambience === cue) return;
      const previous = ambience === null ? undefined : active.get(ambience);
      if (ambience !== null && previous !== undefined && (hidden || previous.voice === undefined)) stop(ambience);
      ambience = cue;
      if (hidden) return;
      if (cue === null || active.get(cue)?.voice !== undefined) mix();
      else play(cue, true);
    },
    setHidden: (value: boolean) => {
      if (hidden === value || lifetime.signal.aborted) return;
      hidden = value;
      if (hidden) {
        for (const [cue, voice] of active) {
          if (cue !== ambience || voice.voice === undefined) { stop(cue); continue; }
          clearFade(voice);
          voice.level = 1;
          voice.voice.setPaused?.(true);
          voice.voice.setVolume(voice.volume);
        }
        if (context !== null) void context.suspend().catch(() => undefined);
      } else {
        if (context !== null) void context.resume().catch(() => undefined);
        if (ambience !== null) {
          active.get(ambience)?.voice?.setPaused?.(false);
          play(ambience, true);
        }
      }
    },
    setEnabled: (value: boolean) => {
      enabled = value;
      if (!enabled) for (const cue of active.keys()) stop(cue);
      else if (ambience !== null) play(ambience, true);
    },
    dispose: () => {
      lifetime.abort();
      if (waiting !== null) void waiting.close().catch(() => undefined);
      for (const cue of active.keys()) stop(cue);
      if (context !== null) void context.close().catch(() => undefined);
    },
  };
}
