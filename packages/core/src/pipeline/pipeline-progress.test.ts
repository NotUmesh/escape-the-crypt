import { describe, expect, it } from 'vitest';
import { makeCassetteProvider } from '../cassette/cassette-provider';
import { parseCassetteFile } from '../cassette/types';
import { HUMAN_HEART_E2E_CASSETTE_PATH, HUMAN_HEART_E2E_OPTIONS, humanHeartE2eLedger } from './e2e-cassette-fixtures';
import { HEART } from './generation-fixtures';
import { runRoomPipeline } from './orchestrator';
import { NOT_IN_NOTES_CHECK_IDS, PIPELINE_COUNT_NAMES, progressReporter, type PipelineProgress } from './pipeline-progress';
import { CHECK_REGISTRY } from '../checks/registry';
const [fsName]: string[] = ['node:fs'];
const fs = (await import(fsName!)) as unknown as { readFileSync(p: string, enc: string): string };

async function run(onProgress?: (p: PipelineProgress) => void) {
  const parsed = parseCassetteFile(JSON.parse(fs.readFileSync(HUMAN_HEART_E2E_CASSETTE_PATH, 'utf8')));
  if (!parsed.ok) throw new Error('cassette does not parse');
  return runRoomPipeline(HEART, {
    ...HUMAN_HEART_E2E_OPTIONS,
    provider: makeCassetteProvider(parsed.value),
    ledger: humanHeartE2eLedger(),
    ...(onProgress === undefined ? {} : { onProgress }),
  });
}

/** The first report that carries `name`, and the reports before it. */
function firstWith(seen: readonly PipelineProgress[], name: (typeof PIPELINE_COUNT_NAMES)[number]) {
  const index = seen.findIndex((p) => p.counts?.[name] !== undefined);
  return { index, report: seen[index], before: seen.slice(0, Math.max(0, index)) };
}

