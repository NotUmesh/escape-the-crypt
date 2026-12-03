import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { cardForSaved, sampleCardFor } from '../guide/crypt-card';
import type { CryptCard } from '../guide/crypt-card';
import { DescentGuide } from '../guide/descent-guide';
import { SKIP_GUIDE_KEY, readFlag } from '../guide/guide-prefs';
import type { Chunk } from '@escape-the-crypt/core';
import type { CryptStartContext } from '../crypt/crypt-start-context';
import { DigScreen } from '../dig/dig-screen';
import { digStagesFromGeneration } from '../dig/job-stages';
import type { NotesStats } from '../dig/notes-stats';
import { IngestFlow } from '../ingest/ingest-flow';
import { useOptionalSound, useSceneAmbience } from '../sound';
import type { IngestFlowProps } from '../ingest/ingest-flow';
import type { NotesStore } from '../ingest/notes-store';
import { ResumeEntry, restoreFailureText } from '../start/resume-entry';
import { FreshCryptEntry } from '../start/fresh-crypt-entry';
import { DeleteCrypt } from './delete-crypt';
import type { BuiltCrypt } from '../../state/room-binding';
import { BookExport } from './book-export';
import { JudgeAccess } from './judge-access';
import { BringNotesScreen } from './bring-notes-screen';
import { DeskHub } from './desk-hub';
import { playableSamples } from './sample-list';
import { SavedAutopsy } from './saved-autopsy';
import { screenFor } from './screen-flow';
import type { FrontOfHouseRoute } from './screen-flow';
import { SettingsSlot } from './settings-slot';
import { ShellAnnouncer } from './shell-announcer';
import { StartActions } from './start-actions';
import { ImportCrypt } from './import-crypt';
import { useShelf } from './use-shelf';
import type { ShelfLoader } from './use-shelf';
import { listShelf } from '../../state/storage/shelf-repository';
import { findResumable } from '../../state/storage/run-repository';
import { restoreRun } from '../../state/storage/restore-run';
import type { ImportedCrypt } from '../../state/storage/import-result';
import type { ShelfEntry } from './shelf-entry';

export interface FrontOfHouseNotes {
  readonly stats: NotesStats;
}

export interface FrontOfHouseStartProps {
  readonly context: CryptStartContext;
  readonly route: FrontOfHouseRoute;
  /** Where the hub is, and where the notes book is. Plain links, so reload and Back work. */
  readonly homeHref: string;
  readonly ingestHref: string;
  readonly deskHeadingRef?: Ref<HTMLHeadingElement>;
  readonly focusStack?: boolean;
  readonly onStackFocused?: () => void;
  readonly store: NotesStore;
  readonly createClient?: IngestFlowProps['createClient'];
  /** Set once the notes are confirmed; null before, and again after the run starts. */
  readonly notes: FrontOfHouseNotes | null;
  readonly onConfirmed: (chunks: readonly Chunk[]) => void;
  /** Called when the notes book goes away (a run started): the host forgets the notes. */
  readonly onNotesGone: () => void;
  /** The one live region's message and its setter. */
  readonly message: string;
  readonly announce: (message: string) => void;
  /** The judge access code, held in memory by the host, and its setter. */
  readonly judgeCode: string;
  readonly onJudgeCode: (code: string) => void;
}

/**
 * The screens before the crypt: the desk, the open book, and the dig. Which one shows is derived by
 * `screenFor` from the generation state; nothing is stored here. The book stays mounted (hidden)
 * during the dig so the notes survive Cancel, and goes away when a run starts. The shell announcer
 * is the only live region while these screens are up.
 */
