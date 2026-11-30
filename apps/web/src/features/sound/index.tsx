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
  readonly setAmbience: (cue: AmbienceCue | null) => void;
  readonly enabled: boolean;
  readonly setEnabled: (enabled: boolean) => void;
}

const SoundContext = createContext<SoundControls | null>(null);

export function SoundProvider({ children, baseUrl }: { readonly children: ReactNode; readonly baseUrl: string }): ReactNode {
  const [enabled, updateEnabled] = useState(readEnabled);
  const preference = useRef(enabled);
  const ambience = useRef<AmbienceCue | null>(null);
  const engine = useRef<ReturnType<typeof createSoundEngine> | null>(null);
  useEffect(() => {
    const sound = createSoundEngine(`${baseUrl}audio/`, preference.current);
    engine.current = sound;
    sound.setAmbience(ambience.current);
    const unlock = (event: MouseEvent): void => {
      if (!event.isTrusted) return;
      sound.unlock();
      document.removeEventListener('click', unlock, true);
    };
    document.addEventListener('click', unlock, true);
    return () => {
      document.removeEventListener('click', unlock, true);
      engine.current = null;
      sound.dispose();
    };
  }, [baseUrl]);
  const play = useCallback((cue: SoundCue) => engine.current?.play(cue), []);
  const setAmbience = useCallback((cue: AmbienceCue | null) => {
    ambience.current = cue;
    engine.current?.setAmbience(cue);
  }, []);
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
  return <SoundContext.Provider value={{ play, setAmbience, enabled, setEnabled }}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundControls {
  const sound = useOptionalSound();
  if (sound === null) throw new Error('useSound requires SoundProvider');
  return sound;
}

export function useOptionalSound(): SoundControls | null {
  return useContext(SoundContext);
}