describe('pipeline progress', () => {
  it('reports the stages in order, with real counts for generation and review', async () => {
    const seen: PipelineProgress[] = [];
    const result = await run((p) => seen.push(p));
    expect(result.ok).toBe(true);
    // The human-heart cassette: 3 concepts generated, then 5 questions reviewed. Stage results ride
    // along once their stage has finished; strip them here to check the stage sequence alone.
    const stages = seen.map((p) => ({ stage: p.stage, ...(p.done === undefined ? {} : { done: p.done, total: p.total }) }));
    const unique = stages.filter((p, i) => i === 0 || JSON.stringify(p) !== JSON.stringify(stages[i - 1]));
    expect(unique).toEqual([
      { stage: 'extracting' },
      { stage: 'generating', done: 0, total: 3 },
      { stage: 'generating', done: 1, total: 3 },
      { stage: 'generating', done: 2, total: 3 },
      { stage: 'generating', done: 3, total: 3 },
      { stage: 'reviewing', done: 0, total: 5 },
      { stage: 'reviewing', done: 1, total: 5 },
      { stage: 'reviewing', done: 2, total: 5 },
      { stage: 'reviewing', done: 3, total: 5 },
      { stage: 'reviewing', done: 4, total: 5 },
      { stage: 'reviewing', done: 5, total: 5 },
      { stage: 'assembling' },
    ]);
  });

  it('sends each stage count once its stage has finished, and keeps it in every later report', async () => {
    const seen: PipelineProgress[] = [];
    const result = await run((p) => seen.push(p));
    if (!result.ok) throw new Error('the cassette run failed');
    const { counts, outcomes } = result.value.metadata;
    const rooms = result.value.manifest.rooms;
    const rejected = outcomes.candidates.filter((c) => c.result === 'code-check-rejected');
    const expected = {
      conceptsFound: counts.concepts,
      questionsDrafted: counts.candidates,
      rejectedByChecks: rejected.length,
      rejectedNotInNotes: rejected.filter((c) => c.checkIds.some((id) => NOT_IN_NOTES_CHECK_IDS.has(id))).length,
      setAsideByReview: counts.reviewRejections,
      locksPlaced: rooms.reduce((sum, room) => sum + room.lockSlots.length, 0),
    };
    expect(seen.at(-1)?.counts).toEqual(expected);
    // The human-heart cassette: 3 concepts found and 2 room lock slots placed.
    expect(expected).toMatchObject({ conceptsFound: 3, locksPlaced: 2 });

    // Concepts: after extraction, before generation starts.
    const concepts = firstWith(seen, 'conceptsFound');
    expect(concepts.report?.stage).toBe('extracting');
    expect(concepts.before.every((p) => p.stage === 'extracting')).toBe(true);
    // Drafted: only once every concept has been generated.
    const drafted = firstWith(seen, 'questionsDrafted');
    expect(drafted.report).toMatchObject({ stage: 'generating', done: 3, total: 3 });
    // Code_Check rejections: after generation, before review starts.
    const checks = firstWith(seen, 'rejectedByChecks');
    expect(checks.report?.stage).toBe('generating');
    expect(checks.report?.counts?.rejectedNotInNotes).toBe(expected.rejectedNotInNotes);
    expect(checks.before.some((p) => p.stage === 'reviewing')).toBe(false);
    // Blind review: only once every question has been reviewed.
    const review = firstWith(seen, 'setAsideByReview');
    expect(review.report).toMatchObject({ stage: 'reviewing', done: 5, total: 5 });
    // Locks: after assembly, in the last report.
    const locks = firstWith(seen, 'locksPlaced');
    expect(locks.report?.stage).toBe('assembling');
    expect(locks.index).toBe(seen.length - 1);

    // Once sent, a count never disappears or changes.
    for (const name of PIPELINE_COUNT_NAMES) {
      const from = firstWith(seen, name).index;
      for (const p of seen.slice(from)) expect(p.counts?.[name], name).toBe(expected[name]);
    }
  });

  it('carries stage names and numbers only, never notes or question text', async () => {
    const seen: PipelineProgress[] = [];
    const result = await run((p) => seen.push(p));
    if (!result.ok) throw new Error('the cassette run failed');
    const words = HEART.split(/\W+/).filter((w) => w.length >= 6);
    const prompts = result.value.content;
    for (const p of seen) {
      expect(Object.keys(p).every((k) => ['stage', 'done', 'total', 'counts'].includes(k))).toBe(true);
      expect(Object.values(p.counts ?? {}).every((v) => Number.isInteger(v))).toBe(true);
      const text = JSON.stringify(p);
      for (const word of words) expect(text).not.toContain(word);
      expect(text).not.toContain(JSON.stringify(prompts).slice(2, 40));
    }
  });

  it('changes nothing about the run, and a throwing callback cannot break it', async () => {
    const plain = await run();
    const loud = await run(() => {
      throw new Error('a broken progress listener');
    });
    expect(loud.ok && plain.ok && loud.value.manifest).toEqual(plain.ok && plain.value.manifest);
    expect(loud.ok && loud.value.metadata.promptDigests).toEqual(plain.ok && plain.value.metadata.promptDigests);
  });

  it('never counts past the total', () => {
    const seen: PipelineProgress[] = [];
    const step = progressReporter((p) => seen.push(p)).counted('reviewing', 1);
    step();
    step();
    expect(seen.at(-1)).toEqual({ stage: 'reviewing', done: 1, total: 1 });
  });

  it('adds counts to the current stage and to every later report, and sends none before a stage starts', () => {
    const seen: PipelineProgress[] = [];
    const reporter = progressReporter((p) => seen.push(p));
    reporter.finished({ conceptsFound: 2 });
    expect(seen).toEqual([]);
    reporter.stage('extracting');
    reporter.finished({ conceptsFound: 2 });
    const step = reporter.counted('generating', 2);
    step();
    reporter.finished({ questionsDrafted: 4 });
    expect(seen).toEqual([
      { stage: 'extracting', counts: { conceptsFound: 2 } },
      { stage: 'extracting', counts: { conceptsFound: 2 } },
      { stage: 'generating', done: 0, total: 2, counts: { conceptsFound: 2 } },
      { stage: 'generating', done: 1, total: 2, counts: { conceptsFound: 2 } },
      { stage: 'generating', done: 1, total: 2, counts: { conceptsFound: 2, questionsDrafted: 4 } },
    ]);
  });

  it('counts only checks about the notes as "not in your notes", and every one is a real blocking check', () => {
    const blocking = new Set<string>(CHECK_REGISTRY.filter((r) => r.severity !== 'advisory').map((r) => r.id));
    for (const id of NOT_IN_NOTES_CHECK_IDS) expect(blocking.has(id), id).toBe(true);
    for (const format of ['quote-too-short', 'quote-too-long', 'banned-phrase', 'negative-question', 'item-count']) {
      expect(NOT_IN_NOTES_CHECK_IDS.has(format), format).toBe(false);
    }
  });
});
