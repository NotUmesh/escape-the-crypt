import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ROOM_SHELL_COPY as copy } from '@escape-the-crypt/core';
import { useOptionalSound } from '../sound';
import './play-menu.css';

export type RunSaveStatus = 'pending' | 'saved' | 'failed';

export function PlayMenu({ status, onReturn }: { readonly status: RunSaveStatus; readonly onReturn: () => void }): ReactNode {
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
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{copy.menu}</button>
      <div id={id} className="play-menu__panel costume-stone" hidden={!open}>
        <p>{copy.save[status]}</p>
        <button type="button" onClick={onReturn}>{copy.returnToDesk}</button>
        {sound === null ? null : <button type="button" aria-pressed={sound.enabled} onClick={() => sound.setEnabled(!sound.enabled)}>
          {copy.sound}: {sound.enabled ? copy.on : copy.off}
        </button>}
      </div>
    </div>
  );
}
