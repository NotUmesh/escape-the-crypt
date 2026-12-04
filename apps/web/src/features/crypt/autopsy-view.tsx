import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { AUTOPSY_LABELS, AUTOPSY_OUTCOME_ORDER, AUTOPSY_SCROLL_COPY as copy, CRYPT_KEEPER_COPY, RECALL_COPY, ROOM_PLAY_LABELS, SAMPLE_CRYPT_LABEL, recallLabel, selectAutopsy } from '@escape-the-crypt/core';
import type { ConceptOutcome, State } from '@escape-the-crypt/core';
import type { RoomAssets } from '../../state/room-assets';
import { withConceptTitles } from './autopsy-titles';
import type { AutopsyEntryView } from './autopsy-titles';
import { CountsSection, Verdict, useAutopsyReveal } from './autopsy-reveal';
import { CryptKeeperStrip } from './crypt-keeper';
import { FinalDoorSection } from './final-door-section';
import { QuillMark } from './quill-mark';
import { resolveExcerpt } from './evidence-text';
import { ShareCard } from '../share/share-card';
import { buildShareCardData } from '../share/share-card-data';
import type { ResolvedExcerpt } from './evidence-text';
const noop = (): void => undefined;

export interface AutopsyViewProps {
  readonly state: State;
  readonly assets: RoomAssets | null;
  readonly actions?: ReactNode;
  /** Sends the share result to the one live region on screen. */
  readonly announce?: (message: string) => void;
  /** The public title of the sample that was played. Used only when the crypt is a sample. */
  readonly sampleTitle?: string;
  /** True for the live Autopsy: rows reveal one by one, the verdict stamps, the caption follows. */
  readonly watch?: boolean;
}

