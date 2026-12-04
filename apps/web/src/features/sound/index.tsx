import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createSoundEngine } from './sound-engine';
import type { AmbienceCue, SoundCue } from './sound-cues';

export type { AmbienceCue, SoundCue } from './sound-cues';

const PREFERENCE = 'escape-the-crypt:sound';

function readEnabled(): boolean {
  try {
    return globalThis.localStorage.getItem(PREFERENCE) !== 'off';
  } catch {
    return true;
  }
}

interface SoundControls {
  readonly play: (cue: SoundCue) => void;
  readonly claimAmbience: (cue: AmbienceCue, overlay: boolean) => () => void;
  readonly enabled: boolean;
  readonly setEnabled: (enabled: boolean) => void;
}

const SoundContext = createContext<SoundControls | null>(null);

export function SoundProvider({ children, baseUrl }: { readonly children: ReactNode; readonly baseUrl: string }): ReactNode {
  const [enabled, updateEnabled] = useState(readEnabled);
  const preference = useRef(enabled);
  const scenes = useRef(new Map<symbol, { cue: AmbienceCue; overlay: boolean }>());
  const engine = useRef<ReturnType<typeof createSoundEngine> | null>(null);
  const syncAmbience = useCallback(() => {
    let scene: { cue: AmbienceCue; overlay: boolean } | undefined;
    for (const candidate of scenes.current.values()) {
      if (!scene?.overlay || candidate.overlay) scene = candidate;
    }
    engine.current?.setAmbience(scene?.cue ?? null);
  }, []);
  useEffect(() => {
    const sound = createSoundEngine(`${baseUrl}audio/`, preference.current);
    engine.current = sound;
    const visibility = (): void => sound.setHidden(document.hidden);
    visibility();
    document.addEventListener('visibilitychange', visibility);
    syncAmbience();
    // Browsers allow sound only after the visitor interacts. Any first press unlocks it: a click, a
    // pointer or touch press, or a key, so keyboard-only players get sound too.
    const UNLOCK_EVENTS = ['click', 'pointerdown', 'keydown'] as const;
    const unlock = (event: Event): void => {
      if (!event.isTrusted) return;
      sound.unlock();
      for (const type of UNLOCK_EVENTS) document.removeEventListener(type, unlock, true);
    };
    for (const type of UNLOCK_EVENTS) document.addEventListener(type, unlock, true);
    sound.autoUnlock();
    return () => {
      for (const type of UNLOCK_EVENTS) document.removeEventListener(type, unlock, true);
      document.removeEventListener('visibilitychange', visibility);
      engine.current = null;
      sound.dispose();
    };
  }, [baseUrl, syncAmbience]);
  const play = useCallback((cue: SoundCue) => engine.current?.play(cue), []);
  const claimAmbience = useCallback((cue: AmbienceCue, overlay: boolean) => {
    const key = Symbol();
    scenes.current.set(key, { cue, overlay });
    syncAmbience();
    return () => {
      scenes.current.delete(key);
      syncAmbience();
    };
  }, [syncAmbience]);
  const setEnabled = useCallback((value: boolean) => {
    preference.current = value;
    updateEnabled(value);
    engine.current?.setEnabled(value);
    try {
      globalThis.localStorage.setItem(PREFERENCE, value ? 'on' : 'off');
    } catch {
      // The preference still applies for this visit.
    }
  }, []);
  return <SoundContext.Provider value={{ play, claimAmbience, enabled, setEnabled }}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundControls {
  const sound = useOptionalSound();
  if (sound === null) throw new Error('useSound requires SoundProvider');
  return sound;
}

export function useOptionalSound(): SoundControls | null {
  return useContext(SoundContext);
}

export function useSceneAmbience(cue: AmbienceCue | null, overlay = false): void {
  const claim = useOptionalSound()?.claimAmbience;
  useEffect(() => cue === null ? undefined : claim?.(cue, overlay), [claim, cue, overlay]);
}