export function FrontOfHouseStart({
  context,
  route,
  homeHref,
  ingestHref,
  deskHeadingRef,
  focusStack,
  onStackFocused,
  store,
  createClient,
  notes,
  onConfirmed,
  onNotesGone,
  message,
  announce,
  judgeCode,
  onJudgeCode,
}: FrontOfHouseStartProps): ReactNode {
  const screen = screenFor({
    route, generation: context.generation.status, phase: 'not-started', descending: false, awaitingDescent: context.generatedWaiting,
  });
  useSceneAmbience(screen === 'hub' ? null : screen === 'dig' ? 'amb-stairs' : 'amb-desk');
  const play = useOptionalSound()?.play;
  // The shelf reloads when `shelfVersion` changes: after an import, the new book is read from storage.
  const [shelfVersion, setShelfVersion] = useState(0);
  const [importedKey, setImportedKey] = useState<string | undefined>(undefined);
  const factory = context.deps.factory;
  const loader = useMemo<ShelfLoader>(
    () => async () => {
      void shelfVersion;
      const listed = await listShelf(factory);
      return listed.ok ? listed.value : [];
    },
    [factory, shelfVersion],
  );
  const shelf = useShelf(loader);
  const onImported = useCallback((imported: ImportedCrypt): void => {
    setImportedKey(imported.manifestId);
    setShelfVersion((version) => version + 1);
  }, []);
  const samples = useMemo(() => playableSamples(), []);

  // What is said here is stale once a run starts or the learner leaves.
  useEffect(() => {
    return () => {
      announce('');
      onNotesGone();
    };
  }, [announce, onNotesGone]);

  const { deps, onContinue: continueRun, onStartAgain } = context;
  // The guide comes before every descent unless the learner ticked it off. `start` runs on Begin.
  const [pending, setPending] = useState<{ readonly card: CryptCard; readonly start: () => void } | null>(null);
  const guarded = (card: CryptCard | null, start: () => void): void => {
    if (card === null || readFlag(SKIP_GUIDE_KEY)) start();
    else setPending({ card, start });
  };
  const playSample = (id: string | undefined, fromTop: boolean): void =>
    guarded(sampleCardFor(id), () => context.playSample(id, fromTop ? 'desk-top' : undefined));
  const onContinue = (restored: Parameters<typeof continueRun>[0], entrance?: 'desk-top'): void =>
    guarded(cardForSaved(restored.crypt.manifest, restored.crypt.source), () => continueRun(restored, entrance));
  const announcer = <ShellAnnouncer message={message} />;
  const onEnter: NonNullable<React.ComponentProps<typeof DeskHub>['onEnter']> = async (fromTop) => {
    const found = await findResumable(factory);
    if (!found.ok) return { panel: 'samples', notice: FRONT_OF_HOUSE_COPY.hub.resumeLookupFailed };
    if (found.value === null) return { panel: 'samples' };
    const restored = await restoreRun(deps, found.value.runId);
    if (!restored.ok) return { panel: 'shelf', notice: restoreFailureText(restored.error.kind) };
    onContinue(restored.value, fromTop ? 'desk-top' : undefined);
    return null;
  };
  // A generated crypt saved when it was ready but never entered: Continue goes through the guide.
  const startFresh = (crypt: BuiltCrypt): void =>
    guarded(cardForSaved(crypt.manifest, 'generated'), () => onStartAgain(crypt));
  const onDeleted = (focusShelf: () => void): void => {
    setShelfVersion((version) => version + 1);
    focusShelf();
  };
  const renderBookActions = (entry: ShelfEntry, focusShelf: () => void): ReactNode => <>
    {bookPlay(entry)}
    <DeleteCrypt key={`delete-${entry.manifestId}`} factory={factory} manifestId={entry.manifestId}
      onDeleted={() => onDeleted(focusShelf)} announce={announce} />
  </>;
  const bookPlay = (entry: ShelfEntry): ReactNode =>
    entry.runId === null ? (entry.source === 'generated'
      ? <FreshCryptEntry key={entry.manifestId} deps={deps} manifestId={entry.manifestId} onStart={startFresh} announce={announce} />
      : null) : (
      <>
        {entry.status === 'escaped' ? (
          <SavedAutopsy key={entry.runId} runId={entry.runId} deps={deps} announce={announce} onReplay={onStartAgain} />
        ) : <ResumeEntry
          key={entry.runId}
          runId={entry.runId}
          deps={deps}
          onContinue={onContinue}
          onStartAgain={onStartAgain}
          announce={announce}
        />}
        {entry.status !== 'escaped' && <BookExport runId={entry.runId} deps={deps} onStatus={announce} />}
      </>
    );

  return (
    <>
      {screen === 'hub' ? (
        <DeskHub
          headingRef={deskHeadingRef}
          focusStack={focusStack}
          onStackFocused={onStackFocused}
          shelf={shelf}
          samples={samples}
          bringHref={ingestHref}
          onPlaySample={playSample}
          onEnter={onEnter}
          renderBookActions={renderBookActions}
          importSlot={<ImportCrypt deps={deps} onImported={onImported} announce={announce} inDeskPanel />}
          selectKey={importedKey}
          announcer={announcer}
        />
      ) : null}
      {route === 'ingest' ? (
        <BringNotesScreen
          hidden={screen !== 'bring'}
          backHref={homeHref}
          confirmed={notes !== null}
          ingest={(renderPages) => <IngestFlow store={store} createClient={createClient}
            onConfirmed={(record) => { play?.('page-turn'); onConfirmed(record); }}
            onAnnouncement={announce} renderPages={renderPages} />}
          settingsSlot={
            <SettingsSlot
              value={context.choice.value}
              onChange={context.choice.onChange}
              availability={context.choice.availability}
            />
          }
          judgeAccess={
            context.canGenerate ? (
              <JudgeAccess
                code={judgeCode}
                onChange={onJudgeCode}
                denied={context.generation.status === 'failed' && context.generation.kind === 'judge-access-denied'}
              />
            ) : undefined
          }
          actions={
            <StartActions
              onEnter={() => playSample(undefined, false)}
              generation={
                context.canGenerate
                  ? {
                      state: context.generation,
                      onGenerate: context.onGenerate,
                      onCancel: context.onCancelGeneration,
                      onPlaySample: () => context.playSample(),
                    }
                  : undefined
              }
            />
          }
        />
      ) : null}
      {screen === 'dig' && notes !== null ? (
        <DigScreen
          state={context.generation}
          onCancel={context.onCancelGeneration}
          onDescend={context.onDescend}
          notes={notes.stats}
          stages={digStagesFromGeneration(context.generation)}
          announce={announce}
        />
      ) : null}
      {pending === null ? null : (
        <DescentGuide cardLine={pending.card.line} usedTypes={pending.card.types}
          onBegin={() => { const { start } = pending; setPending(null); start(); }} onBack={() => setPending(null)} />
      )}
      {screen === 'hub' ? null : announcer}
    </>
  );
}
