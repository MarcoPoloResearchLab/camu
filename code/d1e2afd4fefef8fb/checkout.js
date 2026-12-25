// @ts-check
import { observeAuthProfile, PARENT_AUTH_TARGET } from './mpr-auth-profile.js';
export const SUBSCRIPTION_VERIFIED_EVENT = 'kamu:subscription:verified';

/** @typedef {{transactionId:string,clientToken:string,environment:'sandbox'|'production',status:'open'|'complete'|'ended'}} Checkout */
/** @typedef {{generation:number,userId:string,controller:AbortController}} RequestIdentity */
const CHECKOUTS_PATH = '/api/subscription/checkouts';
const CHECKOUT_RECOVERIES_PATH = '/api/subscription/checkout-recoveries';
const CHECKOUT_SCHEMA = 'kamu.subscription-checkout.v1';
const RECOVERY_SCHEMA = 'kamu.checkout-recovery.v1';
const SUBSCRIPTION_SCHEMA = 'kamu.subscription.v1';
const ENTITLEMENT = 'Kamu Tales Pro';
const PADDLE_SCRIPT_URL = 'https://cdn.paddle.com/paddle/v2/paddle.js';
const TRANSACTION_PARAMETER = '_ptxn';
const TRANSACTION_ID = /^txn_[a-z0-9]+$/;
const CLIENT_TOKEN_PREFIXES = { sandbox: 'test_', production: 'live_' };
// Paddle checkout has no Bulgarian interface.
const PAYMENT_WINDOW_LOCALES = { en: 'en', ru: 'ru', bg: 'en' };
const CHECKOUT_COPY = {
  en: {
    startAgain: 'Start a new checkout',
    invalidLink: 'This checkout link is invalid.', signIn: 'Sign in to continue.',
    ready: 'Open checkout to continue.', preparing: 'Preparing checkout.',
    opened: 'Complete payment in checkout. Confirmation updates automatically.', ended: 'This checkout has closed. Open checkout to start again.',
    createFailed: 'Checkout could not start. Try again.', unavailable: 'Web checkout is temporarily unavailable. Try again later.',
    sessionExpired: 'Your session expired. Sign in again to subscribe.',
    windowLoadFailed: 'The payment window could not load. Try again or use another browser.',
    windowOpenFailed: 'The payment window could not open. Try again.',
    creationPending: 'Checkout creation is pending. Select Start a new checkout to begin again.',
    preparingAgain: 'Preparing a new checkout.', recoveryFailed: 'A new checkout could not start. Please try again.',
    verifying: 'Verifying payment.', verified: 'Payment verified. Your subscription is active.',
    confirmationFailed: 'This payment could not be linked to your account. Contact support@mprlab.com.',
    verificationPending: 'Payment is not verified yet. We are checking automatically.',
    verificationDelayed: 'Payment confirmation is taking longer. We will check again when you return.',
  },
  ru: {
    startAgain: 'Начать оформление заново',
    invalidLink: 'Ссылка на оплату недействительна.', signIn: 'Войдите, чтобы продолжить.',
    ready: 'Откройте окно оплаты, чтобы продолжить.', preparing: 'Готовим окно оплаты.',
    opened: 'Завершите оплату в открывшемся окне. Подтверждение обновится автоматически.',
    ended: 'Это оформление закрыто. Откройте окно оплаты, чтобы начать заново.',
    createFailed: 'Не удалось начать оформление. Попробуйте ещё раз.', unavailable: 'Оплата на сайте временно недоступна. Попробуйте позже.',
    sessionExpired: 'Срок действия сеанса истёк. Войдите снова, чтобы оформить подписку.',
    windowLoadFailed: 'Не удалось загрузить окно оплаты. Попробуйте ещё раз или откройте сайт в другом браузере.',
    windowOpenFailed: 'Не удалось открыть окно оплаты. Попробуйте ещё раз.',
    creationPending: 'Оформление ещё не завершено. Выберите «Начать оформление заново».',
    preparingAgain: 'Готовим новое окно оплаты.', recoveryFailed: 'Не удалось начать оформление заново. Попробуйте ещё раз.',
    verifying: 'Проверяем оплату.', verified: 'Оплата подтверждена. Подписка активна.',
    confirmationFailed: 'Не удалось связать оплату с вашим аккаунтом. Напишите на support@mprlab.com.',
    verificationPending: 'Оплата пока не подтверждена. Проверяем автоматически.',
    verificationDelayed: 'Подтверждение оплаты занимает больше времени. Проверим ещё раз, когда вы вернётесь.',
  },
  bg: {
    startAgain: 'Започване на ново плащане',
    invalidLink: 'Връзката за плащане е невалидна.', signIn: 'Влезте в профила си, за да продължите.',
    ready: 'Отворете прозореца за плащане, за да продължите.', preparing: 'Подготвяме плащането.',
    opened: 'Завършете плащането в прозореца. Потвърждението се обновява автоматично.',
    ended: 'Тази поръчка е приключена. Отворете прозореца за плащане, за да започнете отново.',
    createFailed: 'Плащането не можа да започне. Опитайте отново.', unavailable: 'Плащането през сайта временно е недостъпно. Опитайте по-късно.',
    sessionExpired: 'Сесията ви изтече. Влезте отново, за да се абонирате.',
    windowLoadFailed: 'Прозорецът за плащане не се зареди. Опитайте отново или отворете сайта в друг браузър.',
    windowOpenFailed: 'Прозорецът за плащане не се отвори. Опитайте отново.',
    creationPending: 'Подготовката на плащането още не е завършила. Изберете „Започване на ново плащане“.',
    preparingAgain: 'Подготвяме ново плащане.', recoveryFailed: 'Новото плащане не можа да започне. Опитайте отново.',
    verifying: 'Проверяваме плащането.', verified: 'Плащането е потвърдено. Абонаментът ви е активен.',
    confirmationFailed: 'Плащането не можа да се свърже с профила ви. Пишете на support@mprlab.com.',
    verificationPending: 'Плащането още не е потвърдено. Проверяваме автоматично.',
    verificationDelayed: 'Потвърждението на плащането се бави. Ще проверим отново, когато се върнете.',
  },
};
const locale = Object.hasOwn(CHECKOUT_COPY, document.documentElement.lang) ? document.documentElement.lang : 'en';
const copy = CHECKOUT_COPY[locale];
const root = /** @type {HTMLElement} */ (document.querySelector('[data-checkout-root]'));
const embedded = root.dataset.checkoutSurface === 'settings';
const start = /** @type {HTMLButtonElement} */ (root.querySelector('[data-checkout-start]'));
const recover = document.createElement('button');
recover.type = 'button'; recover.className = 'parent-open'; recover.dataset.checkoutRecover = '';
recover.textContent = copy.startAgain; recover.hidden = true;
const status = /** @type {HTMLElement} */ (root.querySelector('[data-checkout-status]'));
status.before(recover);
const account = /** @type {HTMLAnchorElement} */ (root.querySelector('[data-checkout-return]'));
const api = new URL(root.dataset.kamuApiOrigin);
const tenant = root.dataset.tauthTenant;
if (!tenant || api.pathname !== '/' || api.search || api.hash
  || (api.protocol !== 'https:' && !(api.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(api.hostname)))) {
  throw new Error('Checkout API configuration is invalid.');
}
const returnValues = new URL(window.location.href).searchParams.getAll(TRANSACTION_PARAMETER);
const returnedTransaction = returnValues[0] || '';
const invalidReturn = returnValues.length > 1 || (returnValues.length === 1 && !TRANSACTION_ID.test(returnedTransaction));
let generation = 0;
let userId = '';
let active = true;
let busy = false;
let verified = false;
let paymentWindowOpen = false;
let requestId = '';
let recoveryAvailable = false;
let confirmationAttempts = 0;
let confirmationTimer = null;
const MAX_CONFIRMATION_ATTEMPTS = 5;
/** The last checkout that this page knows. */
let ownedTransaction = returnedTransaction;
/** The paid checkout that awaits confirmation. */
let paidTransaction = '';
/** @type {Promise<any>|null} */ let paddleLoading = null;
/** @type {Checkout|null} */ let initialized = null;
/** @type {RequestIdentity|null} */ let request = null;

