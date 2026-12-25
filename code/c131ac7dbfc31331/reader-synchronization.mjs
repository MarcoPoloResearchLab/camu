// @ts-check

/** @typedef {import('./reader-synchronization.mjs').ReaderCue} ReaderCue */
/** @typedef {import('./reader-synchronization.mjs').ReaderSynchronizationInput} ReaderSynchronizationInput */
/** @typedef {import('./reader-synchronization.mjs').ReaderSynchronization} ReaderSynchronization */

/** @param {unknown} value @param {string} path */
function requireSequence(value, path) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new TypeError(`${path} must be a nonempty array`);
  }
}

/** @param {readonly string[]} wordIds */
function validateWordIds(wordIds) {
  requireSequence(wordIds, 'wordIds');
  const seen = new Set();
  for (const [offset, wordId] of wordIds.entries()) {
    if (typeof wordId !== 'string' || !wordId.trim() || seen.has(wordId)) {
      throw new TypeError(`wordIds[${offset}] must be a unique, nonblank string`);
    }
    seen.add(wordId);
  }
}

/** @param {readonly ReaderCue[]} cues @param {number} positionMs */
function firstLaterCue(cues, positionMs) {
  if (!Number.isFinite(positionMs)) throw new TypeError('positionMs must be finite');
  let low = 0;
  let high = cues.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (cues[middle].startMs <= positionMs) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * Index the word occurrences in one narration. All times are in milliseconds.
 * @param {ReaderSynchronizationInput} input
 * @returns {ReaderSynchronization}
 */
export function createReaderSynchronization(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('input must be a narration object');
  }
  const { durationMs, wordIds, cues } = input;
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new RangeError('durationMs must be finite and positive');
  }
  validateWordIds(wordIds);
  requireSequence(cues, 'cues');

  /** @type {Map<string, number>} */
  const indices = new Map();
  /** @type {ReaderCue[]} */
  const timeline = [];
  let previousEnd = 0;
  for (const [index, cue] of cues.entries()) {
    const path = `cues[${index}]`;
    if (!cue || typeof cue !== 'object' || Array.isArray(cue)) {
      throw new TypeError(`${path} must be a cue object`);
    }
    const { startMs, endMs, wordIds: cueIds } = cue;
    if (!Number.isFinite(startMs) || startMs < previousEnd) {
      throw new RangeError(`${path}.startMs must be finite and at least ${previousEnd}`);
    }
    if (!Number.isFinite(endMs) || endMs <= startMs || endMs > durationMs) {
      throw new RangeError(`${path}.endMs must be finite, after startMs and within durationMs`);
    }
    requireSequence(cueIds, `${path}.wordIds`);
    const words = Object.freeze([...cueIds]);
    for (const [offset, wordId] of words.entries()) {
      if (indices.size >= wordIds.length || wordId !== wordIds[indices.size]) {
        throw new Error(`${path}.wordIds[${offset}] must match wordIds[${indices.size}]`);
      }
      indices.set(wordId, index);
    }
    timeline.push(Object.freeze({ startMs, endMs, wordIds: words }));
    previousEnd = endMs;
  }
  if (indices.size !== wordIds.length) {
    throw new Error(`Missing wordIds[${indices.size}] after cues[${timeline.length - 1}].wordIds`);
  }
  Object.freeze(timeline);

  /** @type {ReaderSynchronization} */
  const reader = {
    indexForToken(wordId) {
      const index = indices.get(wordId);
      if (index === undefined) throw new RangeError('wordId is absent from the narration');
      return index;
    },
    activeIndex(positionMs) {
      const index = firstLaterCue(timeline, positionMs) - 1;
      return index >= 0 && positionMs < timeline[index].endMs ? index : -1;
    },
    wordIdsForCue(index) {
      if (!Number.isInteger(index) || index < 0 || index >= timeline.length) {
        throw new RangeError('Cue index is outside the narration');
      }
      return timeline[index].wordIds;
    },
    nextBoundaryMs(positionMs) {
      const next = firstLaterCue(timeline, positionMs);
      if (next > 0 && positionMs < timeline[next - 1].endMs) return timeline[next - 1].endMs;
      return next < timeline.length ? timeline[next].startMs : null;
    },
  };
  return Object.freeze(reader);
}
