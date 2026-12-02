import { useCallback, useEffect, useRef, useState } from 'react';
import { AUTOPSY_STACK_HASH, FrontOfHouse } from './features/desk/front-of-house';
import type { FrontOfHouseProps } from './features/desk/front-of-house';
import { createIdbStore } from './features/ingest/notes-store-idb';
import { createMemoryStore } from './features/ingest/notes-store-memory';
import { createSessionStore } from './features/ingest/notes-store';
import type { NotesStore } from './features/ingest/notes-store';
import { rememberDeskReached, shouldPlayIntro } from './features/title/intro-seen';
import { TitleScreen } from './features/title/title-screen';
import { SoundProvider } from './features/sound';
import { routeFor } from './routes';
import './styles/app.css';

// Saved on this device when IndexedDB works; kept for the session when it does not.
const store = createSessionStore(createIdbStore(globalThis.indexedDB), createMemoryStore());

export interface IngestScreenProps {
  readonly store: NotesStore;
  /** Test seams, passed straight through. */
  readonly createClient?: FrontOfHouseProps['createClient'];
  readonly useBinding?: FrontOfHouseProps['useBinding'];
  readonly generate?: FrontOfHouseProps['generate'];
}

/**
 * The open book: bring notes, confirm them, then choose the sample crypt or Generate. The confirmed
 * notes text goes only to the worker, and only after the learner presses Generate. Nothing about the
 * run is kept for a reload except what the saved-crypt storage already holds.
 */
export function IngestScreen({ store: notesStore, createClient, useBinding, generate }: IngestScreenProps): React.JSX.Element {
  return <FrontOfHouse route="ingest" store={notesStore} createClient={createClient} useBinding={useBinding} generate={generate} />;
}

/** `/` opens the title on every page load, then the desk; returning to the desk inside a session skips it. `/ingest` opens the book directly. */
export function App(): React.JSX.Element {
  const baseUrl = import.meta.env.BASE_URL;
  const route = routeFor(globalThis.location.pathname, baseUrl);
  const [intro, setIntro] = useState(() => route === 'home' && globalThis.location.hash !== AUTOPSY_STACK_HASH && shouldPlayIntro());
  const [arriving, setArriving] = useState(false);
  const focusDesk = useRef(false);
  const finishIntro = useCallback((fade = false) => {
    rememberDeskReached();
    focusDesk.current = true;
    setArriving(fade);
    setIntro(false);
  }, []);
  const deskHeadingRef = useCallback((heading: HTMLHeadingElement | null) => {
    if (heading === null || !focusDesk.current) return;
    heading.focus();
    focusDesk.current = false;
  }, []);
  useEffect(() => {
    // A deep link takes visitors past the intro, including when they go back to the desk.
    if (route === 'ingest') rememberDeskReached();
  }, [route]);
  return (
    <SoundProvider baseUrl={baseUrl}>
      {intro
        ? <TitleScreen baseUrl={baseUrl} onDone={finishIntro} />
        : <div className={arriving ? 'desk-arrival' : undefined}>
            <FrontOfHouse route={route} store={store} baseUrl={baseUrl} deskHeadingRef={deskHeadingRef} />
          </div>}
    </SoundProvider>
  );
}
