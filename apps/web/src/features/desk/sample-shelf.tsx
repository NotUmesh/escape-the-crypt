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
 * The sample crypts, one button each. They carry the "Sample crypt" label and nothing about review:
 * the "Human-reviewed" label is only for samples a person has reviewed, and none is marked so here.
 */
export function SampleShelf({ samples, onPlay, scrolls }: SampleShelfProps): ReactNode {
  const prefix = useId();
  if (samples.length === 0) return null;
  return (
    <ul className={`sample-shelf${scrolls ? ' sample-shelf--illustrated' : ''}`} data-testid="sample-shelf">
      {samples.map((sample, index) => {
        const scroll = scrolls?.[index];
        const length = isSampleId(sample.id) ? RUN_SETUP_COPY.lengths[SAMPLE_LENGTHS[sample.id]] : undefined;
        const descriptionId = length === undefined ? undefined : `${prefix}-${sample.id}`;
        return (
          <li key={sample.id} style={scroll && {
            left: `${scroll.x * 100}%`, top: `${scroll.y * 100}%`, rotate: `${scroll.rotate}deg`,
          }}>
            <button type="button" className="fh-button sample-shelf__button" aria-describedby={descriptionId} onClick={() => onPlay(sample.id)}>
              <span className={scroll !== undefined && length !== undefined ? 'sample-shelf__name--hidden' : undefined}>{`${ENTER_CRYPT_LABEL}: ${sample.title}`}</span>
              {scroll !== undefined && length !== undefined
                ? <span className="sample-shelf__tag" aria-hidden="true">{sampleScrollTag(sample.title, length.label)}</span> : null}
              <ParchmentTag className="sample-shelf__label">
                {SAMPLE_CRYPT_LABEL}
                {length === undefined ? null : <span id={descriptionId} aria-hidden="true">{` · ${length.label} (${length.detail})`}</span>}
              </ParchmentTag>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
