import type { ReactNode } from 'react';
import { RECALL_COPY } from '@escape-the-crypt/core';
import type { SigilState } from '@escape-the-crypt/core';

/**
 * One sigil: its letter, always printed, on a rune stone. A bright sigil has a glow ring; a cracked one
 * has a drawn crack. A short text label says which, so the state never rests on colour. The control's
 * name is its own text: `before` and `after` are read but not shown, so the visible letter and state
 * sit inside the name in the same order ("Sigil H, cracked, from the Rune Tablet, in the tray").
 */
export function SigilGlyph({ sigil, before = '', after = '' }: {
  readonly sigil: SigilState;
  readonly before?: string;
  readonly after?: string;
}): ReactNode {
  const bright = sigil.brightness === 'bright';
  return (
    <span className="recall-sigil" data-brightness={sigil.brightness}>
      <svg className="recall-sigil__stone" viewBox="0 0 40 40" focusable="false" aria-hidden="true">
        {bright ? <circle className="recall-sigil__ring" cx="20" cy="20" r="18" /> : null}
        <rect className="recall-sigil__face" x="7" y="5" width="26" height="30" rx="5" />
        {bright ? null : <path className="recall-sigil__crack" d="M33 9 L28 13 L31 17 L27 21" />}
      </svg>
      {before === '' ? null : <span className="visually-hidden">{before}</span>}
      {/* The hidden comma and tail sit inside the visible spans, so the name reads with no stray spaces. */}
      <span className="recall-sigil__letter">{sigil.letter}<span className="visually-hidden">, </span></span>
      <span className="recall-sigil__state">{bright ? RECALL_COPY.bright : RECALL_COPY.cracked}
        {after === '' ? null : <span className="visually-hidden">{after}</span>}</span>
    </span>
  );
}

/** The part of a sigil's name after "Sigil H, cracked". */
export function nameAfterState(name: string, sigil: SigilState): string {
  return name.slice(`Sigil ${sigil.letter}, ${sigil.brightness}`.length);
}
