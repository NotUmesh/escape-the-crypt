import { useId, type ReactNode } from 'react';
import { ENTER_CRYPT_LABEL, RUN_SETUP_COPY, SAMPLE_CRYPT_LABEL, SAMPLE_LENGTHS, isSampleId, sampleScrollTag } from '@escape-the-crypt/core';
import type { SampleEntry } from './shelf-entry';
import { ParchmentTag } from '../costume/ornaments';
import type { DeskTop } from './desk-top';

export interface SampleShelfProps {
  readonly samples: readonly SampleEntry[];
  readonly onPlay: (id: string) => void;
  readonly scrolls?: DeskTop['sampleScrolls'];
}

/**
 * Where each scroll lies in the open chest, as fractions of the chest picture. Staggered left, right,
 * left so three scrolls fill the chest's width. Each is 35% of the chest wide (see desk-top.css):
 * the columns are 37% apart and the two left scrolls 34% of the height apart, so none touch. `scene.json` still decides whether the illustrated chest is used and how
 * each scroll is turned.
 */
export const SAMPLE_SCROLL_SLOTS = [
  { x: 0.315, y: 0.36 },
  { x: 0.685, y: 0.53 },
  { x: 0.315, y: 0.7 },
] as const;

/**
 * The sample crypts, one button each. Each is named "Enter the crypt: <title> Sample crypt" and
 * described by its length. On the illustrated chest the scroll shows one tag only, "<title> ·
 * <length>"; the name and description stay for screen readers. Nothing here says "Human-reviewed":
 * that label is only for samples a person has reviewed, and none is marked so.
 */
export function SampleShelf({ samples, onPlay, scrolls }: SampleShelfProps): ReactNode {
  const prefix = useId();
  if (samples.length === 0) return null;
  return (
    <ul className={`sample-shelf${scrolls ? ' sample-shelf--illustrated' : ''}`} data-testid="sample-shelf">
      {samples.map((sample, index) => {
        const scroll = scrolls?.[index];
        const slot = SAMPLE_SCROLL_SLOTS[index];
        const length = isSampleId(sample.id) ? RUN_SETUP_COPY.lengths[SAMPLE_LENGTHS[sample.id]] : undefined;
        const descriptionId = length === undefined ? undefined : `${prefix}-${sample.id}`;
        const illustrated = scroll !== undefined && slot !== undefined;
        const description = length === undefined ? null
          : <span id={descriptionId} aria-hidden="true" className={illustrated ? 'sample-shelf__hidden' : undefined}>{` · ${length.label} (${length.detail})`}</span>;
        return (
          <li key={sample.id} style={illustrated ? {
            left: `${slot.x * 100}%`, top: `${slot.y * 100}%`, rotate: `${scroll.rotate}deg`,
          } : undefined}>
            <button type="button" className="fh-button sample-shelf__button" aria-describedby={descriptionId} onClick={() => onPlay(sample.id)}>
              {illustrated ? <>
                <span className="sample-shelf__hidden">{`${ENTER_CRYPT_LABEL}: ${sample.title} ${SAMPLE_CRYPT_LABEL}`}</span>
                <span className="sample-shelf__tag" aria-hidden="true">
                  {length === undefined ? sample.title : sampleScrollTag(sample.title, length.label)}
                </span>
                {description}
              </> : <>
                <span>{`${ENTER_CRYPT_LABEL}: ${sample.title}`}</span>
                <ParchmentTag className="sample-shelf__label">{SAMPLE_CRYPT_LABEL}{description}</ParchmentTag>
              </>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
