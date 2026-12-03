import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { useMount } from '../../test-support/flow-dom';
import { DeleteCrypt } from './delete-crypt';

const copy = FRONT_OF_HOUSE_COPY.book;
const button = (root: ParentNode, text: string): HTMLButtonElement | undefined =>
  Array.from(root.querySelectorAll('button')).find((b) => b.textContent === text);

describe('DeleteCrypt', () => {
  const mount = useMount();

  it('asks first, and "Keep it" deletes nothing and returns focus to Delete', () => {
    const remove = vi.fn();
    mount.render(<DeleteCrypt factory={undefined} manifestId="m" onDeleted={vi.fn()} announce={vi.fn()} remove={remove} />);
    act(() => button(mount.container, copy.delete)?.click());
    expect(document.activeElement?.textContent).toBe(copy.deleteConfirm);
    act(() => button(mount.container, copy.deleteKeep)?.click());
    expect(remove).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button(mount.container, copy.delete));
  });

  it('deletes on "Delete", says so, and hands back to the host', async () => {
    const remove = vi.fn(() => Promise.resolve({ ok: true as const, value: true as const }));
    const onDeleted = vi.fn();
    const announce = vi.fn();
    mount.render(<DeleteCrypt factory={undefined} manifestId="m" onDeleted={onDeleted} announce={announce} remove={remove} />);
    act(() => button(mount.container, copy.delete)?.click());
    await act(async () => { button(mount.container, copy.deleteYes)?.click(); await Promise.resolve(); });
    expect(remove).toHaveBeenCalledWith(undefined, 'm');
    expect(announce).toHaveBeenCalledWith(copy.deleted);
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('says plainly when the delete fails', async () => {
    const remove = vi.fn(() => Promise.resolve({ ok: false as const, error: { kind: 'write-failed' as const } }));
    const announce = vi.fn();
    mount.render(<DeleteCrypt factory={undefined} manifestId="m" onDeleted={vi.fn()} announce={announce} remove={remove} />);
    act(() => button(mount.container, copy.delete)?.click());
    await act(async () => { button(mount.container, copy.deleteYes)?.click(); await Promise.resolve(); });
    expect(announce).toHaveBeenCalledWith(copy.deleteFailed);
    expect(mount.container.textContent).toContain(copy.deleteFailed);
  });
});