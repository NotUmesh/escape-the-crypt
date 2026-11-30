import { useState } from 'react';
import { LANDING_COPY } from '@escape-the-crypt/core';
import './desktop-notice.css';

const copy = LANDING_COPY.desktopNotice;

export function DesktopNotice(): React.JSX.Element {
  const [message, setMessage] = useState('');
  async function copyLink(): Promise<void> {
    setMessage('');
    try {
      await navigator.clipboard.writeText(copy.site);
      setMessage(copy.copied);
    } catch {
      setMessage(copy.copyFailed);
    }
  }
  return (
    <main className="desktop-notice">
      <section className="costume-paper desktop-notice__paper" aria-labelledby="desktop-notice-title">
        <h1 id="desktop-notice-title">{copy.heading}</h1>
        <p>{copy.detail}</p>
        <a href={copy.site}>{copy.site}</a>
        <button type="button" onClick={() => void copyLink()}>{copy.copy}</button>
        <p role="status">{message}</p>
      </section>
    </main>
  );
}
