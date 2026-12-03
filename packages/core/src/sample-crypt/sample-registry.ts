import type { Result } from '../types';
import type { RunLength } from '../run-length';
import { buildHttpsSampleCrypt } from './https';
import { buildHumanHeartSampleCrypt } from './human-heart';
import { buildPrintingPressSampleCrypt } from './printing-press';
import type { SampleCryptError, SampleCryptResult, SampleQuestionsFile, SampleVersion, UnknownSampleError } from './sample-builder';
export type { UnknownSampleError };
/** The sample crypts, in the order the hub lists them. */
export const SAMPLE_IDS = ['human-heart', 'https', 'printing-press'] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];
export type SampleBuilder = (
  notesText: string,
  questionsJson: SampleQuestionsFile,
) => Result<SampleCryptResult, SampleCryptError>;
const BUILDERS = {
  'human-heart': buildHumanHeartSampleCrypt,
  https: buildHttpsSampleCrypt,
  'printing-press': buildPrintingPressSampleCrypt,
};
/**
 * Older `manifestId`s each sample's builders produced, oldest first. A saved run records its ID, so a
 * run can find the build that made it: the unsuffixed ID is the original layout and `-v2` is today's
 * layout without the final recall word. Starting a sample writes its crypt record under its ID, and a
 * different crypt already stored under that ID is a `manifest-conflict`, so adding the word needed
 * a new ID (final-recall-sigils task 5.1).
 */
export const LEGACY_SAMPLE_MANIFEST_IDS: Readonly<Record<SampleId, readonly string[]>> = {
  'human-heart': ['human-heart-sample', 'human-heart-sample-v2'],
  https: ['https-sample', 'https-sample-v2'],
  'printing-press': ['printing-press-sample', 'printing-press-sample-v2'],
};
/** The ID a new sample run gets: today's layout with the final recall word. */
export const SAMPLE_MANIFEST_IDS: Readonly<Record<SampleId, string>> = {
  'human-heart': 'human-heart-sample-v3',
  https: 'https-sample-v3',
  'printing-press': 'printing-press-sample-v3',
};
export const SAMPLE_LENGTHS: Readonly<Record<SampleId, RunLength>> = {
  'human-heart': 'short',
  https: 'standard',
  'printing-press': 'long',
};
/** Which build an ID names: no suffix is the original, `-v2` and `-v3` name themselves. */
function versionOf(id: SampleId, manifestId: string): SampleVersion | null {
  if (manifestId === SAMPLE_MANIFEST_IDS[id]) return 'v3';
  const index = LEGACY_SAMPLE_MANIFEST_IDS[id].indexOf(manifestId);
  return index < 0 ? null : index === 0 ? 'legacy' : 'v2';
}
/** The sample a saved run's manifest came from, or null when the ID is not a sample's. */
export function sampleIdForManifestId(manifestId: string): SampleId | null {
  return SAMPLE_IDS.find((id) => versionOf(id, manifestId) !== null) ?? null;
}
/** The builder that made a saved run's manifest: each older ID resolves to its own build. */
export function getSampleBuilderForManifestId(manifestId: string): SampleBuilder | null {
  const id = sampleIdForManifestId(manifestId);
  const version = id === null ? null : versionOf(id, manifestId);
  return id === null || version === null ? null : builderFor(id, version);
}
function builderFor(id: SampleId, version: SampleVersion): SampleBuilder {
  return (notes, questions) => BUILDERS[id](notes, questions, version);
}
export function isSampleId(id: string): id is SampleId {
  return (SAMPLE_IDS as readonly string[]).includes(id);
}
/** The builder for a sample, or a typed `unknown-sample` error. Never falls back to another sample. */
export function getSampleBuilder(id: string): Result<SampleBuilder, UnknownSampleError> {
  return isSampleId(id) ? { ok: true, value: builderFor(id, 'v3') } : { ok: false, error: { kind: 'unknown-sample', id } };
}
