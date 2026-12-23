// @ts-check
import { observeAuthProfile, PARENT_AUTH_TARGET } from './mpr-auth-profile.js';
import { erasureCheckDelay, erasureRejection, erasureStatusKey, erasureTicketFor, parseErasureTickets, PARENT_ERASURE_PATH, PARENT_ERASURE_STORAGE_KEY,
  requestParentErasure, withErasureTicket, withoutErasureTicket } from './parent-erasure.js';
import { ERASURE_COPY } from './parent-erasure-copy.js';

const RETRY_MS = 10000;
const REQUEST_TIMEOUT_MS = 30000;

const row = /** @type {HTMLElement | null} */ (document.querySelector('[data-settings-deletion]'));
if (row) initializeDeletion(row);

/** Start and follow account deletions. A saved ticket lets the reader follow a deletion after the account is gone.
 * The row in Advanced starts a deletion. The status is outside Advanced, so it stays visible.
 * @param {HTMLElement} row */
function initializeDeletion(row) {
  const copy = ERASURE_COPY[document.documentElement.lang] || ERASURE_COPY.en;
  const advanced = /** @type {HTMLDetailsElement} */ (row.closest('[data-settings-advanced]'));
  const section = /** @type {HTMLElement} */ (document.querySelector('[data-settings-deletion-status]'));
  const area = row.closest('[data-parent-area]');
  const modal = row.closest('[data-settings-modal]');
  const url = new URL(PARENT_ERASURE_PATH, row.dataset.kamuApiOrigin).href;
  /** @param {string} name @returns {HTMLElement} */
  const part = (name) => modal.querySelector(`[data-deletion-${name}]`);
  let userId = '';
  let confirmingFor = '';
  /** @type {{userId: string, operationId: string, statusKey: string} | null} */
  let ticket = null;
  /** The account that `status` and `error` describe. */
  let followedId = '';
  let status = null;
  let readable = false;
  let checking = false;
  /** The status key of a confirmed request that is not sent yet. One confirmation sends one request. */
  let confirmedKey = '';
  /** The server does not know the request in `ticket`, so the reader can confirm it again. */
  let notStarted = false;
  /** @type {'' | 'error' | 'startError' | 'startedElsewhere'} */
  let error = '';
  let timer = 0;
  let wasOpen = false;

  const isOpen = () => !area.hasAttribute('hidden') && modal.getAttribute('aria-hidden') === 'false';

  const readTickets = () => parseErasureTickets(window.localStorage.getItem(PARENT_ERASURE_STORAGE_KEY));

  function saveTicket(next) {
    window.localStorage.setItem(PARENT_ERASURE_STORAGE_KEY, JSON.stringify(withErasureTicket(readTickets(), next)));
  }

  function removeTicket() {
    const left = withoutErasureTicket(readTickets(), ticket);
    ticket = null;
    if (left.length) window.localStorage.setItem(PARENT_ERASURE_STORAGE_KEY, JSON.stringify(left));
    else window.localStorage.removeItem(PARENT_ERASURE_STORAGE_KEY);
  }

  function render() {
    const confirming = Boolean(userId) && confirmingFor === userId;
    const state = status ? copy[status.state] : ticket && !error && !notStarted ? copy.pending : '';
    row.hidden = !userId || !readable || (Boolean(ticket) && !notStarted);
    part('start').hidden = confirming;
    part('confirmation').hidden = !confirming;
    // A browser that blocks storage cannot hold a request, so a signed-out reader has nothing to see here.
    section.hidden = !state && !(error && (userId || readable));
    part('state').textContent = state;
    part('details').hidden = !status;
    part('error').textContent = error ? copy[error] : '';
    if (!status) return;
    part('account').textContent = `${copy.accountLabel}: ${copy.accountStates[status.accountState]}`;
    part('billing').textContent = `${copy.billingLabel}: ${copy.billingStates[status.billingState]}`;
    part('providers').replaceChildren(...status.providerRevocations.map(({ provider, state }) => {
      const line = document.createElement('p');
      line.textContent = `${copy.providerLabels[provider]}: ${copy.providerStates[state]}`;
      return line;
    }));
    part('apple').hidden = !status.providerRevocations.some(({ provider, state }) => provider === 'apple' && state === 'manual_action_required');
    part('sign-in').hidden = status.reason !== 'initiation_required';
    part('request').textContent = status.operationId;
    // Both Kamu records are gone, and only the reader can remove the Apple access.
    part('dismiss').hidden = !ticket || status.billingState !== 'removed';
  }

  function schedule(delay) {
    window.clearTimeout(timer);
    if (isOpen()) timer = window.setTimeout(() => { void check(); }, delay);
  }

  async function check() {
    if (!ticket || checking) return;
    checking = true;
    let delay = 0;
    const followed = ticket;
    followedId = followed.userId;
    const initiate = confirmedKey === followed.statusKey || (status?.reason === 'initiation_required' && userId === followed.userId);
    confirmedKey = '';
    // Another reader can sign in, or this reader can confirm again, before the answer arrives.
    const current = () => ticket?.statusKey === followed.statusKey && !confirmedKey;
    try {
      const next = await requestParentErasure(url, followed, {
        // A confirmed request finishes when the reader closes the page.
        fetchImpl: (address, options) => fetch(address, { ...options, keepalive: options.method === 'POST' }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        digest: (algorithm, data) => crypto.subtle.digest(algorithm, data),
        initiate,
      });
      if (!followed.operationId) {
        const known = { ...followed, operationId: next.operationId };
        saveTicket(known);
        if (current()) ticket = known;
      }
      // Reopening Settings checks the request again.
      if (!isOpen() || !current()) return;
      status = next;
      delay = erasureCheckDelay(next);
      error = '';
      notStarted = false;
      confirmingFor = '';
      if (next.accountState === 'removed' && leaveRemovedAccount(followed.userId)) return;
      if (next.state === 'completed') removeTicket();
    } catch (cause) {
      if (!current()) return;
      const rejection = erasureRejection(followed, cause);
      delay = RETRY_MS;
      if (rejection === 'startedElsewhere') { error = rejection; removeTicket(); }
      // The first request can still be on its way, so the record stays until a second read.
      else if (rejection && notStarted) removeTicket();
      else if (rejection) { error = rejection; notStarted = true; }
      else if (!notStarted) error = 'error';
    } finally {
      checking = false;
      render();
      if (ticket) schedule(current() ? delay : 0);
    }
  }

  /** Load the page again without the removed account, once. The sign-in service then clears its cookies. */
  function leaveRemovedAccount(removedId) {
    if (userId !== removedId || window.history.state?.erasedAccount === removedId) return false;
    const address = new URL(window.location.href);
    address.searchParams.set('settings', 'open');
    window.history.replaceState({ ...window.history.state, erasedAccount: removedId }, '', address);
    window.location.reload();
    return true;
  }

  /** Follow the request that this browser saved, from this page or another one. */
  function resume() {
    confirmedKey = '';
    notStarted = false;
    try {
      ticket = erasureTicketFor(readTickets(), userId);
      readable = true;
      const sameAccount = !userId || userId === followedId;
      // Another page can finish or replace the request that this page shows.
      if (ticket ? ticket.operationId !== status?.operationId : status?.state !== 'completed' || !sameAccount) status = null;
      if (error === 'error' || ticket || !sameAccount) error = '';
    } catch (cause) {
      console.error('Read the saved deletion request', cause);
      ticket = null;
      readable = false;
      error = 'error';
    }
    render();
    void check();
  }

  function start() {
    if (!userId || confirmingFor !== userId || (ticket && !notStarted)) return;
    confirmingFor = '';
    error = '';
    followedId = userId;
    try {
      const started = erasureTicketFor(readTickets(), userId)
        || { userId, operationId: '', statusKey: erasureStatusKey(crypto.getRandomValues(new Uint8Array(32))) };
      status = null;
      // Save before the first request, so a lost response cannot lose the status key.
      saveTicket(started);
      ticket = started;
      notStarted = false;
      confirmedKey = started.statusKey;
    } catch (cause) {
      console.error('Save the deletion request', cause);
      error = 'startError';
    }
    render();
    (ticket ? part('state') : part('start')).focus();
    void check();
  }

  part('start').addEventListener('click', () => { confirmingFor = userId; error = ''; render(); part('keep').focus(); });
  part('keep').addEventListener('click', () => { confirmingFor = ''; render(); part('start').focus(); });
  part('confirm').addEventListener('click', start);
  part('dismiss').addEventListener('click', () => { removeTicket(); resume(); /** @type {HTMLElement} */ (modal.querySelector('.settings-dialog-close')).focus(); });
  advanced.addEventListener('toggle', () => { if (!advanced.open && confirmingFor) { confirmingFor = ''; render(); } });
  observeAuthProfile(document.querySelector(PARENT_AUTH_TARGET), (profile) => {
    const changed = userId !== (profile?.user_id || '');
    userId = profile?.user_id || '';
    if (confirmingFor !== userId) confirmingFor = '';
    if (changed && isOpen()) resume();
    else render();
  });
  const observer = new MutationObserver(() => {
    const open = isOpen();
    if (open === wasOpen) return;
    wasOpen = open;
    if (open) resume();
    else { window.clearTimeout(timer); confirmingFor = ''; confirmedKey = ''; render(); }
  });
  observer.observe(area, { attributes: true, attributeFilter: ['hidden'] });
  observer.observe(modal, { attributes: true, attributeFilter: ['aria-hidden'] });
}
