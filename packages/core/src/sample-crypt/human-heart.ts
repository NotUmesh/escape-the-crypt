import { buildSampleFromLayout, versionedLayout } from './sample-builder';
import type { SampleCryptError, SampleCryptResult, SampleLayout, SampleVersion, SampleQuestionError, SampleQuestionsFile } from './sample-builder';
import type { Result } from '../types';

export type { SampleCryptError, SampleCryptResult, SampleQuestionError };
/** Kept under its original name: the web app and tests import it. */
export type HumanHeartQuestionsFile = SampleQuestionsFile;

/** True only when the sample file records `status === 'human-reviewed'`. A data read, never inferred. */
export function isHumanReviewed(file: HumanHeartQuestionsFile): boolean {
  return file.status === 'human-reviewed';
}

// Plain-text concept titles for the sample. The questions file carries none.
export const SAMPLE_CONCEPT_TITLES: Readonly<Record<string, string>> = {
  'hh-c01': 'The atrioventricular valves',
  'hh-c02': 'What each chamber does',
  'hh-c03': 'The path of blood through the right side',
  'hh-c04': 'Blood vessels and their jobs',
  'hh-c05': 'The four chambers',
  'hh-c06': 'Resting heart rate',
  'hh-c07': "The heart's natural pacemaker",
  'hh-c08': "The heart's position",
  'hh-c09': 'The purpose of valves',
};

const LAYOUT: SampleLayout = {
  manifestId: 'human-heart-sample',
  rooms: [
    {
      roomId: 'hh-room-1',
      slots: [
        { slotId: 'hh-slot-1', stationType: 'rune-cipher', conceptId: 'hh-c01', primaryId: 'hh-q01', alternateId: 'hh-q02' },
        { slotId: 'hh-slot-2', stationType: 'seance-board', conceptId: 'hh-c02', primaryId: 'hh-q03', alternateId: 'hh-q04' },
      ],
    },
  ],
  finalDoor: [
    { slotId: 'hh-final-1', conceptId: 'hh-c03', questionId: 'hh-q06' },
    { slotId: 'hh-final-2', conceptId: 'hh-c04', questionId: 'hh-q08' },
    { slotId: 'hh-final-3', conceptId: 'hh-c07', questionId: 'hh-q12' },
  ],
  conceptTitles: SAMPLE_CONCEPT_TITLES,
};

const SHORT_LAYOUT: SampleLayout = {
  ...LAYOUT,
  manifestId: 'human-heart-sample-v2',
  rooms: [...LAYOUT.rooms, {
    roomId: 'hh-room-2',
    slots: [
      { slotId: 'hh-slot-3', stationType: 'rune-cipher', conceptId: 'hh-c08', primaryId: 'hh-q13', alternateId: null },
      { slotId: 'hh-slot-4', stationType: 'seance-board', conceptId: 'hh-c09', primaryId: 'hh-q14', alternateId: null },
    ],
  }],
};

/** Builds the human-heart sample crypt from `samples/human-heart.txt` and its questions file. */
/** The final recall word of the `-v3` build; a whole word in the sample's notes. */
const RECALL_WORD = 'HEART';
/** Builds the sample; `version` picks the build a saved run recorded (default: the original). */
export function buildHumanHeartSampleCrypt(
  notesText: string,
  questionsJson: HumanHeartQuestionsFile,
  version: SampleVersion = 'legacy',
): Result<SampleCryptResult, SampleCryptError> {
  return buildSampleFromLayout(versionedLayout(version, LAYOUT, SHORT_LAYOUT, RECALL_WORD), notesText, questionsJson);
}
