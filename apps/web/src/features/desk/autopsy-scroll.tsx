import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AUTOPSY_SCROLL_COPY as copy, ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import { DESK_TOP_PROPS, assetExists, useArtSet } from '../art-sets';
import { getLoadedDesk } from '../art-sets/load-art-set';
import { AutopsyView } from '../crypt/autopsy-view';
import type { AutopsyViewProps } from '../crypt/autopsy-view';
import { useOptionalSound, useSceneAmbience } from '../sound';
import { DESK_TOP_ART, deskArea } from './desk-top';
import './autopsy-scroll.css';

const PAPER = '/art/parchment';
const FILES = {
  dawn: `${DESK_TOP_ART}/background-dawn.webp`,
  top: `${PAPER}/scroll-top.webp`,
  sheet: `${PAPER}/sheet-tile.webp`,
  bottom: `${PAPER}/scroll-bottom.webp`,
  rolled: `${PAPER}/scroll-rolled.webp`,
};

function useScrollArt() {
  const [available, setAvailable] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    let active = true;
    void Promise.all(Object.values(FILES).map(async (url) => await assetExists(url) ? url : null)).then((files) => {
      if (active) setAvailable(new Set(files.filter((file) => file !== null)));
    });
    return () => { active = false; };
  }, []);
  return available;
}

export function TiedScroll({ src }: { readonly src?: string }): ReactNode {
  return src === undefined ? <span className="autopsy-tie" aria-hidden="true" />
    : <img alt="" className="autopsy-tie-image" src={src} />;
}

/**
 * The desk's props as the hub draws them (same 1920x1080 frame, same layers), dimmed under the
 * Autopsy: drawn for sight only, with no controls.
 */
function DimmedProps(): ReactNode {
  return (
    <div className="autopsy-desk__props" aria-hidden="true">
      {DESK_TOP_PROPS.map((id) => (
        <span key={id} className="autopsy-desk__prop" data-prop={id}>
          <img className="autopsy-desk__layer" alt="" draggable={false} src={`${DESK_TOP_ART}/prop-${id}-shadow.webp`} />
          <img className="autopsy-desk__layer" alt="" draggable={false} src={`${DESK_TOP_ART}/prop-${id}.webp`} />
        </span>
      ))}
    </div>
  );
}
interface Props extends AutopsyViewProps {
  readonly onRollUp?: () => void;
  readonly onReplay?: () => void;
  readonly rolling?: boolean;
  readonly saved?: boolean;
  readonly exportAction?: ReactNode;
}

export function AutopsyScroll({ onRollUp, onReplay, rolling = false, saved = false, exportAction, ...view }: Props): ReactNode {
  const top = (useArtSet('desk-top') ?? getLoadedDesk())?.desktop;
  const art = useScrollArt();
  const sound = useOptionalSound();
  const play = sound?.play;
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroll.current?.focus();
    play?.('scroll-unroll');
  }, [play]);
  useSceneAmbience(saved ? 'amb-dawn' : null, true);
  useEffect(() => {
    if (onRollUp === undefined) return;
    const handle = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      onRollUp();
    };
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
  }, [onRollUp]);

  const dawn = art.has(FILES.dawn) ? FILES.dawn : undefined;
  const background = dawn ?? (top === undefined ? '/art/desk/desktop/background.webp' : `${DESK_TOP_ART}/background.webp`);
  const area = top?.scrollArea;
  const drop = top?.stackDrop;
  const rod = (url: string, position: 'top' | 'bottom') => (
    <div className={`autopsy-scroll__rod autopsy-scroll__rod--${position}`} aria-hidden="true">
      {art.has(url) && <img alt="" src={url} />}
    </div>
  );
  return (
    <div className={`autopsy-desk${saved ? ' autopsy-desk--saved' : ' autopsy-desk--live'}`} data-rolling={rolling} data-dawn={dawn !== undefined}
      style={{ '--autopsy-desk-art': `url("${background}")`, '--drop-x': `${(drop?.x ?? 0.83) * 100}%`,
        '--drop-y': `${(drop?.y ?? 0.65) * 100}%` } as CSSProperties}>
      {!saved && top !== undefined && <DimmedProps />}
      <div className="autopsy-scroll" style={saved || area === undefined ? undefined : deskArea(area)}
        data-testid="autopsy-scroll">
        {rod(FILES.top, 'top')}
        <div ref={scroll} className="autopsy-scroll__body" role="region" aria-label={ROOM_PLAY_LABELS.autopsyHeading}
          tabIndex={0} inert={rolling}
          style={art.has(FILES.sheet) ? { backgroundImage: `url("${FILES.sheet}")` } : undefined}>
          <AutopsyView {...view} watch={!saved} actions={<div className="autopsy-scroll__actions">
            {onRollUp && <button className="costume-seal" type="button" onClick={onRollUp}>{copy.roll}</button>}
            {onReplay && <button className="costume-plaque" type="button" onClick={onReplay}>{ROOM_PLAY_LABELS.playAgain}</button>}
            {exportAction}
          </div>} />
        </div>
        {rod(FILES.bottom, 'bottom')}
      </div>
      {rolling && <div className="autopsy-desk__drop" aria-hidden="true">
        <TiedScroll src={art.has(FILES.rolled) ? FILES.rolled : undefined} />
      </div>}
    </div>
  );
}
