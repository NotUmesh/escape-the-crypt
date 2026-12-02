import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ROOM_SHELL_COPY as copy } from '@escape-the-crypt/core';
import { useOptionalSound } from '../sound';
import { HAUNT_COPY } from './haunt-copy';
import { drawnGhosts } from './drawn-ghosts';
import type { RoomBinding } from '../../state/room-binding';
import './play-menu.css';

export type RunSaveStatus = 'pending' | 'saved' | 'failed';

export function RunPlayMenu({ binding, onReturn }: { readonly binding: RoomBinding; readonly onReturn: () => void }): ReactNode {
  const { state, assets } = binding;
  const titles = state === null ? [] : [...new Set(drawnGhosts(state).map(({ conceptId }) => conceptId))]
    .map((id) => ({ id, title: assets?.content.concepts[id]?.title ?? id }));
  return <PlayMenu status={binding.saveStatus ?? (binding.saveFailed ? 'failed' : 'pending')} onReturn={onReturn} returning={titles} />;
}

export function PlayMenu({ status, onReturn, returning = [] }: {
  readonly status: RunSaveStatus;
  readonly onReturn: () => void;
  readonly returning?: readonly { readonly id: string; readonly title: string }[];
}): ReactNode {
  const sound = useOptionalSound();
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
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
        <p>{copy.save[status]}</p>
        {returning.length > 0 && <ul aria-label={HAUNT_COPY.menu}>{returning.map(({ id, title }) => <li key={id}>{title}</li>)}</ul>}
        <button type="button" onClick={onReturn}>{copy.returnToDesk}</button>
        {sound === null ? null : <button type="button" aria-pressed={sound.enabled} onClick={() => sound.setEnabled(!sound.enabled)}>
          {copy.sound}: {sound.enabled ? copy.on : copy.off}
        </button>}
      </div>
    </div>
  );
}
