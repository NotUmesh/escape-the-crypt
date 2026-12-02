import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useSound } from '../sound';
import { startTitleStorm } from './title-storm';
import type { TitleStormEvent } from './title-storm';
import './title-weather.css';

async function loadDecal(baseUrl: string, name: 'window-lightning' | 'window-ghost'): Promise<string | null> {
  for (const scene of ['title', 'desk']) {
    const url = `${baseUrl}art/${scene}/desktop/${name}.webp`;
    const image = new Image();
    image.src = url;
    try {
      // Decode the GET response so a static-host HTML fallback cannot count as artwork.
      await image.decode();
      return url;
    } catch {
      // Try the next source if a shipped decal cannot be decoded.
    }
  }
  return null;
}

function useDecal(baseUrl: string, name: Parameters<typeof loadDecal>[1]): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void loadDecal(baseUrl, name).then((result) => {
      if (active) setUrl(result);
    });
    return () => { active = false; };
  }, [baseUrl, name]);
  return url;
}

export function TitleWeather({ baseUrl, reduced }: {
  readonly baseUrl: string;
  readonly reduced: boolean;
}): ReactNode {
  const { play } = useSound();
  const lightning = useDecal(baseUrl, 'window-lightning');
  const ghost = useDecal(baseUrl, 'window-ghost');
  const [event, setEvent] = useState<TitleStormEvent | null>(null);
  useEffect(() => startTitleStorm(setEvent, play), [play]);
  return (
    <div className={`title-weather${reduced ? ' title-weather--gentle' : ''}`} aria-hidden="true">
      {event && <>
        <div className={`title-weather__light${lightning?.includes('/art/desk/') ? ' title-weather__light--desk' : ''}${event.kind === 'short' ? ' title-weather__light--short' : ''}`}
          style={lightning ? { backgroundImage: `url("${lightning}")` } : undefined} />
        {event.figure && <div className={`title-weather__figure${event.kind === 'short' ? ' title-weather__figure--short' : ''}`}>
          {ghost
            ? <img className={ghost.includes('/art/desk/') ? 'title-weather__figure--desk' : undefined} src={ghost} alt="" />
            : <span />}
        </div>}
      </>}
      <span className={`title-weather__flame${event && !reduced ? ' title-weather__flame--shudder' : ''}`} />
    </div>
  );
}
