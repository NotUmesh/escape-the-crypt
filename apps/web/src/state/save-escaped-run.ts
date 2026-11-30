import type { Event } from '@escape-the-crypt/core';
import { canWrite } from './persisted-room-support';
import type { Session } from './persisted-room-support';
import { setRunStatus } from './storage/run-repository';

export async function saveRun(
  current: Session,
  log: readonly Event[],
  factory: IDBFactory | undefined,
  escaped: boolean,
  isCurrent: () => boolean,
  setup: () => Session['setup'],
  enqueue: (event: Event) => void,
): Promise<boolean> {
  const canSave = () => isCurrent() && canWrite(current.lock.state);
  if (!canSave()) return false;
  const ready = await current.setup;
  if (!canSave()) return false;
  if (!ready.ok) current.setup = setup();
  if (!(await current.setup).ok || !canSave()) return false;
  for (const event of log.slice(current.enqueued)) enqueue(event);
  await current.writer.retry();
  if (!canSave() || current.writer.unsaved().length > 0) return false;
  return !escaped || ((await setRunStatus(factory, current.runId, 'escaped')).ok && canSave());
}
