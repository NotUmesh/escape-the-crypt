import { useCallback, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import type { Chunk } from '@escape-the-crypt/core';
import { CryptFlow } from '../crypt/crypt-flow';
import type { CryptFlowProps } from '../crypt/crypt-flow';
import type { CryptStartContext } from '../crypt/crypt-start-context';
import { notesStats } from '../dig/notes-stats';
import { notesTextFromChunks } from '../generate/generated-crypt';
import type { GenerateSeams } from '../generate/generate-seams';
import type { IngestFlowProps } from '../ingest/ingest-flow';
import type { NotesStore } from '../ingest/notes-store';
import { FrontOfHouseStart } from './front-of-house-start';
import { AutopsyScroll } from './autopsy-scroll';
import type { FrontOfHouseRoute } from './screen-flow';
import { useShellAnnouncer } from './shell-announcer';
import { navigate } from '../../navigation';

export const AUTOPSY_STACK_HASH = '#crypt-stack';

export interface FrontOfHouseProps {
  readonly route: FrontOfHouseRoute;
  readonly store: NotesStore;
  /** Vite's `BASE_URL`: the links are built from it so a subpath deploy works. */
  readonly baseUrl?: string;
  readonly deskHeadingRef?: Ref<HTMLHeadingElement>;
  /** Test seams, passed straight through. */
  readonly createClient?: IngestFlowProps['createClient'];
  readonly useBinding?: CryptFlowProps['useBinding'];
  readonly generate?: GenerateSeams;
  readonly renderAutopsy?: CryptFlowProps['renderAutopsy'];
}

interface Notes {
  readonly text: string;
  readonly digest: string | undefined;
  readonly stats: ReturnType<typeof notesStats>;
}

/**
 * Everything from the desk to the crypt. It owns the confirmed notes text (which only the Generate
 * button sends, to the worker) and the one announcer for the screens before the crypt. `CryptFlow`
 * owns the run; this hands it the start screens to draw while no run is playing.
 */
export function FrontOfHouse({ route, store, baseUrl = '/', deskHeadingRef, createClient, useBinding, generate, renderAutopsy }: FrontOfHouseProps): ReactNode {
  const [notes, setNotes] = useState<Notes | null>(null);
  const { message, announce } = useShellAnnouncer();
  // The judge access code lives here and nowhere else: not in storage, not in a URL, not in a log.
  const [judgeCode, setJudgeCode] = useState('');
  const judgeCodeRef = useRef(judgeCode);
  judgeCodeRef.current = judgeCode;
  const readJudgeCode = useCallback((): string => judgeCodeRef.current, []);
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const [focusStack, setFocusStack] = useState(() => route === 'home' && globalThis.location.hash === AUTOPSY_STACK_HASH);
  const onAutopsyClosed = useCallback(() => {
    if (route === 'ingest') navigate(`${base}${AUTOPSY_STACK_HASH}`);
    else setFocusStack(true);
  }, [base, route]);
  const onStackFocused = useCallback(() => {
    setFocusStack(false);
    if (globalThis.location.hash === AUTOPSY_STACK_HASH) {
      globalThis.history.replaceState(globalThis.history.state, '', `${globalThis.location.pathname}${globalThis.location.search}`);
    }
  }, []);
  const onConfirmed = useCallback((chunks: readonly Chunk[]): void => {
    const text = notesTextFromChunks(chunks);
    setNotes({ text, digest: chunks[0]?.documentDigest, stats: notesStats(chunks, text) });
  }, []);
  const onNotesGone = useCallback((): void => setNotes(null), []);
  const renderStart = (context: CryptStartContext): ReactNode => (
    <FrontOfHouseStart
      context={context}
      route={route}
      homeHref={base}
      ingestHref={`${base}ingest`}
      deskHeadingRef={deskHeadingRef}
      focusStack={focusStack}
      onStackFocused={onStackFocused}
      store={store}
      createClient={createClient}
      notes={notes === null ? null : { stats: notes.stats }}
      onConfirmed={onConfirmed}
      onNotesGone={onNotesGone}
      message={message}
      announce={announce}
      judgeCode={judgeCode}
      onJudgeCode={setJudgeCode}
    />
  );
  return (
    <CryptFlow
      useBinding={useBinding}
      notesText={notes?.text}
      notesDigest={notes?.digest}
      generate={generate}
      onAnnounce={announce}
      judgeCode={readJudgeCode}
      renderStart={renderStart}
      renderAutopsy={renderAutopsy ?? ((context) => <AutopsyScroll {...context} />)}
      onAutopsyClosed={renderAutopsy === undefined ? onAutopsyClosed : undefined}
      onReturnToDesk={route === 'ingest' ? () => navigate(base) : undefined}
    />
  );
}
