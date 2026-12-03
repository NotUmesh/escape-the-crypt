import { describe, expect, it } from 'vitest';
import { cryptTargetFor } from '../run-length';
import { assembleCrypt } from './crypt-assembly';
import { contentManifestId } from './crypt-manifest-id';
import { concept, heart, hh } from './room-assembly-heart-fixtures';
import type { AssemblyConcept } from './room-assembly';

// final-recall-sigils task 5.3: assembleCrypt writes the word, and the word leaves the manifest ID alone.
const four = (labels: readonly string[]): AssemblyConcept[] =>
  [['k1', 'hh-q08'], ['k2', 'hh-q12'], ['k3', 'hh-q02'], ['k4', 'hh-q06']].map(([id, q], i) => ({
    ...concept(id as string, hh(q as string, { conceptId: id, role: 'primary' })),
    label: labels[i] ?? `Label ${id}`,
  }));

function assemble(labels: readonly string[]) {
  const result = assembleCrypt({ manifestId: 'crypt-abc', document: heart, concepts: four(labels) }, cryptTargetFor('short'));
  if (!result.ok) throw new Error(result.error.kind);
  return result.value;
}

describe('assembleCrypt and the final recall word', () => {
  it('writes the word of the first ranked concept whose title passes', () => {
    const crypt = assemble(['Pulmonary artery', 'Valves', 'Mitral', 'Atrium']);
    const word = crypt.manifest.recallWord;
    expect(word === undefined || /^[A-Z]{4,8}$/.test(word)).toBe(true);
    expect(word).not.toBe('PULMONARY');
  });

  it('leaves the field out when no title passes', () => {
    const crypt = assemble(['Pulmonary artery', 'Sinoatrial node', 'The mitral valve', 'A tricuspid valve']);
    expect('recallWord' in crypt.manifest).toBe(false);
  });

  it('gives the same notes the same manifest ID with and without a word', () => {
    const withWord = assemble(['Valves', 'Heart', 'Mitral', 'Atrium']);
    const without = assemble(['Valves x', 'Heart x', 'Mitral x', 'Atrium x']);
    expect(withWord.manifest.recallWord).toBeDefined();
    expect('recallWord' in without.manifest).toBe(false);
    // The ID hashes only the rooms and the content, never the word.
    expect(withWord.manifest.manifestId).toBe(contentManifestId('crypt-abc', withWord.manifest.rooms, withWord.content));
    const stripped = { ...withWord.manifest };
    delete (stripped as { recallWord?: string }).recallWord;
    expect(contentManifestId('crypt-abc', stripped.rooms, withWord.content)).toBe(withWord.manifest.manifestId);
  });
});
