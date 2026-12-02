import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { IMPORT_COPY, ROOM_SHELL_COPY as copy, STATIONS_GUIDE_COPY } from '@escape-the-crypt/core';
import { ModalSheet } from '../guide/modal-sheet';
import { StationsGuide } from '../guide/stations-guide';
import { ImportCrypt } from '../desk/import-crypt';
import type { ImportDeps } from '../../state/storage/import-crypt';
import { useOptionalSound } from '../sound';
import { HAUNT_COPY } from './haunt-copy';
import { drawnGhosts } from './drawn-ghosts';
import type { RoomBinding } from '../../state/room-binding';
import './play-menu.css';

export type RunSaveStatus = 'pending' | 'saved' | 'failed';

export function RunPlayMenu({ binding, onReturn, importDeps, announce }: {
  readonly binding: RoomBinding;
  readonly onReturn: () => void;
  /** Where "Import a crypt" writes. Without it the Menu offers no import. */
  readonly importDeps?: ImportDeps;
  readonly announce?: (message: string) => void;
}): ReactNode {
  const [sheet, setSheet] = useState<'guide' | 'import' | null>(null);
  const { state, assets } = binding;
  const titles = state === null ? [] : [...new Set(drawnGhosts(state).map(({ conceptId }) => conceptId))]
    .map((id) => ({ id, title: assets?.content.concepts[id]?.title ?? id }));
  return <>
    <PlayMenu status={binding.saveStatus ?? (binding.saveFailed ? 'failed' : 'pending')} onReturn={onReturn} returning={titles}
      onGuide={() => setSheet('guide')} onImport={importDeps === undefined ? undefined : () => setSheet('import')} />
    {sheet === 'guide' ? <ModalSheet label={STATIONS_GUIDE_COPY.heading} onEscape={() => setSheet(null)}>
      <StationsGuide mode="menu" />
      <div className="play-menu__sheet-actions"><button type="button" className="fh-button" onClick={() => setSheet(null)}>{STATIONS_GUIDE_COPY.close}</button></div>
    </ModalSheet> : null}
    {sheet === 'import' && importDeps !== undefined ? <ModalSheet label={IMPORT_COPY.button} onEscape={() => setSheet(null)}>
      <div className="play-menu__sheet-body">
        <h2 tabIndex={-1} ref={(node) => node?.focus()}>{IMPORT_COPY.button}</h2>
        <ImportCrypt deps={importDeps} onImported={() => undefined} announce={announce ?? (() => undefined)} inDeskPanel />
        <button type="button" className="fh-button" onClick={() => setSheet(null)}>{STATIONS_GUIDE_COPY.close}</button>
      </div>
    </ModalSheet> : null}
  </>;
}

export function PlayMenu({ status, onReturn, returning = [], onGuide, onImport }: {
  readonly status?: RunSaveStatus;
  readonly onReturn?: () => void;
  readonly onGuide?: () => void;
  readonly onImport?: () => void;
  readonly returning?: readonly { readonly id: string; readonly title: string }[];
}): ReactNode {
  const sound = useOptionalSound();
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  // Close the Menu and put focus back on its button first, so the sheet hands focus back there.
  const choose = (action: () => void): void => {
    setOpen(false);
    trigger.current?.focus();
    action();
  };
  return (
    <div className="play-menu" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={(event) => {
      if (event.key !== 'Escape' || !open) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    }}>
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={id}
        onClick={() => { sound?.play('ui-press'); setOpen(!open); }}>{copy.menu}</button>
      <div id={id} className="play-menu__panel costume-stone" hidden={!open}>
        {status === undefined ? null : <p>{copy.save[status]}</p>}
        {returning.length > 0 && <ul aria-label={HAUNT_COPY.menu}>{returning.map(({ id, title }) => <li key={id}>{title}</li>)}</ul>}
        {onReturn === undefined ? null : <button type="button" onClick={onReturn}>{copy.returnToDesk}</button>}
        {onGuide === undefined ? null : <button type="button" onClick={() => choose(onGuide)}>{STATIONS_GUIDE_COPY.menuButton}</button>}
        {onImport === undefined ? null : <button type="button" onClick={() => choose(onImport)}>{IMPORT_COPY.button}</button>}
        {sound === null ? null : <button type="button" aria-pressed={sound.enabled} onClick={() => sound.setEnabled(!sound.enabled)}>
          {copy.sound}: {sound.enabled ? copy.on : copy.off}
        </button>}
      </div>
    </div>
  );
}
