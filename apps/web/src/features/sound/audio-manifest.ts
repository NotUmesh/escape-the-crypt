import { z } from '@escape-the-crypt/core';
import type { SoundCue } from './sound-cues';

const manifestSchema = z.object({
  version: z.literal(1),
  cues: z.record(z.string(), z.object({ gain: z.number().min(0).max(1).default(1) })),
});

export async function readAudioManifest(base: string, signal: AbortSignal): Promise<ReadonlyMap<string, number>> {
  try {
    const response = await fetch(`${base}manifest.json`, { signal });
    if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) return new Map();
    const result = manifestSchema.safeParse(await response.json());
    if (result.success) return new Map(Object.entries(result.data.cues).map(([cue, entry]) => [cue, entry.gain]));
  } catch {
    // Audio is optional, including on an offline static host.
  }
  return new Map();
}

export function audioSources(base: string, cue: SoundCue): readonly string[] {
  return [`${base}${cue}.webm`, `${base}${cue}.mp3`];
}
