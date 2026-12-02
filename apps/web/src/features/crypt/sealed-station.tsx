import { useState } from 'react';
import type { ReactNode } from 'react';
import type { LockType } from '@escape-the-crypt/core';
import { ArtImage, artPath } from './art-image';
import type { ArtContext } from './art-image';

export function SealedStation({ ctx, type, anchor }: {
  readonly ctx: ArtContext;
  readonly type: LockType;
  readonly anchor: { readonly x: number; readonly y: number };
}): ReactNode {
  const [loaded, setLoaded] = useState(false);
  const sealed = `lock-${type}-sealed.webp`;
  const ready = loaded && !ctx.failed.has(artPath(ctx.directory, sealed));
  return (
    <div aria-hidden="true" data-sealed-station={type}>
      {!ready && <>
        <ArtImage ctx={ctx} layer="lock" file={`lock-${type}.webp`} className="art-layer--sealed-fallback" />
        <svg className="art-sealed-padlock" style={{ left: anchor.x, top: anchor.y }} viewBox="0 0 24 24">
          <path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" />
          <path d="M12 15v2" />
        </svg>
      </>}
      <ArtImage ctx={ctx} layer="lock" file={sealed} onLoad={() => setLoaded(true)}
        className={ready ? undefined : 'art-layer--loading'} />
    </div>
  );
}
