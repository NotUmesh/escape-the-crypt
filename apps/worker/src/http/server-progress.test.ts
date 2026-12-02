import { afterEach, describe, expect, it } from 'vitest';
import { JobStatusResponseSchema, z } from '@escape-the-crypt/core';
import type { PipelineProgress } from '@escape-the-crypt/core';
import { TOKEN, closeAll, deferred, heartBody, reportingPipeline, startHarness } from './http-test-support';

afterEach(closeAll);

/** The `running` body as a client built before progress existed parses it: strictly, no extra field. */
const OldRunningSchema = z.strictObject({ jobId: z.string().min(1), status: z.literal('running') });

describe('GET /jobs/:id: stage and counts', () => {
  const steps: PipelineProgress[] = [{ stage: 'extracting' }, { stage: 'generating', done: 0, total: 6 }, { stage: 'generating', done: 2, total: 6 }];

  it('reports the latest stage and real counts to a client that asks for them', async () => {
    const gate = deferred();
    const h = await startHarness({ runPipeline: reportingPipeline(steps, gate) });
    const jobId = ((await h.post(heartBody)).json as { jobId: string }).jobId;
    const res = await h.request(`/jobs/${jobId}?progress=1`, { headers: { 'X-Session-Token': TOKEN } });
    expect(res.json).toEqual({ jobId, status: 'running', progress: { stage: 'generating', done: 2, total: 6 } });
    expect(JobStatusResponseSchema.safeParse(res.json).success).toBe(true);
    gate.release();
  });

  it('keeps old clients working: without ?progress=1 the running body is exactly as before', async () => {
    const gate = deferred();
    const h = await startHarness({ runPipeline: reportingPipeline(steps, gate) });
    const jobId = ((await h.post(heartBody)).json as { jobId: string }).jobId;
    const res = await h.get(jobId);
    expect(res.json).toEqual({ jobId, status: 'running' });
    expect(OldRunningSchema.safeParse(res.json).success).toBe(true);
    gate.release();
  });

  it('sends no counts for a single-step stage, and none once the job has ended', async () => {
    const gate = deferred();
    const h = await startHarness({ runPipeline: reportingPipeline([{ stage: 'assembling' }], gate) });
    const jobId = ((await h.post(heartBody)).json as { jobId: string }).jobId;
    const running = await h.request(`/jobs/${jobId}?progress=1`, { headers: { 'X-Session-Token': TOKEN } });
    expect(running.json).toEqual({ jobId, status: 'running', progress: { stage: 'assembling' } });
    gate.release();
    const done = await h.waitDone(jobId);
    expect((done.json as Record<string, unknown>)['progress']).toBeUndefined();
  });

  it('carries stage names and counts only, and rejects counts that do not add up', () => {
    expect(JobStatusResponseSchema.safeParse({ jobId: 'j', status: 'running', progress: { stage: 'reviewing', done: 3, total: 2 } }).success).toBe(false);
    expect(JobStatusResponseSchema.safeParse({ jobId: 'j', status: 'running', progress: { stage: 'reviewing', done: 1 } }).success).toBe(false);
    expect(JobStatusResponseSchema.safeParse({ jobId: 'j', status: 'running', progress: { stage: 'thinking' } }).success).toBe(false);
    expect(JobStatusResponseSchema.safeParse({ jobId: 'j', status: 'running', progress: { stage: 'extracting', note: 'x' } }).success).toBe(false);
  });
});

describe('GET /jobs/:id: stage counts', () => {
  /** The `progress` object as a client built before counts existed parses it: strictly, no `counts`. */
  const OldProgressSchema = z.strictObject({
    stage: z.enum(['extracting', 'generating', 'reviewing', 'assembling']),
    done: z.number().int().nonnegative().optional(),
    total: z.number().int().nonnegative().optional(),
  });
  const counted: PipelineProgress[] = [
    { stage: 'extracting' },
    { stage: 'extracting', counts: { conceptsFound: 7 } },
    { stage: 'generating', done: 7, total: 7, counts: { conceptsFound: 7, questionsDrafted: 14 } },
    { stage: 'reviewing', done: 0, total: 11, counts: { conceptsFound: 7, questionsDrafted: 14, rejectedByChecks: 3, rejectedNotInNotes: 3 } },
  ];

  it('sends the counts so far to a client that asks with ?counts=1', async () => {
    const gate = deferred();
    const h = await startHarness({ runPipeline: reportingPipeline(counted, gate) });
    const jobId = ((await h.post(heartBody)).json as { jobId: string }).jobId;
    const res = await h.request(`/jobs/${jobId}?progress=1&counts=1`, { headers: { 'X-Session-Token': TOKEN } });
    expect(res.json).toEqual({ jobId, status: 'running', progress: counted.at(-1) });
    expect(JobStatusResponseSchema.safeParse(res.json).success).toBe(true);
    gate.release();
  });

  it('keeps clients that ask only for progress working: no counts, and the body parses with the old schema', async () => {
    const gate = deferred();
    const h = await startHarness({ runPipeline: reportingPipeline(counted, gate) });
    const jobId = ((await h.post(heartBody)).json as { jobId: string }).jobId;
    const res = await h.request(`/jobs/${jobId}?progress=1`, { headers: { 'X-Session-Token': TOKEN } });
    expect(res.json).toEqual({ jobId, status: 'running', progress: { stage: 'reviewing', done: 0, total: 11 } });
    const body = res.json as { progress: unknown };
    expect(OldProgressSchema.safeParse(body.progress).success).toBe(true);
    const plain = await h.get(jobId);
    expect(OldRunningSchema.safeParse(plain.json).success).toBe(true);
    gate.release();
  });

  it('treats every count as optional, and refuses counts that are not plain numbers or do not add up', () => {
    const running = (progress: unknown): boolean =>
      JobStatusResponseSchema.safeParse({ jobId: 'j', status: 'running', progress }).success;
    expect(running({ stage: 'extracting' })).toBe(true);
    expect(running({ stage: 'extracting', counts: {} })).toBe(true);
    expect(running({ stage: 'extracting', counts: { conceptsFound: 7 } })).toBe(true);
    expect(running({ stage: 'assembling', counts: {
      conceptsFound: 7, questionsDrafted: 14, rejectedByChecks: 3, rejectedNotInNotes: 3, setAsideByReview: 1, locksPlaced: 8,
    } })).toBe(true);
    expect(running({ stage: 'reviewing', counts: { rejectedByChecks: 2, rejectedNotInNotes: 3 } })).toBe(false);
    expect(running({ stage: 'reviewing', counts: { rejectedNotInNotes: 1 } })).toBe(false);
    expect(running({ stage: 'reviewing', counts: { conceptsFound: -1 } })).toBe(false);
    expect(running({ stage: 'reviewing', counts: { conceptsFound: 1.5 } })).toBe(false);
    expect(running({ stage: 'reviewing', counts: { conceptsFound: '7' } })).toBe(false);
    expect(running({ stage: 'reviewing', counts: { conceptTitle: 'The heart' } })).toBe(false);
  });

});