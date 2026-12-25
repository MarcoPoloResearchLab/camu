// @ts-check
const COPY = Object.freeze({
  en: { failure: 'Account controls could not load. Please try again.' },
  ru: { failure: 'Не удалось открыть настройки. Попробуйте снова.' },
  bg: { failure: 'Настройките не се заредиха. Опитайте отново.' },
});
const copy = COPY[document.documentElement.lang] || COPY.en;
const status = document.createElement('p');
status.dataset.accountControlsStatus = '';
status.setAttribute('role', 'status');
document.body.append(status);
/** @type {null | {generation: number}} */
let pendingAction = null;
let accountOpen = false;
/** @type {Promise<void> | null} */
let identityLoad = null;
const DOCUMENT_STATUS = Object.freeze({ active: 'active', suspended: 'suspended', replacing: 'replacing' });
/** @type {{generation: number, status: 'active' | 'suspended' | 'replacing'}} */
let documentState = { generation: 0, status: DOCUMENT_STATUS.active };
let privilegedRuntimeStarted = false;
/** This record says only that a reader signed in here. It contains no account data. */
const SIGNED_IN_KEY = 'kamu:account:signed-in';
const SIGNED_IN_VALUE = 'true';
/** The page waits this long for the account before it shows the signed-out view. */
const RESTORE_WAIT_MS = 5000;
let restoreTimer = 0;
function isCurrentGeneration(generation) {
  return documentState.status === DOCUMENT_STATUS.active && generation === documentState.generation;
}
function closeAccountArea() {
  accountOpen = false;
  for (const area of document.querySelectorAll('[data-account-area]')) { area.setAttribute('hidden', ''); area.setAttribute('inert', ''); }
}
window.addEventListener('pagehide', () => {
  documentState = { generation: documentState.generation + 1, status: documentState.status === DOCUMENT_STATUS.replacing ? DOCUMENT_STATUS.replacing : DOCUMENT_STATUS.suspended };
  pendingAction = null; status.textContent = '';
  globalThis.KamuSettings?.closeSettingsDialog();
  closeAccountArea();
  for (const frame of document.querySelectorAll('iframe[data-video-src][src]')) { frame.parentElement.querySelector('[data-video-open]').removeAttribute('hidden'); frame.remove(); }
});
window.addEventListener('pageshow', (event) => {
  if (!event.persisted || documentState.status === DOCUMENT_STATUS.replacing) return;
  if (privilegedRuntimeStarted) { documentState = { ...documentState, status: DOCUMENT_STATUS.replacing }; window.location.reload(); return; }
  documentState = { ...documentState, status: DOCUMENT_STATUS.active };
  restoreAccount();
});
/** An explicit click/keyboard activation initiates one action in the current document generation. */
function runAccountAction(action) {
  if (documentState.status !== DOCUMENT_STATUS.active || pendingAction) return;
  const current = { generation: documentState.generation }; pendingAction = current; status.textContent = '';
  try {
    // Invoke synchronously to preserve browser user activation for media.
    Promise.resolve(action(current.generation)).catch(() => {
      if (isCurrentGeneration(current.generation)) status.textContent = copy.failure;
    }).finally(() => { if (pendingAction === current) pendingAction = null; });
  } catch { if (isCurrentGeneration(current.generation)) status.textContent = copy.failure; if (pendingAction === current) pendingAction = null; }
}