/* Icons: decorative only. The text label beside each one carries the meaning. */
function IconFrame({ children }: { readonly children: ReactNode }): ReactNode {
  return (
    <svg
      className="autopsy-icon"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const OUTCOME_ICONS: Readonly<Record<ConceptOutcome, () => ReactNode>> = {
  'first-try-correct': () => (
    <IconFrame>
      <path d="M4 10.5l4 4 8-9" />
    </IconFrame>
  ),
  assisted: () => (
    <IconFrame>
      <path d="M10 3a5 5 0 0 0-3 9v2h6v-2a5 5 0 0 0-3-9z" />
      <path d="M8 17h4" />
    </IconFrame>
  ),
  retried: () => (
    <IconFrame>
      <path d="M16 10a6 6 0 1 1-2-4.5" />
      <path d="M16 3v4h-4" />
    </IconFrame>
  ),
  challenged: () => (
    <IconFrame>
      <path d="M5 3v14" />
      <path d="M5 4h10l-2 3 2 3H5" />
    </IconFrame>
  ),
  'review-due': () => (
    <IconFrame>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6v4l3 2" />
    </IconFrame>
  ),
};

function OutcomeMark({ outcome }: { readonly outcome: ConceptOutcome }): ReactNode {
  return (
    <span className="autopsy-outcome">
      {OUTCOME_ICONS[outcome]()}
      <span className="autopsy-outcome__label">{AUTOPSY_LABELS[outcome]}</span>
    </span>
  );
}

/** Reads the concept's first question and its first excerpt from the prebuilt maps only. */
function excerptFor(assets: RoomAssets, conceptId: string, sourceQuestion?: string): ResolvedExcerpt | null {
  const map = assets.firstQuestionByConcept;
  const questionId = sourceQuestion ?? (Object.hasOwn(map, conceptId) ? map[conceptId] : undefined);
  if (questionId === undefined || !Object.hasOwn(assets.content.questions, questionId)) return null;
  const excerpt = assets.content.questions[questionId]?.excerpts[0];
  return excerpt === undefined ? null : resolveExcerpt(assets, excerpt, assets.source);
}

function Passage({ excerpt }: { readonly excerpt: ResolvedExcerpt | null }): ReactNode {
  return excerpt === null ? <p>{ROOM_PLAY_LABELS.excerptUnavailable}</p> : (
    <figure>
      <blockquote>{excerpt.quote}</blockquote>
      <figcaption>{excerpt.citationLabel}{excerpt.matched ? ` · ${ROOM_PLAY_LABELS.excerptMatched}` : ''}</figcaption>
    </figure>
  );
}

function ConceptEntry({
  entry,
  assets,
}: {
  readonly entry: AutopsyEntryView;
  readonly assets: RoomAssets | null;
}): ReactNode {
  const [open, setOpen] = useState(false);
  const [resolved, setResolved] = useState<ResolvedExcerpt | null>(null);
  const toggle = (): void => {
    if (!open && assets !== null) setResolved(excerptFor(assets, entry.conceptId));
    setOpen(!open);
  };
  const panelId = `autopsy-excerpt-${entry.conceptId}`;
  return (
    <li className="autopsy-entry" data-outcome={entry.outcome}>
      <h4 className="autopsy-entry__title">{entry.title}</h4>
      <OutcomeMark outcome={entry.outcome} />
      {entry.outcome === 'challenged' ? (
        <p className="autopsy-entry__statement">{ROOM_PLAY_LABELS.autopsyChallengedStatement}</p>
      ) : null}
      <p className="autopsy-entry__show">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={toggle}>
          {open ? ROOM_PLAY_LABELS.hideExcerpt : ROOM_PLAY_LABELS.showExcerpt}
        </button>
      </p>
      {open ? (
        <div id={panelId} className="autopsy-entry__excerpt">
          <Passage excerpt={resolved} />
        </div>
      ) : null}
    </li>
  );
}

function ConceptsSection({
  entries,
  assets,
}: {
  readonly entries: readonly AutopsyEntryView[];
  readonly assets: RoomAssets | null;
}): ReactNode {
  return (
    <section className="autopsy-concepts" aria-labelledby="autopsy-concepts-heading">
      <h3 id="autopsy-concepts-heading">{ROOM_PLAY_LABELS.autopsyConceptsHeading}</h3>
      <ul>
        {entries.map((entry) => (
          <ConceptEntry key={entry.conceptId} entry={entry} assets={assets} />
        ))}
      </ul>
    </section>
  );
}

/** "Final recall: HEART (arranged)": outside every outcome count, and absent without a puzzle. */
function RecallLine({ state }: { readonly state: State }): ReactNode {
  const label = recallLabel(state);
  if (label === null || state.recall === null) return null;
  return <p className="autopsy-view__recall" data-testid="autopsy-recall">{RECALL_COPY.autopsyLine(state.recall.word, label)}</p>;
}
/** The shared contents of a live or saved scroll. */
export function AutopsyView({ state, assets, actions, announce, sampleTitle = SAMPLE_CRYPT_LABEL, watch = false }: AutopsyViewProps): ReactNode {
  const view = selectAutopsy(state);
  const reveal = useAutopsyReveal(AUTOPSY_OUTCOME_ORDER.length, watch);
  const [captionDone, setCaptionDone] = useState(false);
  if (!view.available || view.counts === null) return null;
  const entries = assets === null ? view.entries.map((e) => ({ ...e, title: e.conceptId })) : withConceptTitles(view.entries, assets.content);
  return (
    <section className="autopsy-view" data-testid="autopsy-view" aria-labelledby="autopsy-heading">
      <header className="autopsy-view__head">
        <h2 id="autopsy-heading">{ROOM_PLAY_LABELS.autopsyHeading}</h2>
        <QuillMark />
      </header>
      <CountsSection counts={view.counts} revealed={reveal.rows} watching={watch} mark={(outcome) => <OutcomeMark outcome={outcome} />} />
      <Verdict haunted={view.counts['review-due'] > 0 || state.ghosts.length > 0} shown={reveal.verdict} />
      <ConceptsSection entries={entries} assets={assets} />
      <section aria-label={copy.rooms}>
        <h3>{copy.rooms}</h3>
        <ul>{view.rooms.map(({ roomId, counts }, index) => (
          <li key={roomId}>{copy.room(index + 1)}: {copy.tally(counts.solved, Object.values(counts).reduce((a, b) => a + b, 0))}</li>
        ))}</ul>
      </section>
      <section aria-label={copy.door}>
        <p>{copy.door}: {copy.tally(view.finalDoor.solved, Object.values(view.finalDoor).reduce((a, b) => a + b, 0))}</p>
        <FinalDoorSection state={state} content={assets === null ? null : assets.content} />
        <RecallLine state={state} />
      </section>
      <p data-testid="autopsy-challenged-questions">{copy.challenges}: {view.challengedQuestions}</p>
      {view.reviewPassages.length > 0 && <section aria-label={copy.review}>
        <h3>{copy.review}</h3>
        <ul>{view.reviewPassages.map(({ conceptId, questionId }) => <li key={conceptId}>
          <h4>{entries.find((entry) => entry.conceptId === conceptId)?.title ?? conceptId}</h4>
          <Passage excerpt={assets === null ? null : excerptFor(assets, conceptId, questionId)} />
        </li>)}</ul>
      </section>}
      <ShareCard
        data={buildShareCardData({ available: true, counts: view.counts },
          assets === null || assets.source === 'notes' ? { kind: 'notes' } : { kind: 'sample', title: sampleTitle })}
        announce={announce}
      />
      {actions}
      {watch && typeof document !== 'undefined' ? createPortal(
        <CryptKeeperStrip text={reveal.caption && !captionDone ? CRYPT_KEEPER_COPY.autopsy : null} paused={false}
          announce={announce ?? noop} onDone={() => setCaptionDone(true)} className="crypt-keeper--over" />, document.body) : null}
    </section>
  );
}
