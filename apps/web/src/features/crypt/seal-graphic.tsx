import type { ReactNode } from 'react';

export function SealGraphic({ broken, className }: { readonly broken: boolean; readonly className?: string }): ReactNode {
  return (
    <svg className={className} width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" focusable="false" data-broken={broken}>
      <circle cx="22" cy="22" r="18" fill="none" stroke="currentColor" strokeWidth="3" />
      {broken ? <path d="M22 4 L18 22 L26 30 L22 40" fill="none" stroke="currentColor" strokeWidth="3" /> : null}
    </svg>
  );
}
