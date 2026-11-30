import { audioSources, readAudioManifest } from './audio-manifest';
import { playVoice } from './play-voice';
import type { AmbienceCue, SoundCue } from './sound-cues';

interface Playback {
  readonly controller: AbortController;
  stop?: () => void;
}

export function createSoundEngine(base: string, initiallyEnabled: boolean) {
  const lifetime = new AbortController();
  const active = new Map<SoundCue, Playback>();
  let manifest: ReturnType<typeof readAudioManifest> | undefined;
  let context: AudioContext | null = null;
  let ready: Promise<void> | undefined;
  let unlocked = false;
  let enabled = initiallyEnabled;
  let ambience: AmbienceCue | null = null;

  function stop(cue: SoundCue): void {
    const voice = active.get(cue);
    if (voice === undefined) return;
    active.delete(cue);
    voice.controller.abort();
    voice.stop?.();
  }

  const play = (cue: SoundCue, loop = false): void => {
    if (!enabled || !unlocked || lifetime.signal.aborted || active.has(cue)) return;
    const voice: Playback = { controller: new AbortController() };
    active.set(cue, voice);
    const done = (): void => { if (active.get(cue) === voice) stop(cue); };
    manifest ??= readAudioManifest(base, lifetime.signal);
    void manifest.then(async (cues) => {
      const volume = cues.get(cue);
      if (volume === undefined || volume === 0 || voice.controller.signal.aborted) { done(); return; }
      await ready;
      if (voice.controller.signal.aborted) return;
      const started = await playVoice(context, audioSources(base, cue), volume, loop, voice.controller.signal, done);
      if (started === null) done();
      else if (voice.controller.signal.aborted) started.stop();
      else voice.stop = started.stop;
    });
  };

  return {
    unlock: () => {
      if (unlocked || lifetime.signal.aborted) return;
      unlocked = true;
      if (typeof AudioContext !== 'undefined') {
        try {
          context = new AudioContext();
          ready = context.resume().catch(() => undefined);
        } catch {
          // Browsers without usable Web Audio play through HTML audio.
        }
      }
      if (ambience !== null) play(ambience, true);
    },
    play: (cue: SoundCue) => play(cue),
    setAmbience: (cue: AmbienceCue | null) => {
      if (ambience !== null && ambience !== cue) stop(ambience);
      ambience = cue;
      if (cue !== null) play(cue, true);
    },
    setEnabled: (value: boolean) => {
      enabled = value;
      if (!enabled) for (const cue of active.keys()) stop(cue);
      else if (ambience !== null) play(ambience, true);
    },
    dispose: () => {
      lifetime.abort();
      for (const cue of active.keys()) stop(cue);
      if (context !== null) void context.close().catch(() => undefined);
    },
  };
}
