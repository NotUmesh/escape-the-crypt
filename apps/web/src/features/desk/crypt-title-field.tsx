import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { TITLE_MAX, saveTitle } from './crypt-titles';

/** Renames a crypt made from notes. Saved on this device; an empty title goes back to the default. */
export function CryptTitleField({ manifestId, title, onSaved, announce }: {
  readonly manifestId: string;
  readonly title: string;
  readonly onSaved: () => void;
  readonly announce?: (message: string) => void;
}): ReactNode {
  const copy = FRONT_OF_HOUSE_COPY.book;
  const id = useId();
  const [draft, setDraft] = useState(title);
  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!saveTitle(manifestId, draft)) return;
    onSaved();
    announce?.(copy.titleSaved);
  }
  return (
    <form className="crypt-title-field" onSubmit={submit}>
      <label htmlFor={id}>{copy.titleLabel}</label>
      <input id={id} type="text" value={draft} maxLength={TITLE_MAX} autoComplete="off"
        onChange={(event) => setDraft(event.target.value)} />
      <button type="submit" className="fh-button">{copy.titleSave}</button>
    </form>
  );
}
