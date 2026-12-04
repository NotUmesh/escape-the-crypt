import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { ENTER_CRYPT_LABEL, FRONT_OF_HOUSE_COPY, LETTER_COPY } from '@escape-the-crypt/core';
import { DESK_TOP_PROPS } from '../art-sets';
import type { DeskTopScene } from '../art-sets';
import { ParchmentTag } from '../costume/ornaments';
import './desk-top.css';

export const DESK_TOP_ART = '/art/desk-top/desktop';
export type DeskTop = DeskTopScene['desktop'];

export function deskArea({ x, y, w, h }: NonNullable<DeskTop['letterPage']>): CSSProperties {
  return { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` };
}

const labels = {
  'notes-book': FRONT_OF_HOUSE_COPY.hub.bringNotes,
  'crypt-stack': FRONT_OF_HOUSE_COPY.hub.shelfTitle,
  'sample-chest': FRONT_OF_HOUSE_COPY.hub.samplesTitle,
};
/**
 * The wax seal in `prop-import-letter.webp`, as fractions of the 1920x1080 scene: the centre and
 * diameter of its red pixels, measured from the image (desk-seal.test.ts checks it stays on them).
 */
export const LETTER_SEAL = { x: 0.677, y: 0.2918, w: 0.0499 };

interface DeskTopProps {
  readonly desktop: DeskTop;
  readonly busy: boolean;
  /** True once the letter has been read: the seal then shows broken. */
  readonly letterRead: boolean;
  readonly onActivate: (prop: typeof DESK_TOP_PROPS[number] | 'crypt-stairs', event: MouseEvent<HTMLButtonElement>) => void;
  readonly onHover: () => void;
}

export function DeskTopMenu({ desktop, busy, letterRead, onActivate, onHover }: DeskTopProps): ReactNode {
  return (
    <nav className="desk-top" aria-label={FRONT_OF_HOUSE_COPY.hub.menuLabel} data-testid="desk-top">
      <img className="desk-top__layer" src={`${DESK_TOP_ART}/background.webp`}
        srcSet={`${DESK_TOP_ART}/background@2x.webp 2x`} alt="" />
      {DESK_TOP_PROPS.map((id, index) => {
        const { hotspot, tag, depth } = desktop.props[id];
        const xs = hotspot.map(([x]) => x);
        const ys = hotspot.map(([, y]) => y);
        const x = Math.min(...xs);
        const y = Math.min(...ys);
        const w = Math.max(...xs) - x;
        const h = Math.max(...ys) - y;
        const points = hotspot.map(([px, py]) => `${100 * (px - x) / w},${100 * (py - y) / h}`).join(' ');
        return (
          <div className="desk-top__prop" key={id} style={{ zIndex: depth, '--bob-shift': `${-index * 1.2}s` } as CSSProperties}>
            <img className="desk-top__layer desk-top__shadow" src={`${DESK_TOP_ART}/prop-${id}-shadow.webp`} alt="" />
            <img className="desk-top__layer desk-top__sprite" src={`${DESK_TOP_ART}/prop-${id}.webp`} alt=""
              style={{ transformOrigin: `${(x + w / 2) * 100}% ${(y + h / 2) * 100}%` }} />
            {/* The glint and the crack ride on a layer with the sprite's own bob and hover lift, so they stay on
                the art's wax seal; nothing is painted over the seal itself. */}
            {id === 'import-letter' ? <div className="desk-top__layer desk-top__sprite desk-top__seal-layer" aria-hidden="true"
              style={{ transformOrigin: `${(x + w / 2) * 100}% ${(y + h / 2) * 100}%` }}>
              <span className={`desk-top__seal${letterRead ? ' desk-top__seal--broken' : ' desk-top__seal--unread'}`}
                data-testid="letter-seal" data-read={letterRead} style={{
                  left: `${100 * LETTER_SEAL.x}%`, top: `${100 * LETTER_SEAL.y}%`, width: `${100 * LETTER_SEAL.w}%`,
                }} />
            </div> : null}
            <button type="button" className="desk-top__target" data-prop={id} aria-haspopup={id === 'notes-book' ? undefined : 'dialog'}
              style={deskArea({ x, y, w, h })} onPointerEnter={onHover} onClick={(event) => onActivate(id, event)}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points={points} /></svg>
              <span className="desk-top__tag" style={{
                left: `${100 * (tag.x - x) / w}%`, top: `${100 * (tag.y - y) / h}%`, rotate: `${tag.rotate}deg`,
              }}><ParchmentTag className="desk-menu__tag">{id === 'import-letter' ? (letterRead ? LETTER_COPY.readTag : LETTER_COPY.unreadTag) : labels[id]}</ParchmentTag></span>
            </button>
          </div>
        );
      })}
      <span className="desk-top__flame" aria-hidden="true"
        style={{ left: `${desktop.candle.x * 100}%`, top: `${desktop.candle.y * 100}%` }} />
      <button type="button" className="desk-top__enter fh-button costume-seal" data-prop="crypt-stairs" aria-disabled={busy || undefined}
        style={{ left: `${desktop.enterCrypt.x * 100}%`, top: `${desktop.enterCrypt.y * 100}%` }}
        onClick={(event) => onActivate('crypt-stairs', event)}>
        <span aria-hidden="true">&#8593; </span>{ENTER_CRYPT_LABEL}
      </button>
    </nav>
  );
}
