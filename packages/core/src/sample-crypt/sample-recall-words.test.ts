import { describe, expect, it } from 'vitest';
import {
  LEGACY_SAMPLE_MANIFEST_IDS,
  SAMPLE_IDS,
  SAMPLE_MANIFEST_IDS,
  getSampleBuilder,
  getSampleBuilderForManifestId,
  sampleIdForManifestId,
} from './sample-registry';
import type { SampleId } from './sample-registry';
import type { SampleQuestionsFile } from './sample-builder';

// final-recall-sigils task 5.1: the sample words, and the IDs that keep older saves on their builds.
async function readSample(id: string): Promise<{ notes: string; file: SampleQuestionsFile }> {
  const fsSpecifier: string = 'node:fs';
  const urlSpecifier: string = 'node:url';
  const fs = (await import(fsSpecifier)) as unknown as { readFileSync(path: string, enc: string): string };
  const url = (await import(urlSpecifier)) as unknown as { fileURLToPath(href: string): string };
  const here = url.fileURLToPath((import.meta as unknown as { url: string }).url).replace(/\\/g, '/').replace(/\/[^/]*$/, '');
  const root = `${here}/../../../..`;
  return {
    notes: fs.readFileSync(`${root}/samples/${id}.txt`, 'utf8'),
    file: JSON.parse(fs.readFileSync(`${root}/samples/questions/${id}.json`, 'utf8')) as SampleQuestionsFile,
  };
}

const WORDS: Readonly<Record<SampleId, string>> = { 'human-heart': 'HEART', https: 'HTTPS', 'printing-press': 'PRESS' };

describe.each(SAMPLE_IDS)('the %s sample', (id) => {
  it('carries its word, which is a whole word in its notes', async () => {
    const { notes, file } = await readSample(id);
    const builder = getSampleBuilder(id);
    if (!builder.ok) throw new Error('no builder');
    const built = builder.value(notes, file);
    if (!built.ok) throw new Error(JSON.stringify(built.error));
    expect(built.value.manifest.manifestId).toBe(SAMPLE_MANIFEST_IDS[id]);
    expect(built.value.manifest.recallWord).toBe(WORDS[id]);
    expect(new RegExp(`(?<![\\p{L}\\p{N}])${WORDS[id]}(?![\\p{L}\\p{N}])`, 'iu').test(notes)).toBe(true);
  });

  it('resolves its unsuffixed, -v2 and -v3 IDs, each to its own build', async () => {
    const { notes, file } = await readSample(id);
    const ids = [...LEGACY_SAMPLE_MANIFEST_IDS[id], SAMPLE_MANIFEST_IDS[id]];
    expect(ids).toEqual([`${id}-sample`, `${id}-sample-v2`, `${id}-sample-v3`]);
    const builds = ids.map((manifestId) => {
      expect(sampleIdForManifestId(manifestId)).toBe(id);
      const built = getSampleBuilderForManifestId(manifestId)?.(notes, file);
      if (built?.ok !== true) throw new Error(`${manifestId} did not build`);
      expect(built.value.manifest.manifestId).toBe(manifestId);
      return built.value.manifest;
    });
    expect(builds.map((m) => m.recallWord)).toEqual([undefined, undefined, WORDS[id]]);
    expect('recallWord' in (builds[1] ?? {})).toBe(false);
    // -v3 is the -v2 layout with the word.
    const layout = (m: object | undefined) => Object.entries(m ?? {}).filter(([key]) => key !== 'manifestId' && key !== 'recallWord');
    expect(layout(builds[2])).toEqual(layout(builds[1]));
    expect(builds[0]?.rooms.length).toBeLessThan(builds[1]?.rooms.length ?? 0);
  });
});
