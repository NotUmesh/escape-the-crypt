import type { ReactNode } from 'react';
import { ROOM_PLAY_LABELS } from '@escape-the-crypt/core';

type Props = { readonly onClick: () => void } | { readonly form: string };

export function LockSubmit(props: Props): ReactNode {
  return (
    <button
      className="costume-seal lock-submit"
      {...('form' in props ? { type: 'submit', form: props.form } : { type: 'button', onClick: props.onClick })}
    >
      {ROOM_PLAY_LABELS.submitAnswer}
    </button>
  );
}
