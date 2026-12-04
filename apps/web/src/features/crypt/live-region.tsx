import { useEffect, useReducer, useRef } from 'react';
import { createPortal } from 'react-dom';
interface Item {
  readonly text: string;
  /** From a learner's action in a panel (a pick, a placement): a newer one replaces it. */
  readonly panel: boolean;
}
interface QueueState {
  readonly current: Item | null;
  readonly pending: readonly Item[];
  /** Changes on every advance so the timer restarts even for repeated text. */
  readonly tick: number;
}
type QueueAction =
  | { readonly type: 'enqueue'; readonly messages: readonly string[] }
  | { readonly type: 'panel'; readonly text: string }
  | { readonly type: 'advance' };
function reduce(state: QueueState, action: QueueAction): QueueState {
  if (action.type === 'advance') {
    const [first = null, ...rest] = state.pending;
    return { current: first, pending: rest, tick: state.tick + 1 };
  }
  if (action.type === 'panel') {
    // The learner's latest action is said now: it replaces whatever is being read or still waiting,
    // so the region never reads an earlier line in its place or keeps the learner waiting behind it.
    return { current: { text: action.text, panel: true }, pending: [], tick: state.tick + 1 };
  }
  const queue = [...state.pending, ...action.messages.map((text) => ({ text, panel: false }))];
  if (state.current !== null) return { ...state, pending: queue };
  const [first = null, ...rest] = queue;
  return { current: first, pending: rest, tick: state.tick + 1 };
}
export interface LiveRegionProps {
  /** The messages of the latest dispatch. A new array is appended to the queue. */
  readonly messages: readonly string[];
  readonly chapterMessages?: readonly string[];
  /** The latest panel action's message; each new object replaces the previous action's message. */
  readonly panelMessage?: { readonly text: string } | null;
  /** How long each message stays before the next one replaces it. */
  readonly intervalMs?: number;
  /** The native lock dialog makes everything outside it inert. */
  readonly host?: HTMLElement | null;
}
/** The one polite live region. It shows one queued message at a time, so none are merged. */
export function LiveRegion({ messages, chapterMessages, panelMessage = null, intervalMs = 1500, host = null }: LiveRegionProps) {
  const [state, dispatch] = useReducer(reduce, { current: null, pending: [], tick: 0 });
  const lastBatch = useRef<readonly string[] | null>(null);
  const lastChapter = useRef<readonly string[] | undefined>(undefined);
  const lastPanel = useRef<{ readonly text: string } | null>(null);
  useEffect(() => {
    if (lastBatch.current === messages) return;
    lastBatch.current = messages;
    if (messages.length > 0) dispatch({ type: 'enqueue', messages });
  }, [messages]);
  useEffect(() => {
    if (lastChapter.current === chapterMessages) return;
    lastChapter.current = chapterMessages;
    if (chapterMessages?.length) dispatch({ type: 'enqueue', messages: chapterMessages });
  }, [chapterMessages]);
  useEffect(() => {
    if (panelMessage === null || lastPanel.current === panelMessage) return;
    lastPanel.current = panelMessage;
    if (panelMessage.text !== '') dispatch({ type: 'panel', text: panelMessage.text });
  }, [panelMessage]);
  useEffect(() => {
    if (state.current === null) return undefined;
    const timer = setTimeout(() => dispatch({ type: 'advance' }), intervalMs);
    return () => clearTimeout(timer);
  }, [state.tick, state.current, intervalMs]);
  const region = (
    <div
      aria-live="polite"
      aria-atomic="true"
      data-testid="room-live-region"
      style={{
        position: 'absolute',
        width: 1,
        height: 1,
        margin: -1,
        padding: 0,
        overflow: 'hidden',
        clip: 'rect(0 0 0 0)',
        whiteSpace: 'nowrap',
        border: 0,
      }}
    >
      {/* A key per message, so the same words for a new action are a new node and are read again. */}
      {state.current === null ? null : <span key={state.tick}>{state.current.text}</span>}
    </div>
  );
  return host === null ? region : createPortal(region, host);
}
