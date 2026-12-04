import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, ReactNode, Ref } from 'react';
import { FRONT_OF_HOUSE_COPY, IMPORT_COPY, LANDING_COPY, STATIONS_GUIDE_COPY } from '@escape-the-crypt/core';
import { useArtSet } from '../art-sets';
import { navigate } from '../../navigation';
import { getLoadedDesk, loadArtSet } from '../art-sets/load-art-set';
import { LETTER_READ_KEY, readFlag, writeFlag } from '../guide/guide-prefs';
import { LetterSpread } from '../guide/letter-spread';
import { ModalSheet } from '../guide/modal-sheet';
import { StationsGuide } from '../guide/stations-guide';
import { PlayMenu } from '../crypt/play-menu';
import { useOptionalSound, useSceneAmbience } from '../sound';
import { BookStack } from './book-stack';
import { CryptTitleField } from './crypt-title-field';
import { StatusIcon } from './book-spine';
import { DeskMenu } from './desk-menu';
import type { DeskPanel } from './desk-menu';
import type { DeskProp } from './desk-props';
import { DeskScene } from './desk-scene';
import { DESK_TOP_ART, DeskTopMenu } from './desk-top';
import type { Size } from './desk-scene-layout';
import { SampleShelf } from './sample-shelf';
import { bookLabel, shelfKey } from './shelf-entry';
import type { SampleEntry, ShelfEntry } from './shelf-entry';
import './desk-hub.css';

export interface DeskHubProps {
  /** Saved crypts, newest first. */
  readonly shelf: readonly ShelfEntry[];
  readonly samples: readonly SampleEntry[];
  readonly bringHref: string;
  /** `fromTop` is true when the top-down desk is showing, so the descent can start with its camera move. */
  readonly onPlaySample: (id: string, fromTop: boolean) => void;
  /** Null means the saved run was handed to the game. */
  readonly onEnter?: (fromTop: boolean) => Promise<{ readonly panel: 'shelf' | 'samples'; readonly notice?: string } | null>;
  /** `focusShelf` puts focus on the Your crypts heading, for when a book goes away. */
  readonly renderBookActions?: (entry: ShelfEntry, focusShelf: () => void) => ReactNode;
  readonly importSlot?: ReactNode;
  /** Select the book just imported when the player opens the shelf. */
  readonly selectKey?: string;
  readonly announcer?: ReactNode;
  readonly viewport?: Size;
  readonly headingRef?: Ref<HTMLHeadingElement>;
  readonly focusStack?: boolean;
  readonly onStackFocused?: () => void;
}

