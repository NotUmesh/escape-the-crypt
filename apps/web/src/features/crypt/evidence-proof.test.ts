import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { Chunk } from '@escape-the-crypt/core';
import { proofPassage, provingExcerptIndex, whyLine } from './evidence-text';
import type { Excerpt } from './evidence-text';

const chunkOf = (text: string): Chunk =>
  ({
    id: 'c1',
    documentDigest: 'd',
    position: 1,
    text,
    location: { sourceType: 'paste', paragraphNumber: 1 },
    edited: false,
  }) as unknown as Chunk;
const assetsOf = (text: string) => ({ chunks: new Map([['c1', chunkOf(text)]]) });

describe('provingExcerptIndex', () => {
  const excerpts: Excerpt[] = [
    { chunkId: 'c1', quote: 'one', optionId: 'b' },
    { chunkId: 'c1', quote: 'two' },
    { chunkId: 'c1', quote: 'three', optionId: 'a' },
  ];
  it('picks the key option excerpt', () => {
    expect(provingExcerptIndex(excerpts, 'a')).toBe(2);
  });
  it('falls back to the first excerpt tied to no option, then the first', () => {
    expect(provingExcerptIndex(excerpts)).toBe(1);
    expect(provingExcerptIndex(excerpts, 'z')).toBe(1);
    expect(provingExcerptIndex([excerpts[0] as Excerpt])).toBe(0);
  });
  it('is -1 when there is no excerpt', () => {
    expect(provingExcerptIndex([])).toBe(-1);
  });
});

describe('proofPassage', () => {
  const TEXT = 'The heart has four chambers. The aorta carries blood from the heart. Valves stop backflow. Veins return it.';
  it('marks the quote and adds a sentence of context each side', () => {
    const p = proofPassage(assetsOf(TEXT), { chunkId: 'c1', quote: 'The aorta carries blood from the heart.' });
    expect(p).toEqual({
      before: 'The heart has four chambers. ',
      line: 'The aorta carries blood from the heart.',
      after: ' Valves stop backflow.',
    });
  });
  it('shows the quote alone when it does not resolve', () => {
    expect(proofPassage(assetsOf(TEXT), { chunkId: 'c1', quote: 'not in the notes' }))
      .toEqual({ before: '', line: 'not in the notes', after: '' });
    expect(proofPassage(assetsOf(TEXT), { chunkId: 'nope', quote: 'Veins return it.' }))
      .toEqual({ before: '', line: 'Veins return it.', after: '' });
  });
  it('always contains the quoted text from the chunk, unchanged and contiguous', () => {
    fc.assert(fc.property(
      fc.array(fc.stringMatching(/^[A-Z][a-z]{2,12}( [a-z]{2,10}){1,6}\.$/), { minLength: 1, maxLength: 8 }),
      fc.nat(),
      (sentences, pick) => {
        const unique = [...new Set(sentences)];
        const text = unique.join(' ');
        const quote = unique[pick % unique.length] as string;
        if (text.indexOf(quote) !== text.lastIndexOf(quote)) return;
        const p = proofPassage(assetsOf(text), { chunkId: 'c1', quote });
        expect(p.line).toBe(quote);
        expect(text).toContain(`${p.before}${p.line}${p.after}`);
      },
    ));
  });
});

describe('whyLine', () => {
  it('keeps the first sentence of the explanation', () => {
    expect(whyLine('The aorta leaves the heart. Veins return blood.')).toBe('The aorta leaves the heart.');
    expect(whyLine('  No full stop here  ')).toBe('No full stop here');
    expect(whyLine('Paragraph 5 gives the TLS 1.2 handshake in order. (TLS 1.3 shortens it.)'))
      .toBe('Paragraph 5 gives the TLS 1.2 handshake in order.');
  });
});
