import { SAMPLE_LENGTHS, getSampleBuilder, getSampleBuilderForManifestId, isSampleId, sampleIdForManifestId } from '@escape-the-crypt/core';
import type { RunLength, SampleId, SampleQuestionsFile } from '@escape-the-crypt/core';
import httpsQuestions from '../../../../../samples/questions/https.json';
import humanHeartQuestions from '../../../../../samples/questions/human-heart.json';
import printingPressQuestions from '../../../../../samples/questions/printing-press.json';
import httpsNotes from '../../../../../samples/https.txt?raw';
import humanHeartNotes from '../../../../../samples/human-heart.txt?raw';
import printingPressNotes from '../../../../../samples/printing-press.txt?raw';
import type { BuildCrypt } from '../../state/room-binding';
import { buildSampleCrypt } from '../../state/sample-crypt-source';

/**
 * The bundled notes and questions of each sample, imported at build time so no request leaves the
 * origin. Keyed by the same IDs as the hub's sample list and the core sample registry.
 */
const SOURCES: Readonly<Record<SampleId, { readonly notes: string; readonly questions: SampleQuestionsFile }>> = {
  'human-heart': { notes: humanHeartNotes, questions: humanHeartQuestions as SampleQuestionsFile },
  https: { notes: httpsNotes, questions: httpsQuestions as SampleQuestionsFile },
  'printing-press': { notes: printingPressNotes, questions: printingPressQuestions as SampleQuestionsFile },
};

/**
 * A `BuildCrypt` for one sample, in the shape `useRoomBinding` accepts. An ID that names no sample
 * gives a typed `unknown-sample` error and never another sample's crypt.
 */
export function buildCryptForSample(id?: string): BuildCrypt {
  // The unnamed notes-book fallback retains its original practice run.
  if (id === undefined) return buildSampleCrypt;
  return () => {
    if (!isSampleId(id)) return { ok: false, error: { kind: 'unknown-sample', id } };
    const builder = getSampleBuilder(id);
    if (!builder.ok) return builder;
    const source = SOURCES[id];
    return builder.value(source.notes, source.questions);
  };
}

export function sampleLengthFor(id: string | undefined): RunLength {
  return id !== undefined && isSampleId(id) ? SAMPLE_LENGTHS[id] : 'short';
}

/** Rebuild the exact bundled version recorded by a save or export. */
export function buildCryptForSampleManifest(manifestId: string): BuildCrypt | null {
  const id = sampleIdForManifestId(manifestId);
  const builder = getSampleBuilderForManifestId(manifestId);
  if (id === null || builder === null) return null;
  const source = SOURCES[id];
  return () => builder(source.notes, source.questions);
}
