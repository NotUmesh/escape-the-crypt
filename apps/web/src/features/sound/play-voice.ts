export interface Voice {
  readonly stop: () => void;
  readonly setVolume: (volume: number) => void;
  readonly setPaused?: (paused: boolean) => void;
}

async function playBuffer(
  context: AudioContext,
  sources: readonly string[],
  volume: number,
  loop: boolean,
  signal: AbortSignal,
  ended: () => void,
): Promise<Voice | null> {
  for (const url of sources) {
    if (signal.aborted) return null;
    try {
      const response = await fetch(url, { signal });
      const mime = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
      if (!response.ok || !(mime?.startsWith('audio/') || mime === 'video/webm')) continue;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (signal.aborted) return null;
      const gain = context.createGain();
      const source = context.createBufferSource();
      gain.gain.value = volume;
      source.buffer = buffer;
      source.loop = loop;
      source.connect(gain).connect(context.destination);
      source.onended = () => {
        source.onended = null;
        source.disconnect();
        gain.disconnect();
        ended();
      };
      source.start();
      return { setVolume: (value) => gain.gain.setTargetAtTime(value, context.currentTime, 0.02), stop: () => {
        if (source.onended === null) return;
        source.onended = null;
        source.stop();
        source.disconnect();
        gain.disconnect();
      } };
    } catch {
      // Unsupported or unavailable format: try the next source.
    }
  }
  return null;
}

function playMedia(
  sources: readonly string[], volume: number, loop: boolean, signal: AbortSignal, ended: () => void,
): Voice {
  const media = new Audio();
  media.loop = loop;
  media.volume = volume;
  let next = 0;
  let paused = false;
  const start = (url: string): void => {
    void media.play().catch((error: unknown) => {
      if (paused || signal.aborted || media.getAttribute('src') !== url) return;
      if (error instanceof DOMException && error.name === 'NotAllowedError') ended();
      else tryNext();
    });
  };
  const tryNext = (): void => {
    if (signal.aborted) return;
    const url = sources[next++];
    if (url === undefined) { ended(); return; }
    media.src = url;
    start(url);
  };
  media.addEventListener('ended', ended);
  tryNext();
  return {
    setVolume: (value) => { media.volume = value; },
    setPaused: (value) => {
      if (paused === value) return;
      paused = value;
      if (paused) media.pause();
      else {
        const url = media.getAttribute('src');
        if (url !== null) start(url);
      }
    },
    stop: () => {
      media.removeEventListener('ended', ended);
      media.pause();
      media.removeAttribute('src');
      media.load();
    },
  };
}

export async function playVoice(
  context: AudioContext | null,
  sources: readonly string[],
  volume: number,
  loop: boolean,
  signal: AbortSignal,
  ended: () => void,
): Promise<Voice | null> {
  const voice = context?.state === 'running' ? await playBuffer(context, sources, volume, loop, signal, ended) : null;
  if (voice !== null || signal.aborted || typeof Audio === 'undefined') return voice;
  return playMedia(sources, volume, loop, signal, ended);
}
