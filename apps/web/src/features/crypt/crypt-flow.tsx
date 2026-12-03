import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { GENERATION_COPY, SAMPLE_CRYPT_LABEL, sampleIdForManifestId } from '@escape-the-crypt/core';
import type { RunSettings } from '@escape-the-crypt/core';
import type { RoomAction } from '../../state/room-actions';
import { usePersistedRoomBinding } from '../../state/persisted-room';
import { RUN_SETTINGS } from '../../state/room-binding';
import type { BuildCrypt, BuiltCrypt, RoomBinding } from '../../state/room-binding';
import { isGenerating } from '../generate/generation-flow';
import { resolveClient, resolveOrigin } from '../generate/generate-seams';
import type { GenerateSeams } from '../generate/generate-seams';
import { useGeneration } from '../generate/use-generation';
import { EMPTY_TRACKER, announceStep } from './announce-step';
import type { AnnounceTracker } from './announce-step';
import { CryptErrorBoundary } from './crypt-error-boundary';
import { ChapterCards } from './chapter-cards';
import { HauntChapter } from './haunt-context';
import { DescentLayer, useDescent } from './crypt-descent';
import { CryptRunView } from './crypt-run-view';
import { useAfterRunSave, useAutopsyRoll } from './autopsy-context';
import type { RenderAutopsy } from './autopsy-context';
import { buildCryptForSample, sampleLengthFor } from './sample-sources';
import type { RenderStart } from './crypt-start-context';
import { RunConflictNotice } from './conflict-notice';
import { useGeneratedNotices } from './use-generated-notices';
import { useEndgameClips } from './use-endgame-clips';
import { useGeneratedStart } from './use-generated-start';
import { LiveRegion } from './live-region';
import { OverlayStatusHost } from './lock-overlay-context';
import { LockAnnounceContext } from './lock-panel-payload';
import { ReadOnlyScreenContainer } from '../start/read-only-screen';
import { SaveBanner } from '../start/save-banner';
import { exportSlotFor } from '../start/export-control';
import { createIdbStore } from '../ingest/notes-store-idb';
import type { RestoreDeps, RestoredRun } from '../../state/storage/restore-run';
import { ResumeEntry } from '../start/resume-entry';
import { StartView } from './start-view';
import { SettingsSlot } from '../desk/settings-slot';
import { useRunChoice } from '../desk/use-run-choice';
import type { SceneLoader } from './use-scene';
import { sampleTitleFor } from '../desk/sample-list';
import { RunPlayMenu } from './play-menu';
import { PlayMenuSlot } from './play-stage';
import './crypt-stage.css';

