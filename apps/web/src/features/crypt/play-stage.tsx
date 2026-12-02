import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { CandleIcon } from '../costume/ornaments';
import { ROOM_SHELL_COPY } from '@escape-the-crypt/core';
import './play-stage.css';

export const PlayMenuSlot = createContext<ReactNode>(null);

interface Props {
  readonly className: string;
  readonly title: ReactNode;
  readonly progress?: ReactNode;
  readonly hints?: { readonly total: number; readonly remaining: number };
  readonly notes?: ReactNode;
  readonly children: ReactNode;
  readonly labelledBy?: string;
  readonly describedBy?: string;
  readonly testId?: string;
}

export function PlayStage({ className, title, progress, hints, notes, children, labelledBy, describedBy, testId }: Props): ReactNode {
  const menu = useContext(PlayMenuSlot);
  return (
    <section className={`play-stage ${className}`} aria-labelledby={labelledBy} aria-describedby={describedBy} data-testid={testId}>
      <header className="costume-stone play-stage__hud">
        {title}
        <div className="play-stage__progress">
          {progress}
          {hints && hints.total > 0 ? (
            <p className="room-screen__hints">
              <span aria-hidden="true">{Array.from({ length: hints.total }, (_, index) =>
                <CandleIcon key={index} lit={index < hints.remaining} />)}</span>
              {ROOM_SHELL_COPY.hints(hints.remaining, hints.total)}
            </p>
          ) : null}
        </div>
        {menu}
        {notes === undefined ? null : <div className="play-stage__notes">{notes}</div>}
      </header>
      {children}
    </section>
  );
}