export function DeskHub({ shelf, samples, bringHref, onPlaySample, onEnter, renderBookActions, importSlot, selectKey, announcer, viewport, headingRef, focusStack, onStackFocused }: DeskHubProps): ReactNode {
  const copy = FRONT_OF_HOUSE_COPY.hub;
  const top = useArtSet('desk-top') ?? getLoadedDesk();
  // The plain fallback menu shows only once the desk-top art has failed to load, never while it loads.
  const [deskSettled, setDeskSettled] = useState(() => getLoadedDesk() !== null);
  useEffect(() => {
    const settle = (): void => setDeskSettled(true);
    void loadArtSet('desk-top').then(settle, settle);
  }, []);
  const sound = useOptionalSound();
  useSceneAmbience('amb-desk');
  const [pick, setPick] = useState<{ key: string; importKey: string | undefined } | null>(null);
  const picked = pick?.importKey === selectKey ? pick?.key ?? selectKey : selectKey;
  const [panel, setPanel] = useState<DeskPanel | null>(null);
  const [hovered, setHovered] = useState<DeskProp | null>(null);
  const [focused, setFocused] = useState<DeskProp | null>(null);
  const [busy, setBusy] = useState(false);
  const [letterRead, setLetterRead] = useState(() => readFlag(LETTER_READ_KEY));
  const [entryNotice, setEntryNotice] = useState<string | undefined>();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const hub = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const selected = shelf.find((entry) => shelfKey(entry) === picked) ?? shelf[0];
  // Bumped when a crypt is renamed, so the spine and the card read the new title.
  const [, setTitlesSaved] = useState(0);
  const label = selected === undefined ? null : bookLabel(selected, shelf);
  const panelTitle = panel === 'shelf' ? copy.shelfTitle : panel === 'samples' ? copy.samplesTitle : IMPORT_COPY.button;
  const ownDialog = panel === 'letter' || panel === 'guide';
  const legacyInUse = focused !== null || ((panel !== null || busy) && opener.current?.matches('.desk-menu__prop'));
  const desktop = !legacyInUse
    ? top?.desktop : undefined;
  const letter = panel === 'letter' ? desktop?.letterPage : undefined;
  const scrolls = panel === 'samples' && samples.length === 3 ? desktop?.sampleScrolls : undefined;
  const panelArt = scrolls ? 'chest-open' : null;

  useLayoutEffect(() => {
    if (!focusStack) return;
    const stack = hub.current?.querySelector<HTMLButtonElement>('[data-prop="crypt-stack"]');
    stack?.focus();
    if (stack !== undefined && stack !== null) onStackFocused?.();
  }, [focusStack, onStackFocused]);

  useLayoutEffect(() => {
    if (panel === null || panel === 'letter' || panel === 'guide') return;
    if (dialog.current?.open === false) dialog.current.showModal();
    heading.current?.focus();
  }, [panel]);

  function close(): void {
    dialog.current?.close();
    setPanel(null);
    opener.current?.focus();
  }
  function foldLetter(): void {
    setLetterRead(true);
    writeFlag(LETTER_READ_KEY, true);
    close();
  }
  /** Opens a panel from the Menu; focus returns to the Menu button when it closes. */
  function openFromMenu(next: DeskPanel): void {
    opener.current = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
    setEntryNotice(undefined);
    setPanel(next);
  }

  function activate(prop: DeskProp, event: MouseEvent<HTMLButtonElement>): void {
    if (busy) return;
    opener.current = event.currentTarget;
    setEntryNotice(undefined);
    if (prop === 'notes-book') {
      sound?.play('book-open');
      navigate(bringHref);
      return;
    }
    if (prop !== 'crypt-stairs') {
      sound?.play(prop === 'sample-chest' ? 'chest-open' : prop === 'import-letter' ? 'letter-open' : 'book-open');
      setPanel(prop === 'crypt-stack' ? 'shelf' : prop === 'sample-chest' ? 'samples' : 'letter');
      return;
    }
    if (onEnter === undefined) {
      sound?.play('chest-open');
      setPanel('samples');
      return;
    }
    setBusy(true);
    void onEnter(desktop !== undefined).then((result) => {
      if (result !== null) {
        if (result.panel === 'samples') sound?.play('chest-open');
        setEntryNotice(result.notice);
        setPanel(result.panel);
      }
    }, () => {
      setEntryNotice(copy.resumeLookupFailed);
      setPanel('samples');
    }).finally(() => setBusy(false));
  }

  return (
    <DeskScene variant="hub" viewport={viewport} litProps={panel === null ? [hovered, focused] : undefined}>
      {(_placement, stage) => <main ref={hub} className={`desk-hub${desktop ? ' desk-hub--top' : ''}`}>
        <header className="fh-panel desk-hub__intro">
          <h1 className="fh-title" ref={headingRef} tabIndex={-1}>{copy.title}</h1>
          <p>{copy.lede}</p>
        </header>
        {desktop ? <DeskTopMenu desktop={desktop} busy={busy} letterRead={letterRead} onActivate={activate} onHover={() => sound?.play('ui-hover')} />
          : <DeskMenu placement={null} stage={stage} hidden={!deskSettled} bringHref={bringHref} busy={busy} letterRead={letterRead}
              onActivate={activate} onHover={(prop) => { setHovered(prop); if (prop !== null) sound?.play('ui-hover'); }}
              onFocus={setFocused} />}
        <div className="desk-hub__menu">
          <PlayMenu onGuide={() => openFromMenu('guide')} onImport={() => openFromMenu('import')} />
        </div>
        {panel === 'letter' ? <LetterSpread artUrl={letter ? `${DESK_TOP_ART}/letter-open.webp` : undefined} onFold={foldLetter} /> : null}
        {panel === 'guide' ? <ModalSheet label={STATIONS_GUIDE_COPY.heading} onEscape={close}>
          <StationsGuide mode="menu" />
          <div className="desk-hub__sheet-actions"><button type="button" className="fh-button" onClick={close}>{STATIONS_GUIDE_COPY.close}</button></div>
        </ModalSheet> : null}
        {panel === null || ownDialog ? announcer : (
          <dialog ref={dialog} className={`desk-hub__dialog fh-panel fh-panel--paper${panelArt ? ' desk-hub__dialog--illustrated' : ''}`}
            style={panelArt ? { '--desk-open-art': `url("${DESK_TOP_ART}/${panelArt}.webp")` } as CSSProperties : undefined}
            aria-labelledby={titleId}
            aria-describedby={entryNotice === undefined ? undefined : `${titleId}-notice`}
            onCancel={(event) => { event.preventDefault(); close(); }}>
            <header className="desk-hub__dialog-header">
              <h2 className="fh-title" id={titleId} ref={heading} tabIndex={-1}>{panelTitle}</h2>
              <button type="button" className="fh-button" onClick={close}>{FRONT_OF_HOUSE_COPY.bring.back}</button>
            </header>
            {announcer}
            {entryNotice === undefined ? null : <p id={`${titleId}-notice`}>{entryNotice}</p>}
            {panel === 'samples' ? <>
              {desktop && <p className="desk-hub__sample-caption costume-tag">{LANDING_COPY.sampleChest}</p>}
              <SampleShelf samples={samples} onPlay={(id) => onPlaySample(id, desktop !== undefined)} scrolls={scrolls} />
            </> : null}
            {panel === 'import' ? <div className="desk-hub__panel">
              {importSlot}
              {selectKey === undefined ? null : (
                <button type="button" className="fh-button" onClick={() => setPanel('shelf')}>{copy.shelfTitle}</button>
              )}
            </div> : null}
            {panel === 'shelf' ? <div className="desk-hub__panel">
              <p className="fh-note">{copy.shelfNote}</p>
              <button type="button" className="fh-button desk-hub__import-plaque" onClick={() => setPanel('import')}>{IMPORT_COPY.button}</button>
              {shelf.length === 0 ? <p data-testid="shelf-empty">{copy.shelfEmpty}</p> : (
                <BookStack entries={shelf} selectedKey={selected === undefined ? null : shelfKey(selected)}
                  onSelect={(key) => setPick({ key, importKey: selectKey })} />
              )}
              {selected === undefined || label === null ? null : (
                <section className="desk-hub__card" aria-labelledby="desk-hub-card" data-testid="book-card">
                  <h3 className="desk-hub__card-title" id="desk-hub-card">{`${label.title} · ${label.meta}`}</h3>
                  <p className="desk-hub__card-status">
                    <StatusIcon status={selected.status} />
                    {label.status}
                    {label.reviewDue === null ? null : ` · ${label.reviewDue}`}
                  </p>
                  {selected.source === 'generated' ? <CryptTitleField key={shelfKey(selected)} manifestId={selected.manifestId}
                    title={label.title} onSaved={() => setTitlesSaved((n) => n + 1)} /> : null}
                  {renderBookActions?.(selected, () => heading.current?.focus())}
                </section>
              )}
            </div> : null}
          </dialog>
        )}
      </main>}
    </DeskScene>
  );
}
