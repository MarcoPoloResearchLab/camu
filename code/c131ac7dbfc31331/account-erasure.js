// @ts-check
export const ACCOUNT_ERASURE_PATH = '/api/account-erasures';
/** Browsers and installed apps already hold unfinished deletions under this key. */
export const ACCOUNT_ERASURE_STORAGE_KEY = 'kamu.parent-erasure';
export const APPLE_ACCESS_REMOVAL_URL = 'https://support.apple.com/en-us/102571';
const STATES = ['pending', 'running', 'blocked', 'completed', 'failure'];

export function parseErasureTicket(value) {
  const ticket = JSON.parse(value);
  if (!ticket || Object.keys(ticket).sort().join(',') !== 'operationId,statusKey,userId'
    || typeof ticket.userId !== 'string' || !ticket.userId
    || typeof ticket.statusKey !== 'string' || typeof ticket.operationId !== 'string'
    || !/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(ticket.statusKey)
    || (ticket.operationId !== '' && !/^[a-f0-9]{32}$/.test(ticket.operationId))) throw new Error('account_erasure_invalid');
  return ticket;
}

/** Read the saved requests, one for each account. The newest request is last.
 * A record from an earlier release holds one request instead of a list.
 * A damaged request cannot be followed, so it does not stop the other accounts.
 * @param {string | null} saved @returns {{userId: string, operationId: string, statusKey: string}[]} */
export function parseErasureTickets(saved) {
  return [JSON.parse(saved || '[]')].flat().flatMap((ticket) => {
    try { return [parseErasureTicket(JSON.stringify(ticket))]; } catch { return []; }
  });
}

/** Get the time to the next status check. A blocked request waits for a person, so its checks are slow.
 * @param {{state: string}} status */
export function erasureCheckDelay({ state }) {
  return state === 'blocked' ? 60000 : 3000;
}

/** Choose the request to follow. A signed-in account follows only its own request, so another account's
 * request cannot hide its deletion control. A signed-out reader follows the newest request. */
export function erasureTicketFor(tickets, userId) {
  return (userId ? tickets.find((ticket) => ticket.userId === userId) : tickets.at(-1)) || null;
}

export function withErasureTicket(tickets, ticket) {
  return [...withoutErasureTicket(tickets, ticket), ticket];
}

export function withoutErasureTicket(tickets, { statusKey }) {
  return tickets.filter((ticket) => ticket.statusKey !== statusKey);
}

export function erasureStatusKey(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 32) throw new Error('account_erasure_invalid');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let result = '';
  let bits = 0;
  let buffer = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 6) { bits -= 6; result += alphabet[(buffer >>> bits) & 63]; }
  }
  if (bits) result += alphabet[(buffer << (6 - bits)) & 63];
  return result;
}

/** Get the operation ID that the server gives to a status key. A client can then read an operation
 * when the answer to its first request was lost.
 * @param {string} statusKey @param {(algorithm: 'SHA-256', data: Uint8Array) => Promise<ArrayBuffer>} digest @returns {Promise<string>} */
export async function erasureOperationId(statusKey, digest) {
  const hash = new Uint8Array(await digest('SHA-256', Uint8Array.from(statusKey, (character) => character.charCodeAt(0))));
  return [...hash.subarray(0, 16)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Read a saved request, or send it when `initiate` is true. Only a confirmation by the reader or an operation
 * that asks for the original account can set `initiate`. A read never starts a deletion. */
export async function requestAccountErasure(url, ticket, { fetchImpl, signal, digest, initiate = false }) {
  parseErasureTicket(JSON.stringify(ticket));
  const poll = !initiate;
  const operationId = ticket.operationId || (poll ? await erasureOperationId(ticket.statusKey, digest) : '');
  const response = await fetchImpl(poll ? `${url}/${operationId}` : url, {
    method: poll ? 'GET' : 'POST', credentials: poll ? 'omit' : 'include', redirect: 'error', signal,
    headers: poll ? { Accept: 'application/json', Authorization: `Bearer ${ticket.statusKey}` }
      : { Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(poll ? {} : { body: JSON.stringify({ statusKey: ticket.statusKey, expectedUserId: ticket.userId }) }),
  });
  if (response.status !== (poll ? 200 : 202)) {
    let code = '';
    try { code = String(JSON.parse(await response.text()).error || ''); } catch { code = ''; }
    throw Object.assign(new Error('account_erasure_unavailable'), { code });
  }
  let value;
  try { value = JSON.parse(await response.text()); } catch { throw new Error('account_erasure_invalid'); }
  if (!value || Object.keys(value).sort().join(',') !== 'accountState,billingState,operationId,providerRevocations,reason,state,updatedAt'
    || typeof value.operationId !== 'string' || !/^[a-f0-9]{32}$/.test(value.operationId) || (operationId && value.operationId !== operationId)
    || !['retained', 'removed'].includes(value.accountState) || !['retained', 'removed'].includes(value.billingState)
    || !validProviderRevocations(value.providerRevocations)
    || (value.billingState === 'removed' && value.accountState !== 'removed')
    || (value.state === 'completed' && (value.accountState !== 'removed' || value.billingState !== 'removed' || value.providerRevocations.some((item) => item.state !== 'revoked')))
    || !STATES.includes(value.state) || typeof value.reason !== 'string'
    || typeof value.updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value.updatedAt)
    || !Number.isFinite(Date.parse(value.updatedAt))) throw new Error('account_erasure_invalid');
  return value;
}

/** Tell whether the server has no deletion for a saved request: `startedElsewhere` when another request deletes
 * the account, and `startError` when the server does not know the request. An empty result means that the client
 * must read the request again.
 * @param {{operationId: string}} ticket @param {any} cause @returns {'' | 'startError' | 'startedElsewhere'} */
export function erasureRejection(ticket, cause) {
  if (ticket.operationId) return '';
  if (cause?.code === 'account_erasure_key_conflict') return 'startedElsewhere';
  return cause?.code === 'account_erasure_not_found' ? 'startError' : '';
}

function validProviderRevocations(items) {
  if (!Array.isArray(items)) return false;
  let previous = '';
  for (const item of items) {
    if (!item || Object.keys(item).sort().join(',') !== 'provider,state'
      || !['apple', 'github'].includes(item.provider) || item.provider <= previous
      || !(['pending', 'revoked'].includes(item.state) || (item.provider === 'apple' && item.state === 'manual_action_required'))) return false;
    previous = item.provider;
  }
  return true;
}