class CheckoutError extends Error {
  constructor(message, status = 0, code = '') { super(message); this.status = status; this.code = code; }
}

function accountReady() { return !!root.querySelector('[data-parent-area]:not([hidden])'); }
function parentAreaOpen() { return accountReady() && (!embedded || root.getAttribute('aria-hidden') === 'false'); }
/** @param {RequestIdentity} identity */
function isCurrent(identity) {
  return active && request === identity && identity.generation === generation && identity.userId === userId;
}
function render() {
  start.disabled = !active || !userId || busy || verified || invalidReturn || paymentWindowOpen || recoveryAvailable || !!paidTransaction;
  recover.hidden = !recoveryAvailable || verified;
  recover.disabled = !active || !userId || busy;
  account.hidden = embedded || !verified;
}
function show(state, message) {
  status.dataset.state = state; status.textContent = message;
  status.hidden = embedded && ['signed-out', 'ready', 'open', 'verified'].includes(state);
}
function resetIdentity(nextUserId) {
  clearConfirmationTimer();
  generation++;
  request?.controller.abort(); request = null;
  closePaymentWindow();
  userId = nextUserId; busy = false; verified = false; ownedTransaction = returnedTransaction; paidTransaction = ''; requestId = ''; recoveryAvailable = false;
  confirmationAttempts = 0;
  show(invalidReturn ? 'error' : userId ? 'ready' : 'signed-out', invalidReturn
    ? copy.invalidLink : userId ? copy.ready : copy.signIn);
  render();
}
observeAuthProfile(document.querySelector(PARENT_AUTH_TARGET), (profile) => {
  const nextUserId = profile?.user_id || '';
  if (nextUserId !== userId) { resetIdentity(nextUserId); recheckOwnedCheckout(); }
});
const settingsObserver = embedded ? new MutationObserver(() => {
  if (root.getAttribute('aria-hidden') !== 'true') { recheckOwnedCheckout(); return; }
  // The confirmation of a paid checkout continues, so that the open page unlocks.
  if (paidTransaction) { closePaymentWindow(); return; }
  clearConfirmationTimer();
  generation++;
  request?.controller.abort(); request = null; busy = false;
  closePaymentWindow(); status.hidden = true; render();
}) : null;
const accountObserver = new MutationObserver(recheckOwnedCheckout);
function observeControls() {
  settingsObserver?.observe(root, { attributes: true, attributeFilter: ['aria-hidden'] });
  for (const area of root.querySelectorAll('[data-parent-area]')) accountObserver.observe(area, { attributes: true, attributeFilter: ['hidden'] });
}
observeControls();
window.addEventListener('pagehide', () => { active = false; settingsObserver?.disconnect(); accountObserver.disconnect(); resetIdentity(''); });
window.addEventListener('pageshow', (event) => {
  if (event.persisted) { active = true; resetIdentity(''); observeControls(); }
});

