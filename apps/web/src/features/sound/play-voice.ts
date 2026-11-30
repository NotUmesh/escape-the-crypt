interface Voice {
  readonly stop: () => void;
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
      return { stop: () => {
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
  const tryNext = (): void => {
    if (signal.aborted) return;
    const url = sources[next++];
    if (url === undefined) { ended(); return; }
    media.src = url;
    void media.play().catch((error: unknown) => {
      if (signal.aborted || media.getAttribute('src') !== url) return;
      if (error instanceof DOMException && error.name === 'NotAllowedError') ended();
      else tryNext();
    });
  };
  media.addEventListener('ended', ended);
  tryNext();
  return {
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
