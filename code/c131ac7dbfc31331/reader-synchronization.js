// @ts-check
import { createReaderSynchronization } from './reader-synchronization.mjs';

export const READER_SYNCHRONIZATION_SCHEMA = 'kamu.reader-synchronization.v1';
/** @typedef {{identity:Record<string,string>,displayText:{path:string,sha256:string,sourceSha256:string},audioId:string,durationSeconds:number,wordIds:string[]}} SynchronizationContext */
/** @typedef {{start:number,end:number,tokenIds:string[]}} ReadAlongCue */
/** @typedef {import('./reader-synchronization.mjs').ReaderSynchronization} ReaderSynchronization */
const IDENTIFIER = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KEYS = ['schema','readerAuthority','displayText','durationSeconds','synchronization_id','text_id','audio_id','time_unit','cues'];
const MILLISECONDS_PER_SECOND = 1000;

/** @param {unknown} value @param {string[]} keys @param {string} subject @returns {Record<string,any>} */
function closed(value, keys, subject) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length
    || keys.some((key) => !Object.hasOwn(value, key))) throw new Error(`${subject} fields differ`);
  return /** @type {Record<string,any>} */ (value);
}

/** @param {number} seconds @param {string} field */
function milliseconds(seconds, field) {
  if (!Number.isFinite(seconds)) throw new Error(`${field} must be finite seconds`);
  return seconds * MILLISECONDS_PER_SECOND;
}

/** Index the original text occurrences without rounding or splitting grouped cues.
 * @param {number} durationSeconds @param {string[]} wordIds @param {ReadAlongCue[]} cues
 */
export function indexReaderCues(durationSeconds, wordIds, cues) {
  return createReaderSynchronization({
    durationMs: milliseconds(durationSeconds, 'durationSeconds'),
    wordIds,
    cues: cues.map((cue, index) => ({
      startMs: milliseconds(cue.start, `cues[${index}].start`),
      endMs: milliseconds(cue.end, `cues[${index}].end`),
      wordIds: cue.tokenIds,
    })),
  });
}

/** Validate the publication and bind its timings to the displayed text.
 * @param {unknown} input @param {SynchronizationContext} context
 */
export function parseReaderSynchronization(input, context) {
  try {
    const sync = closed(input, KEYS, 'synchronization');
    const identity = closed(sync.readerAuthority, Object.keys(context.identity), 'reader identity');
    const display = closed(sync.displayText, ['path', 'sha256', 'sourceSha256'], 'display reference');
    if (sync.schema !== READER_SYNCHRONIZATION_SCHEMA || sync.time_unit !== 'seconds'
      || typeof sync.synchronization_id !== 'string' || !IDENTIFIER.test(sync.synchronization_id)
      || sync.text_id !== context.identity.text_id || sync.audio_id !== context.audioId
      || sync.durationSeconds !== context.durationSeconds
      || Object.keys(context.identity).some((key) => identity[key] !== context.identity[key])
      || Object.entries(context.displayText).some(([key, value]) => display[key] !== value)) {
      throw new Error('publication identity differs');
    }
    if (!Array.isArray(sync.cues)) throw new Error('cues must be an array');
    const ids = new Set();
    const cues = sync.cues.map((inputCue, index) => {
      const cue = closed(inputCue, ['cue_id', 'token_ids', 'start', 'end'], `cues[${index}]`);
      if (typeof cue.cue_id !== 'string' || !IDENTIFIER.test(cue.cue_id) || ids.has(cue.cue_id)) {
        throw new Error(`cues[${index}].cue_id must be a unique identifier`);
      }
      ids.add(cue.cue_id);
      return { start: cue.start, end: cue.end, tokenIds: cue.token_ids };
    });
    return indexReaderCues(sync.durationSeconds, context.wordIds, cues);
  } catch (error) {
    throw new Error(`Read public reader synchronization: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}

/** Resample the current audio source after each player event and each cue boundary.
 * @param {ReaderSynchronization} reader
 * @param {() => {currentTime:number, playing:boolean, playbackRate:number}} readClock
 * @param {(cueIndex:number, force:boolean) => void} select
 */
export function createReaderPlayback(reader, readClock, select) {
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;
  let revision = 0;
  function cancel() {
    revision += 1;
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }
  function refresh(force = false) {
    cancel();
    const { currentTime, playing, playbackRate } = readClock();
    const position = milliseconds(currentTime, 'currentTime');
    const next = reader.nextBoundaryMs(position);
    if (playing && playbackRate > 0 && next !== null) {
      const scheduled = revision;
      timer = setTimeout(() => {
        if (scheduled === revision) refresh();
      }, Math.ceil((next - position) / playbackRate));
    }
    select(reader.activeIndex(position), force);
  }
  return { refresh, cancel };
}
