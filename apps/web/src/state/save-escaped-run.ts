import type { Event } from '@escape-the-crypt/core';
import { canWrite } from './persisted-room-support';
import type { Session } from './persisted-room-support';
import { setRunStatus } from './storage/run-repository';

export async function saveEscapedRun(
  current: Session,
  log: readonly Event[],
  factory: IDBFactory | undefined,
  isCurrent: () => boolean,
  setup: () => Session['setup'],
  enqueue: (event: Event) => void,
): Promise<boolean> {
  const canSave = () => isCurrent() && canWrite(current.lock.state);
  if (!canSave()) return false;
  const ready = await current.setup;
  if (!canSave()) return false;
  if (!ready.ok) current.setup = setup();
  for (const event of log.slice(current.enqueued)) enqueue(event);
  await current.writer.retry();
  if (!canSave() || current.writer.unsaved().length > 0) return false;
  return (await setRunStatus(factory, current.runId, 'escaped')).ok && canSave();
}