async function loadIdentity(generation) {
  if (!isCurrentGeneration(generation)) return;
  const config = /** @type {HTMLScriptElement} */ (document.querySelector('[data-account-identity]'));
  const assets = JSON.parse(config.textContent);
  privilegedRuntimeStarted = true;
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = assets.stylesheet;
  document.head.append(stylesheet);
  for (const src of assets.scripts) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Load account identity asset ${src}`));
      document.head.append(script);
    });
    if (!isCurrentGeneration(generation)) return;
  }
}

async function openAccountArea(generation) {
  if (!isCurrentGeneration(generation)) return;
  // Settings owns the account surface. The shared controller owns session restoration.
  for (const button of document.querySelectorAll('[data-account-connect]')) button.hidden = true;
  if (!identityLoad) identityLoad = loadIdentity(generation);
  for (const button of document.querySelectorAll('[data-account-open]')) button.setAttribute('disabled', '');
  try {
    await identityLoad;
    if (!isCurrentGeneration(generation)) return;
    accountOpen = true;
    for (const area of document.querySelectorAll('[data-account-area]')) {
      area.removeAttribute('hidden');
      area.removeAttribute('inert');
    }
  } catch (cause) {
    if (!isCurrentGeneration(generation)) return;
    identityLoad = null;
    closeAccountArea();
    for (const button of document.querySelectorAll('[data-account-connect]')) button.hidden = false;
    throw cause;
  } finally {
    if (isCurrentGeneration(generation)) {
      for (const button of document.querySelectorAll('[data-account-open]')) button.removeAttribute('disabled');
    }
  }
}

function signedInHere() {
  try { return window.localStorage.getItem(SIGNED_IN_KEY) === SIGNED_IN_VALUE; }
  catch (cause) { console.error('Read the sign-in record', cause); return false; }
}
/** @param {boolean} signedIn */
function recordSignIn(signedIn) {
  try {
    if (signedIn) window.localStorage.setItem(SIGNED_IN_KEY, SIGNED_IN_VALUE);
    else window.localStorage.removeItem(SIGNED_IN_KEY);
  } catch (cause) { console.error('Save the sign-in record', cause); }
}
/** A reader who signed in here keeps the account on each page with Settings. Other visitors start no account service. */
function restoreAccount() {
  const { generation } = documentState;
  if (accountOpen || identityLoad || !isCurrentGeneration(generation) || !document.querySelector('[data-settings-modal]') || !signedInHere()) return;
  document.documentElement.dataset.accountRestoring = '';
  restoreTimer = window.setTimeout(endRestore, RESTORE_WAIT_MS);
  // The reader did not start this load, so the page shows no failure. The next return repeats it.
  openAccountArea(generation).catch((cause) => { console.warn('Restore the account', cause); endRestore(); });
}
/** The account answered, or the page stops waiting for it. */
function endRestore() {
  window.clearTimeout(restoreTimer);
  if (!('accountRestoring' in document.documentElement.dataset)) return;
  delete document.documentElement.dataset.accountRestoring;
  document.dispatchEvent(new CustomEvent('kamu:account:restore-ended'));
}
function signedOut() { recordSignIn(false); endRestore(); }
document.addEventListener('mpr-ui:auth:authenticated', () => { recordSignIn(true); endRestore(); });
document.addEventListener('mpr-ui:auth:unauthenticated', signedOut);
// The shared sign-in controls report a session that ended before this visit only as a changed status.
document.addEventListener('mpr-ui:auth:status-change', (event) => {
  if (/** @type {CustomEvent} */ (event).detail?.status === 'unauthenticated') signedOut();
});
document.addEventListener('mpr-user:logout', signedOut);
for (const event of ['online', 'focus']) window.addEventListener(event, restoreAccount);
restoreAccount();

globalThis.KamuSettings?.initializeSettingsDialog({ onOpen: () => runAccountAction(openAccountArea) });
if (document.querySelector('[data-settings-modal]')?.getAttribute('aria-hidden') === 'false') runAccountAction(openAccountArea);

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const accountOpener = target.closest('[data-account-open], [data-account-connect]');
  if (accountOpener) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (accountOpen) { globalThis.KamuSettings?.openSettingsDialog(); return; }
    runAccountAction(openAccountArea);
    return;
  }
  const video = target.closest('[data-video-open]');
  if (!video) return;
  // The reader asks for the video before the page contacts the video provider.
  runAccountAction(() => openVideo(video));
}, true);

/** @param {Element} button */
function openVideo(button) {
  const template = /** @type {HTMLTemplateElement} */ (button.parentElement.querySelector('[data-video-frame]'));
  const frame = /** @type {HTMLIFrameElement} */ (template.content.querySelector('iframe').cloneNode(true));
  privilegedRuntimeStarted = true;
  frame.name = `kamu-video-${crypto.randomUUID()}`;
  frame.src = frame.dataset.videoSrc;
  button.parentElement.append(frame);
  button.setAttribute('hidden', '');
}
