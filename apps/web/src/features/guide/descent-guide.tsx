import type { ReactNode } from 'react';
import type { LockType } from '@escape-the-crypt/core';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { ModalSheet } from './modal-sheet';
import { StationsGuide } from './stations-guide';

export interface DescentGuideProps {
  readonly cardLine: string;
  readonly usedTypes: readonly LockType[];
  readonly onBegin: () => void;
  readonly onBack: () => void;
}

/** The guide before a descent. "Begin" starts the clips; "Back to the desk" leaves nothing changed. */
export function DescentGuide({ cardLine, usedTypes, onBegin, onBack }: DescentGuideProps): ReactNode {
  return (
    <ModalSheet label={FRONT_OF_HOUSE_COPY.descent.label}>
      <StationsGuide mode="before-descent" cardLine={cardLine} usedTypes={usedTypes} onBegin={onBegin} onBack={onBack} />
    </ModalSheet>
  );
}
