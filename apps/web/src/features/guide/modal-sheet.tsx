import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import './modal-sheet.css';

export interface ModalSheetProps {
  readonly label: string;
  readonly children: ReactNode;
  /** Escape calls this. Without it Escape does nothing, so a step cannot be skipped by accident. */
  readonly onEscape?: () => void;
}

/** A native modal dialog. It sits in the top layer, traps focus, and returns it to the opener. */
export function ModalSheet({ label, children, onEscape }: ModalSheetProps): ReactNode {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (node !== null && !node.open) node.showModal();
    return () => {
      node?.close();
      if (opener?.isConnected === true) opener.focus();
    };
  }, []);
  return (
    <dialog ref={dialog} className="modal-sheet" aria-label={label}
      onCancel={(event) => { event.preventDefault(); onEscape?.(); }}>
      {children}
    </dialog>
  );
}