/** @param {string} path @param {'GET'|'POST'} method @param {RequestIdentity} identity @param {object|null} body */
async function apiRequest(path, method, identity, body = null) {
  const response = await fetch(new URL(path, api).href, {
    method, credentials: 'include', signal: identity.controller.signal,
    headers: { Accept: 'application/json', 'X-TAuth-Tenant': tenant,
      ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    throw new CheckoutError('Checkout could not be verified.', response.status, typeof failure?.error === 'string' ? failure.error : '');
  }
  if (response.status !== (method === 'POST' && [CHECKOUTS_PATH, CHECKOUT_RECOVERIES_PATH].includes(path) ? 201 : 200)) {
    throw new CheckoutError('Checkout returned an invalid response.');
  }
  return response.json();
}

/** @param {any} payload @param {string} expectedUserId @returns {Checkout} */
function parseCheckout(payload, expectedUserId) {
  const { transactionId, clientToken, environment, status: checkoutStatus } = payload || {};
  if (!TRANSACTION_ID.test(transactionId) || payload.schema !== CHECKOUT_SCHEMA
    || payload.revenueCatAppUserId !== `tauth:${expectedUserId}` || !['open', 'complete', 'ended'].includes(checkoutStatus)
    || !Object.hasOwn(CLIENT_TOKEN_PREFIXES, environment) || typeof clientToken !== 'string'
    || !clientToken.startsWith(CLIENT_TOKEN_PREFIXES[environment])) {
    throw new CheckoutError('Checkout details do not match this account.');
  }
  return Object.freeze({ transactionId, clientToken, environment, status: checkoutStatus });
}

async function loadPaddle() {
  if (!paddleLoading) paddleLoading = new Promise((resolve, reject) => {
    const script = document.createElement('script'); script.src = PADDLE_SCRIPT_URL;
    const failed = () => { paddleLoading = null; script.remove(); reject(new CheckoutError('Payment checkout could not load.')); };
    script.onload = () => globalThis.Paddle ? resolve(globalThis.Paddle) : failed();
    script.onerror = failed;
    document.head.append(script);
  });
  return paddleLoading;
}

/** @param {any} paddle @param {Checkout} opened */
function openPaymentWindow(paddle, opened) {
  if (initialized && (initialized.clientToken !== opened.clientToken || initialized.environment !== opened.environment)) {
    throw new CheckoutError('Payment checkout configuration changed. Reload this page.');
  }
  if (!initialized) {
    if (opened.environment === 'sandbox') paddle.Environment.set('sandbox');
    paddle.Initialize({ token: opened.clientToken, eventCallback: paddleEvent });
    initialized = opened;
  }
  paymentWindowOpen = true; show('open', copy.opened);
  paddle.Checkout.open({ transactionId: opened.transactionId, settings: { displayMode: 'overlay', locale: PAYMENT_WINDOW_LOCALES[locale] } });
}

function closePaymentWindow() {
  if (!paymentWindowOpen) return;
  paymentWindowOpen = false;
  globalThis.Paddle.Checkout.close();
}

/** Paddle events only start a server check. They do not prove a payment.
 * @param {any} event */
function paddleEvent(event) {
  if (!active || !userId) return;
  const transactionId = event?.data?.transaction_id;
  // Paddle reports some window failures without transaction data.
  if (event?.name === 'checkout.error' && paymentWindowOpen && (!transactionId || transactionId === ownedTransaction)) {
    paymentWindowOpen = false; show('error', copy.windowOpenFailed); render();
    return;
  }
  if (event?.name === 'checkout.completed' && transactionId && transactionId === ownedTransaction && !paidTransaction) {
    paidTransaction = transactionId; confirmationAttempts = 0; render(); queueConfirmation(0);
  }
  if (event?.name === 'checkout.closed' && paymentWindowOpen) {
    paymentWindowOpen = false; render();
    if (ownedTransaction && !paidTransaction) void readOwnedCheckout();
  }
}

function clearConfirmationTimer() {
  if (confirmationTimer !== null) window.clearTimeout(confirmationTimer);
  confirmationTimer = null;
}

function queueConfirmation(delay) {
  clearConfirmationTimer();
  if (!active || !userId || !paidTransaction || verified || !accountReady() || document.visibilityState !== 'visible') return;
  const identity = { generation, userId };
  confirmationTimer = window.setTimeout(() => {
    confirmationTimer = null;
    if (identity.generation === generation && identity.userId === userId) void confirmPayment();
  }, delay);
}

function recheckOwnedCheckout() {
  if (document.visibilityState !== 'visible' || !(paidTransaction ? accountReady() : parentAreaOpen())) return;
  confirmationAttempts = 0;
  if (!paidTransaction && ownedTransaction && !invalidReturn) void readOwnedCheckout();
  else queueConfirmation(0);
}
window.addEventListener('online', recheckOwnedCheckout);
window.addEventListener('focus', recheckOwnedCheckout);
document.addEventListener('visibilitychange', recheckOwnedCheckout);

/** Read the checkout of a return link or a closed payment window. Only the server decides whether it is paid. */
async function readOwnedCheckout() {
  if (!active || !userId || busy || paidTransaction || paymentWindowOpen || recoveryAvailable || !parentAreaOpen()) return;
  const identity = { generation, userId, controller: new AbortController() }; request = identity;
  busy = true; show('verifying', copy.verifying); render();
  try {
    const payload = await apiRequest(`${CHECKOUTS_PATH}/${ownedTransaction}`, 'GET', identity);
    if (!isCurrent(identity)) return;
    const owned = parseCheckout(payload, identity.userId);
    if (owned.transactionId !== ownedTransaction) throw new CheckoutError('Checkout details do not match this transaction.');
    if (owned.status === 'complete') paidTransaction = owned.transactionId;
    else show('ready', owned.status === 'ended' ? copy.ended : copy.ready);
  } catch (cause) {
    if (isCurrent(identity)) show('error', cause instanceof CheckoutError && cause.status === 401 ? copy.sessionExpired : copy.createFailed);
  } finally {
    if (isCurrent(identity)) {
      busy = false; request = null; render();
      if (paidTransaction) queueConfirmation(0);
    }
  }
}

async function openCheckout() {
  if (!active || !userId || busy || verified || paymentWindowOpen || paidTransaction || invalidReturn || recoveryAvailable || !parentAreaOpen()) return;
  const identity = { generation, userId, controller: new AbortController() }; request = identity;
  busy = true; show('loading', copy.preparing); render();
  let failureMessage = copy.createFailed;
  try {
    if (!requestId) requestId = crypto.randomUUID();
    const payload = await apiRequest(CHECKOUTS_PATH, 'POST', identity, { requestId, locale });
    if (!isCurrent(identity)) return;
    const created = parseCheckout(payload, identity.userId);
    if (created.status === 'ended') throw new CheckoutError('Checkout has already ended.');
    ownedTransaction = created.transactionId;
    if (created.status === 'complete') { paidTransaction = created.transactionId; return; }
    // Paddle.js opens a transaction from the page address by itself. Remove it before the script loads.
    const pageUrl = new URL(window.location.href); pageUrl.searchParams.delete(TRANSACTION_PARAMETER);
    window.history.replaceState(window.history.state, '', pageUrl.href);
    failureMessage = copy.windowLoadFailed;
    const paddle = await loadPaddle();
    if (!isCurrent(identity)) return;
    failureMessage = copy.windowOpenFailed;
    openPaymentWindow(paddle, created);
  } catch (cause) {
    if (isCurrent(identity)) {
      paymentWindowOpen = false;
      const httpStatus = cause instanceof CheckoutError ? cause.status : 0;
      recoveryAvailable = httpStatus === 409 && cause.code === 'checkout_creation_pending';
      // Another tab can replace this reservation. The next attempt needs a new identity.
      if (cause instanceof CheckoutError && cause.code === 'checkout_abandoned') requestId = '';
      if (recoveryAvailable) show('pending', copy.creationPending);
      else show('error', httpStatus === 401 ? copy.sessionExpired : httpStatus >= 500 ? copy.unavailable : failureMessage);
    }
  } finally {
    if (isCurrent(identity)) {
      busy = false; request = null; render();
      if (paidTransaction) queueConfirmation(0);
    }
  }
}

async function recoverCheckout() {
  if (!active || !userId || busy || !recoveryAvailable || !requestId || !parentAreaOpen()) return;
  const identity = { generation, userId, controller: new AbortController() }; request = identity;
  busy = true; show('recovering', copy.preparingAgain); render();
  try {
    const payload = await apiRequest(CHECKOUT_RECOVERIES_PATH, 'POST', identity, { requestId });
    if (!isCurrent(identity)) return;
    if (payload?.schema !== RECOVERY_SCHEMA || payload.recovered !== true) {
      throw new CheckoutError('Checkout recovery returned an invalid response.');
    }
    requestId = ''; recoveryAvailable = false;
    busy = false; request = null; render();
    await openCheckout();
  } catch (cause) {
    if (isCurrent(identity)) show('error', copy.recoveryFailed);
  } finally { if (isCurrent(identity)) { busy = false; request = null; render(); } }
}

async function confirmPayment() {
  if (!active || !userId || !paidTransaction || busy || verified || !accountReady()) return;
  const identity = { generation, userId, controller: new AbortController() }; request = identity;
  clearConfirmationTimer(); confirmationAttempts++;
  let retryConfirmation = false;
  busy = true; show('verifying', copy.verifying); render();
  try {
    const payload = await apiRequest(`${CHECKOUTS_PATH}/${paidTransaction}/confirmations`, 'POST', identity, {});
    if (!isCurrent(identity)) return;
    if (payload?.schema !== SUBSCRIPTION_SCHEMA || payload.revenueCatAppUserId !== `tauth:${identity.userId}`
      || payload.subscription?.active !== true || payload.subscription?.entitlementId !== ENTITLEMENT) {
      throw new CheckoutError('Payment verification is pending.');
    }
    verified = true; show('verified', copy.verified);
    document.dispatchEvent(new CustomEvent(SUBSCRIPTION_VERIFIED_EVENT, { detail: { userId: identity.userId } }));
  } catch (cause) {
    if (isCurrent(identity)) {
      const httpStatus = cause instanceof CheckoutError ? cause.status : 0;
      if (httpStatus === 401) show('error', copy.sessionExpired);
      else if ([403, 404, 409].includes(httpStatus)) { paidTransaction = ''; ownedTransaction = ''; show('error', copy.confirmationFailed); }
      else {
        retryConfirmation = true;
        show('pending', copy.verificationPending);
      }
    }
  } finally {
    if (isCurrent(identity)) {
      busy = false; request = null; render();
      if (retryConfirmation && confirmationAttempts < MAX_CONFIRMATION_ATTEMPTS) queueConfirmation(1000 * (2 ** (confirmationAttempts - 1)));
      else if (retryConfirmation) show('pending', copy.verificationDelayed);
    }
  }
}

start.addEventListener('click', () => { void openCheckout(); });
recover.addEventListener('click', () => { void recoverCheckout(); });
if (invalidReturn) show('error', copy.invalidLink);
render();
