import { useEffect, useState } from 'react';
import { loadArtSet } from './load-art-set';
import type { ArtSetName, ArtSetScene } from './load-art-set';

/** Null while loading, disabled, or unavailable; callers keep their fallback in all three cases. */
export function useArtSet<Name extends ArtSetName>(name: Name | null): ArtSetScene<Name> | null {
  const [ready, setReady] = useState<{ name: Name; scene: ArtSetScene<Name> } | null>(null);
  useEffect(() => {
    if (name === null) return;
    let active = true;
    void loadArtSet(name).then((scene) => {
      if (active && scene !== null) setReady({ name, scene });
    });
    return () => { active = false; };
  }, [name]);
  return ready?.name === name ? ready.scene : null;
}
