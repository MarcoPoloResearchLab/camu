// @ts-check
import { observeAuthProfile, PARENT_AUTH_TARGET } from './mpr-auth-profile.js';
export const SUBSCRIPTION_VERIFIED_EVENT = 'kamu:subscription:verified';

/** @typedef {{transactionId:string,purchaseUrl:string,status:'open'|'complete'|'ended'}} Checkout */
/** @typedef {{generation:number,userId:string,controller:AbortController}} RequestIdentity */
const CHECKOUTS_PATH = '/api/subscription/checkouts';
const CHECKOUT_RECOVERIES_PATH = '/api/subscription/checkout-recoveries';
const CHECKOUT_SCHEMA = 'kamu.subscription-checkout.v1';
const RECOVERY_SCHEMA = 'kamu.checkout-recovery.v1';
const SUBSCRIPTION_SCHEMA = 'kamu.subscription.v1';
const ENTITLEMENT = 'Kamu Tales Pro';
const PAYMENT_HOST = 'checkout.stripe.com';
const RETURN_PARAMETER = 'session_id';
const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]+$/;
const SESSION_ENVIRONMENTS = { test: 'sandbox', live: 'production' };
const CHECKOUT_COPY = {
  en: {
    startAgain: 'Start a new checkout',
    invalidLink: 'This checkout link is invalid.', signIn: 'Sign in to continue.',
    ready: 'Open checkout to continue.', preparing: 'Preparing checkout.',
    opened: 'Opening the Stripe payment page.', ended: 'This checkout has closed. Open checkout to start again.',
    createFailed: 'Checkout could not start. Try again.', unavailable: 'Web checkout is temporarily unavailable. Try again later.',
    sessionExpired: 'Your session expired. Sign in again to subscribe.',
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
    ready: 'Откройте страницу оплаты, чтобы продолжить.', preparing: 'Готовим страницу оплаты.',
    opened: 'Открываем страницу оплаты Stripe.', ended: 'Это оформление закрыто. Откройте страницу оплаты, чтобы начать заново.',
    createFailed: 'Не удалось начать оформление. Попробуйте ещё раз.', unavailable: 'Оплата на сайте временно недоступна. Попробуйте позже.',
    sessionExpired: 'Срок действия сеанса истёк. Войдите снова, чтобы оформить подписку.',
    creationPending: 'Оформление ещё не завершено. Выберите «Начать оформление заново».',
    preparingAgain: 'Готовим новую страницу оплаты.', recoveryFailed: 'Не удалось начать оформление заново. Попробуйте ещё раз.',
    verifying: 'Проверяем оплату.', verified: 'Оплата подтверждена. Подписка активна.',
    confirmationFailed: 'Не удалось связать оплату с вашим аккаунтом. Напишите на support@mprlab.com.',
    verificationPending: 'Оплата пока не подтверждена. Проверяем автоматически.',
    verificationDelayed: 'Подтверждение оплаты занимает больше времени. Проверим ещё раз, когда вы вернётесь.',
  },
  bg: {
    startAgain: 'Започване на ново плащане',
    invalidLink: 'Връзката за плащане е невалидна.', signIn: 'Влезте в профила си, за да продължите.',
    ready: 'Отворете страницата за плащане, за да продължите.', preparing: 'Подготвяме плащането.',
    opened: 'Отваряме страницата за плащане на Stripe.', ended: 'Тази поръчка е приключена. Отворете страницата за плащане, за да започнете отново.',
    createFailed: 'Плащането не можа да започне. Опитайте отново.', unavailable: 'Плащането през сайта временно е недостъпно. Опитайте по-късно.',
    sessionExpired: 'Сесията ви изтече. Влезте отново, за да се абонирате.',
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
const returnValues = new URL(window.location.href).searchParams.getAll(RETURN_PARAMETER);
const returnedSession = returnValues[0] || '';
const invalidReturn = returnValues.length > 1 || (returnValues.length === 1 && !SESSION_ID.test(returnedSession));
let generation = 0;
let userId = '';
let active = true;
let busy = false;
let verified = false;
let redirecting = false;
let requestId = '';
let recoveryAvailable = false;
let confirmationAttempts = 0;
let confirmationTimer = null;
const MAX_CONFIRMATION_ATTEMPTS = 5;
/** The paid checkout that awaits confirmation.
 * @type {Checkout|null} */ let checkout = null;
/** @type {RequestIdentity|null} */ let request = null;

class CheckoutError extends Error {
  constructor(message, status = 0, code = '') { super(message); this.status = status; this.code = code; }
}

function parentAreaOpen() { return !!root.querySelector('[data-parent-area]:not([hidden])')
  && (!embedded || root.getAttribute('aria-hidden') === 'false'); }
/** @param {RequestIdentity} identity */
function isCurrent(identity) {
  return active && request === identity && identity.generation === generation && identity.userId === userId;
}
function render() {
  start.disabled = !active || !userId || busy || verified || invalidReturn || redirecting || recoveryAvailable || !!checkout;
  recover.hidden = !recoveryAvailable || !!checkout || verified;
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
  userId = nextUserId; busy = false; verified = false; redirecting = false; checkout = null; requestId = ''; recoveryAvailable = false;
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
  clearConfirmationTimer();
  generation++;
  request?.controller.abort(); request = null; busy = false;
  redirecting = false; status.hidden = true; render();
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
  const sessionMode = SESSION_ID.exec(payload?.transactionId)?.[1];
  if (!sessionMode || payload.schema !== CHECKOUT_SCHEMA || payload.environment !== SESSION_ENVIRONMENTS[sessionMode]
    || payload.revenueCatAppUserId !== `tauth:${expectedUserId}` || !['open', 'complete', 'ended'].includes(payload.status)) {
    throw new CheckoutError('Checkout details do not match this account.');
  }
  const url = new URL(payload.purchaseUrl);
  if (url.protocol !== 'https:' || url.host !== PAYMENT_HOST || url.username || url.password) {
    throw new CheckoutError('Checkout returned an invalid payment link.');
  }
  return Object.freeze({ transactionId: payload.transactionId, purchaseUrl: url.href, status: payload.status });
}

function clearConfirmationTimer() {
  if (confirmationTimer !== null) window.clearTimeout(confirmationTimer);
  confirmationTimer = null;
}

function queueConfirmation(delay) {
  clearConfirmationTimer();
  if (!active || !userId || !checkout || verified || !parentAreaOpen() || document.visibilityState !== 'visible') return;
  const identity = { generation, userId };
  confirmationTimer = window.setTimeout(() => {
    confirmationTimer = null;
    if (identity.generation === generation && identity.userId === userId) void confirmPayment();
  }, delay);
}

function recheckOwnedCheckout() {
  if (document.visibilityState !== 'visible' || !parentAreaOpen()) return;
  confirmationAttempts = 0;
  if (!checkout && returnedSession && !invalidReturn) void readReturnedCheckout();
  else queueConfirmation(0);
}
window.addEventListener('online', recheckOwnedCheckout);
window.addEventListener('focus', recheckOwnedCheckout);
document.addEventListener('visibilitychange', recheckOwnedCheckout);

/** Read the checkout that the payment page returned. Only the server decides whether it is paid. */
async function readReturnedCheckout() {
  if (!active || !userId || busy || checkout || redirecting || !parentAreaOpen()) return;
  const identity = { generation, userId, controller: new AbortController() }; request = identity;
  busy = true; show('verifying', copy.verifying); render();
  try {
    const payload = await apiRequest(`${CHECKOUTS_PATH}/${returnedSession}`, 'GET', identity);
    if (!isCurrent(identity)) return;
    const returned = parseCheckout(payload, identity.userId);
    if (returned.transactionId !== returnedSession) throw new CheckoutError('Checkout details do not match this return link.');
    if (returned.status === 'complete') checkout = returned;
    else show('ready', returned.status === 'ended' ? copy.ended : copy.ready);
  } catch (cause) {
    if (isCurrent(identity)) show('error', cause instanceof CheckoutError && cause.status === 401 ? copy.sessionExpired : copy.createFailed);
  } finally {
    if (isCurrent(identity)) {
      busy = false; request = null; render();
      if (checkout) queueConfirmation(0);
    }
  }
}

async function openCheckout() {
  if (!active || !userId || busy || verified || redirecting || checkout || invalidReturn || recoveryAvailable || !parentAreaOpen()) return;
  const identity = { generation, userId, controller: new AbortController() }; request = identity;
  busy = true; show('loading', copy.preparing); render();
  try {
    if (!requestId) requestId = crypto.randomUUID();
    const payload = await apiRequest(CHECKOUTS_PATH, 'POST', identity, { requestId, locale });
    if (!isCurrent(identity)) return;
    const created = parseCheckout(payload, identity.userId);
    if (created.status === 'complete') checkout = created;
    else if (created.status === 'open') {
      redirecting = true; show('open', copy.opened);
      window.location.assign(created.purchaseUrl);
    } else throw new CheckoutError('Checkout has already ended.');
  } catch (cause) {
    if (isCurrent(identity)) {
      const httpStatus = cause instanceof CheckoutError ? cause.status : 0;
      recoveryAvailable = httpStatus === 409 && cause.code === 'checkout_creation_pending';
      // Another tab can replace this reservation. The next attempt needs a new identity.
      if (cause instanceof CheckoutError && cause.code === 'checkout_abandoned') requestId = '';
      if (recoveryAvailable) show('pending', copy.creationPending);
      else show('error', httpStatus === 401 ? copy.sessionExpired : httpStatus >= 500 ? copy.unavailable : copy.createFailed);
    }
  } finally {
    if (isCurrent(identity)) {
      busy = false; request = null; render();
      if (checkout) queueConfirmation(0);
    }
  }
}

async function recoverCheckout() {
  if (!active || !userId || busy || !recoveryAvailable || checkout || !requestId || !parentAreaOpen()) return;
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
  if (!active || !userId || !checkout || busy || verified || !parentAreaOpen()) return;
  const identity = { generation, userId, controller: new AbortController() }; request = identity;
  clearConfirmationTimer(); confirmationAttempts++;
  let retryConfirmation = false;
  busy = true; show('verifying', copy.verifying); render();
  try {
    const payload = await apiRequest(`${CHECKOUTS_PATH}/${checkout.transactionId}/confirmations`, 'POST', identity, {});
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
      else if ([403, 404, 409].includes(httpStatus)) { checkout = null; show('error', copy.confirmationFailed); }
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