export interface CryptFlowProps {
  /** Loads each room's Scene_File. Tests inject one. */
  readonly loadSceneImpl?: SceneLoader;
  /** Supplies the binding. Defaults to the real one; tests pass a wrapper around it. */
  readonly useBinding?: (buildCrypt: BuildCrypt) => RoomBinding;
  /** The confirmed notes text for Generate from my notes. Without it the button is hidden. */
  readonly notesText?: string;
  /** Digest of the confirmed notes record, saved with the generated crypt so a restore can find the notes. */
  readonly notesDigest?: string;
  readonly generate?: GenerateSeams;
  /** Reads a message through the host's polite live region. Called with '' to clear it. */
  readonly onAnnounce?: (message: string) => void;
  /** What the read-only screen restores from. Defaults to the browser's IndexedDB. */
  readonly restoreDeps?: RestoreDeps;
  /** Replaces the built-in start view and enables the hosted descent and announcer. */
  readonly renderStart?: RenderStart;
  readonly renderAutopsy?: RenderAutopsy;
  readonly onReturnToDesk?: () => void;
  readonly onAutopsyClosed?: () => void;
  /** Reads the judge access code the host holds in memory. Used only when a job starts. */
  readonly judgeCode?: () => string;
}
function CryptFlowInner({ useBinding = usePersistedRoomBinding, loadSceneImpl, notesText, notesDigest, generate, onAnnounce, restoreDeps, renderStart, renderAutopsy, onReturnToDesk, onAutopsyClosed, judgeCode }: CryptFlowProps): ReactNode {
  const playRef = useRef<BuiltCrypt | null>(null);
  const playedSample = useRef<string | undefined>(undefined);
  const sampleSettings = useRef(() => RUN_SETTINGS);
  const buildCrypt = useCallback<BuildCrypt>(() => {
    if (playRef.current !== null) return { ok: true, value: playRef.current };
    const sample = buildCryptForSample(playedSample.current)();
    return sample.ok ? { ok: true, value: { ...sample.value, settings: sampleSettings.current() } } : sample;
  }, []);
  const binding = useBinding(buildCrypt);
  const afterSave = useAfterRunSave(binding);
  const origin = resolveOrigin(generate);
  const client = useMemo(() => resolveClient(generate, origin, judgeCode), [generate, origin, judgeCode]);
  const generation = useGeneration({
    client,
    intervalMs: generate?.intervalMs,
    maxPolls: generate?.maxPolls,
    newKey: generate?.newKey,
  });
  const canGenerate = origin !== null && notesText !== undefined;
  const choice = useRunChoice(notesText, canGenerate);
  sampleSettings.current = () => choice.settingsFor('sample', sampleLengthFor(playedSample.current));
  const { state, notices, phase } = binding;
  const descent = useDescent(renderStart !== undefined);
  const beginDescent = descent.begin;
  const [autopsyRequested, setAutopsyRequested] = useState(false);
  const [escapeEvidenceDismissed, setEscapeEvidenceDismissed] = useState(false);
  const hasEscapeEvidence = binding.assets !== null && (state?.finalDoor.slots.some((slot) => slot.evidencePanelOpen) ?? false);
  const completeEscape = useEndgameClips(state, binding.eventLog, hasEscapeEvidence, beginDescent);
  const [messages, setMessages] = useState<readonly string[]>([]);
  const [chapterMessages, setChapterMessages] = useState<readonly string[]>([]);
  const [chapterRun, setChapterRun] = useState<string>();
  const finishWrongChapter = useCallback(() => setChapterRun(binding.runId ?? state?.manifestId), [binding.runId, state?.manifestId]);
  const announceChapter = useCallback((message: string): void => setChapterMessages([message]), []);
  const [overlayStatus, setOverlayStatus] = useState<HTMLDivElement | null>(null);
  const announceFromPanel = useCallback((message: string): void => setMessages([message]), []);
  const previous = useRef<AnnounceTracker>(EMPTY_TRACKER);

  const bindingDispatch = binding.dispatch;
  const dispatch = useCallback(
    (action: RoomAction): void => {
      if (action.type === 'playAgain' || action.type === 'returnToStart') {
        setAutopsyRequested(false);
        setEscapeEvidenceDismissed(false);
        // A new run is not a step from the old State, so nothing is announced for it.
        previous.current = EMPTY_TRACKER;
      }
      bindingDispatch(action);
    },
    [bindingDispatch],
  );
  const finishRoll = useCallback(() => {
    onAutopsyClosed?.();
    if (onReturnToDesk === undefined) dispatch({ type: 'returnToStart' });
  }, [dispatch, onAutopsyClosed, onReturnToDesk]);
  const roll = useAutopsyRoll(onAutopsyClosed, finishRoll);
  const leave = onReturnToDesk ?? (() => dispatch({ type: 'returnToStart' }));
  const rollUp = (): void => { if (!roll.rolling) afterSave(binding.saveEscaped, () => roll.start(leave)); };
  useEffect(() => {
    const step = announceStep(previous.current, state, notices, binding.assets?.content.concepts);
    previous.current = step.tracker;
    if (step.messages.length > 0) setMessages(step.messages);
  }, [state, notices, binding.assets]);

  const deps = useMemo<RestoreDeps>(() => {
    if (restoreDeps !== undefined) return restoreDeps;
    const factory = typeof indexedDB === 'undefined' ? undefined : indexedDB;
    return { factory, notesStore: createIdbStore(factory) };
  }, [restoreDeps]);
  const takeOver = binding.takeOver;
  const onTakeOver = useCallback((): void => { void takeOver?.(); }, [takeOver]);

  const startSample = useCallback(
    (sampleId?: string, entrance?: 'desk-top'): void => {
      playRef.current = null;
      playedSample.current = sampleId;
      beginDescent(entrance ?? 'clips', undefined, true);
      dispatch({ type: 'startRun' });
    },
    [dispatch, beginDescent],
  );
  const generationState = generation.state;
  const readyCrypt = generation.crypt;
  const heldNotices = useGeneratedNotices(generationState.status, readyCrypt);
  const startGenerated = useCallback((crypt: BuiltCrypt): void => {
    playRef.current = crypt;
    beginDescent('clips');
    bindingDispatch({ type: 'startRun' });
  }, [bindingDispatch, beginDescent]);
  const generated = useGeneratedStart(generationState, readyCrypt, renderStart !== undefined, startGenerated, deps.factory);
  // The stopped message is read through the host's announcer, not a region here. The progress line is
  // read by the host's dig screen, once, so it is not sent from here as well.
  const generationStatus = generationState.status;
  const hosted = renderStart !== undefined;
  useEffect(() => {
    if (onAnnounce === undefined) return;
    if (generationStatus === 'cancelled') onAnnounce(GENERATION_COPY.cancelled);
    else if (!hosted && (generationStatus === 'starting' || generationStatus === 'polling')) {
      onAnnounce(GENERATION_COPY.progress);
    } else if (hosted && (generationStatus === 'idle' || generationStatus === 'ready')) {
      // Nothing to say, and a message from the notes book must not be cleared.
    } else if (generationStatus !== 'starting' && generationStatus !== 'polling') onAnnounce('');
  }, [generationStatus, onAnnounce, hosted]);
  const restoreBinding = binding.restore;
  const onResume = useCallback(
    (restored: RestoredRun, entrance?: 'desk-top'): void => {
      beginDescent(entrance ?? 'fade');
      restoreBinding?.(restored);
    },
    [restoreBinding, beginDescent],
  );
  // Start again on the same crypt: a generated crypt is rebuilt from its notes, else the sample plays.
  const onStartAgainSaved = useCallback(
    (crypt: BuiltCrypt | null, settings?: RunSettings): void => {
      playRef.current = crypt === null || settings === undefined ? crypt : { ...crypt, settings };
      if (crypt === null && settings !== undefined) sampleSettings.current = () => settings;
      beginDescent('clips');
      dispatch({ type: 'startRun' });
    },
    [dispatch, beginDescent],
  );
  const onGenerate = (): void => generation.start(notesText ?? '', notesDigest, choice.settingsFor('generated'));
  const startView = renderStart !== undefined ? (
    renderStart({
      generation: generationState,
      generatedWaiting: generated.waiting,
      onDescend: generated.descend,
      canGenerate,
      choice,
      onGenerate,
      onCancelGeneration: generation.cancel,
      playSample: startSample,
      deps,
      onContinue: onResume,
      onStartAgain: onStartAgainSaved,
    })
  ) : (
    <StartView
      resume={<ResumeEntry deps={deps} onContinue={onResume} onStartAgain={onStartAgainSaved} />}
      onEnter={() => startSample()}
      settings={<SettingsSlot value={choice.value} onChange={choice.onChange} availability={choice.availability} />}
      generation={
        canGenerate
          ? {
              state: generationState,
              onGenerate,
              onCancel: generation.cancel,
              onPlaySample: () => startSample(),
            }
          : undefined
      }
    />
  );
  const view = (
    <CryptRunView
      binding={binding}
      dispatch={dispatch}
      startView={startView}
      loadSceneImpl={loadSceneImpl}
      autopsyRequested={autopsyRequested}
      onOpenAutopsy={() => setAutopsyRequested(true)}
      escapeEvidenceDismissed={escapeEvidenceDismissed}
      onEscapeEvidenceDismissed={() => { completeEscape(); setEscapeEvidenceDismissed(true); }}
      announce={announceFromPanel}
      sampleTitle={sampleTitleFor(sampleIdForManifestId(state?.manifestId ?? '') ?? playedSample.current)}
      renderAutopsy={renderAutopsy}
      onRollUp={rollUp}
      rolling={roll.rolling}
      onReplay={() => { if (!roll.rolling) afterSave(binding.saveEscaped, () => dispatch({ type: 'playAgain', keepEscaped: true })); }}
    />
  );

  const showLabel = phase === 'running' && state !== null && binding.assets?.source !== 'notes' &&
    (state.status === 'escaped' || state.atFinalDoor);

  useEffect(() => {
    if (phase === 'start-failed' && descent.variant !== null) descent.end();
  }, [phase, descent.variant, descent.end]);

  if ((binding.lockState === 'waiting' || binding.lockState === 'lost') && binding.runId !== undefined) {
    const readOnly = <ReadOnlyScreenContainer deps={deps} runId={binding.runId} onTakeOver={onTakeOver} />;
    return renderStart === undefined ? readOnly : <main className="screen">{readOnly}</main>;
  }

  const saveBanner = phase === 'running' && state !== null ? <SaveBanner
    saveFailed={binding.saveFailed === true}
    exportSlot={exportSlotFor(binding, state, deps, renderStart === undefined ? undefined : announceFromPanel)}
  /> : null;
  const body = (
    <OverlayStatusHost.Provider value={setOverlayStatus}>
      {showLabel ? <p className="room-screen__sample-label">{SAMPLE_CRYPT_LABEL}</p> : null}
      {overlayStatus === null ? saveBanner : createPortal(saveBanner, overlayStatus)}
      <RunConflictNotice
        held={heldNotices}
        state={state}
        running={phase === 'running'}
        announce={announceFromPanel}
        ready={descent.variant === null}
      />
      <LockAnnounceContext.Provider value={announceFromPanel}>
        <PlayMenuSlot.Provider value={renderStart !== undefined && phase === 'running'
          ? <RunPlayMenu binding={binding} onReturn={autopsyRequested ? rollUp : () => afterSave(binding.saveProgress, leave)} importDeps={deps} announce={announceFromPanel} /> : null}>
          <HauntChapter.Provider value={hosted ? chapterRun === (binding.runId ?? state?.manifestId) : null}>{view}</HauntChapter.Provider>
        </PlayMenuSlot.Provider>
      </LockAnnounceContext.Provider>
    </OverlayStatusHost.Provider>);
  const showRegion = renderStart === undefined ? !isGenerating(generationState) : phase === 'running';
  return (
    <>
      {renderStart === undefined ? (
        body
      ) : (
        <DescentLayer variant={phase === 'running' ? descent.variant : null} onDone={descent.end} announce={announceFromPanel} landmark={phase !== 'not-started'}>
          {body}
          {phase === 'running' && state !== null && !autopsyRequested && <ChapterCards
            key={binding.runId ?? state.manifestId} state={state} events={binding.eventLog} announce={announceChapter} onWrongDismissed={finishWrongChapter}
            intro={binding.assets?.source !== 'notes' && binding.eventLog.at(-1)?.kind === 'RoomEntered' &&
              descent.variant !== 'fade' && (descent.variant !== 'desk-top' || descent.fresh)}
            paused={descent.variant !== null || overlayStatus !== null ||
              (state.status === 'escaped' && !escapeEvidenceDismissed && hasEscapeEvidence)} />}
        </DescentLayer>
      )}
      {showRegion ? <LiveRegion messages={messages} chapterMessages={chapterMessages} host={overlayStatus} /> : null}
    </>
  );
}

/** Owns the room binding and routes between the start view, the room, the final door, the escape view and the Autopsy. */
export function CryptFlow(props: CryptFlowProps): ReactNode {
  return <CryptErrorBoundary><CryptFlowInner {...props} /></CryptErrorBoundary>;
}
export type { AutopsyContext } from './autopsy-context';
