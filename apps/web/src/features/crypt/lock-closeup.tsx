import { useState } from 'react';
import type { ReactNode } from 'react';
import type { LockType } from '@escape-the-crypt/core';
import type { ArtFailureLog } from './art-failure-log';
import './lock-closeup.css';

export interface LockCloseUpProps {
  readonly lockType: LockType;
  /** True for a solved slot: the open art. Open, settled and challenged slots show the closed art. */
  readonly solved: boolean;
  readonly log: ArtFailureLog;
  readonly children: ReactNode;
}

export function lockCloseUpPath(lockType: LockType, solved: boolean): string {
  return `/art/locks/${lockType}/${solved ? 'open' : 'closed'}.webp`;
}

export function CloseUpArt({ lockType, solved, log, className }: Omit<LockCloseUpProps, 'children'> & { readonly className: string }): ReactNode {
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const closed = lockCloseUpPath(lockType, false);
  const open = lockCloseUpPath(lockType, true);
  const visible = solved && loaded.has(open) ? open : loaded.has(closed) ? closed : null;
  return (
    <>
      {visible === null ? (
        <svg className="lock-closeup__poster" viewBox="0 0 160 160" aria-hidden="true" focusable="false">
          <circle cx="80" cy="80" r="73" fill="none" stroke="currentColor" />
          <path d="M56 77V59a24 24 0 0 1 48 0v18m-56 0h64v48H48z" fill="none" stroke="currentColor" strokeWidth="5" />
          <path d="M80 95v13" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
        </svg>
      ) : null}
      {(solved ? [closed, open] : [closed]).map((path) => failed.has(path) ? null : (
        <img key={path} alt="" draggable={false} className={className} data-visible={loaded.has(path)} src={path}
          onLoad={() => setLoaded((previous) => new Set(previous).add(path))}
          onError={() => {
            log(path, 'art-load-failed');
            setFailed((previous) => new Set(previous).add(path));
            setLoaded((previous) => {
              const next = new Set(previous);
              next.delete(path);
              return next;
            });
          }} />
      ))}
    </>
  );
}

export function LockCloseUp({ lockType, solved, log, children }: LockCloseUpProps): ReactNode {
  return (
    <div
      className="lock-closeup"
      data-testid="lock-closeup"
      data-side="right"
      data-lock={lockType}
      data-state={solved ? 'open' : 'closed'}
    >
      <div className="lock-closeup__object" aria-hidden="true">
        <CloseUpArt key={lockType} lockType={lockType} solved={solved} log={log} className="lock-closeup__art" />
      </div>
      <div className="lock-closeup__panel">{children}</div>
    </div>
  );
}
