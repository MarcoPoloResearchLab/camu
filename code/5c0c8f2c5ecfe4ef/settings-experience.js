// @ts-check

export const EXPERIENCE_COPY = Object.freeze({
  en: {
    settingsTitle: 'Settings',
    settingsOpen: 'Open settings',
    settingsClose: 'Close settings',
    language: 'Language',
    signInWith: 'Sign in with',
    proBody: 'Kamu Tales Pro unlocks the full story catalog.',
    proSignedOut: 'Sign in to subscribe.',
    proChecking: 'Checking your subscription…',
    proActive: 'Subscription active.',
    proInactive: 'Subscription inactive.',
    proUnavailable: 'New subscriptions are currently unavailable.',
    proCheckFailed: 'We could not check your subscription.',
    proSubscribe: 'Subscribe to Pro',
    proManage: 'Manage subscription',
    proRenewal: 'Renews automatically every month until canceled. Your subscription works on the web, iOS, and Android with this account.',
    proLabel: 'Pro',
    proPreview: 'This is the beginning of a Kamu Tales Pro story.',
    proSignIn: 'Already subscribed? Sign in to open the whole story.',
    proKeepListening: 'Subscribe to Pro to keep listening',
    proKeepReading: 'Subscribe to Pro to keep reading',
    proStoriesUnavailable: 'Could not load Pro stories. We will try again when you return.',
    storyInformation: 'Story information',
    englishPage: 'in English',
  },
  ru: {
    settingsTitle: 'Настройки',
    settingsOpen: 'Открыть настройки',
    settingsClose: 'Закрыть настройки',
    language: 'Язык',
    signInWith: 'Войти через',
    proBody: 'Подписка Kamu Tales Pro открывает доступ ко всему каталогу сказок.',
    proSignedOut: 'Войдите, чтобы оформить подписку.',
    proChecking: 'Проверяем подписку…',
    proActive: 'Подписка активна.',
    proInactive: 'Подписка не активна.',
    proUnavailable: 'Оформление новых подписок пока недоступно.',
    proCheckFailed: 'Не удалось проверить подписку.',
    proSubscribe: 'Оформить Pro',
    proManage: 'Управлять подпиской',
    proRenewal: 'Подписка автоматически продлевается каждый месяц, пока вы её не отмените. С этим аккаунтом она действует на сайте, iOS и Android.',
    proLabel: 'Pro',
    proPreview: 'Это начало сказки из Kamu Tales Pro.',
    proSignIn: 'Уже есть подписка? Войдите, чтобы открыть сказку целиком.',
    proKeepListening: 'Оформите подписку Pro, чтобы слушать дальше',
    proKeepReading: 'Оформите подписку Pro, чтобы читать дальше',
    proStoriesUnavailable: 'Не удалось загрузить сказки Pro. Попробуем ещё раз, когда вы вернётесь.',
    storyInformation: 'О сказке',
    englishPage: 'на английском',
  },
  bg: {
    settingsTitle: 'Настройки',
    settingsOpen: 'Отваряне на настройките',
    settingsClose: 'Затваряне на настройките',
    language: 'Език',
    signInWith: 'Вход с',
    proBody: 'Kamu Tales Pro отключва пълния каталог с приказки.',
    proSignedOut: 'Влезте в профила си, за да се абонирате.',
    proChecking: 'Проверяваме абонамента ви…',
    proActive: 'Абонаментът е активен.',
    proInactive: 'Абонаментът не е активен.',
    proUnavailable: 'В момента не могат да се създават нови абонаменти.',
    proCheckFailed: 'Не успяхме да проверим абонамента ви.',
    proSubscribe: 'Абониране за Pro',
    proManage: 'Управление на абонамента',
    proRenewal: 'Абонаментът се подновява автоматично всеки месец, докато не го прекратите. С този акаунт той важи в уебсайта, iOS и Android.',
    proLabel: 'Pro',
    proPreview: 'Това е началото на приказка от Kamu Tales Pro.',
    proSignIn: 'Вече имате абонамент? Влезте в профила си, за да отворите цялата приказка.',
    proKeepListening: 'Абонирайте се за Pro, за да слушате нататък',
    proKeepReading: 'Абонирайте се за Pro, за да четете нататък',
    proStoriesUnavailable: 'Приказките от Pro не се заредиха. Ще опитаме отново, когато се върнете.',
    storyInformation: 'За приказката',
    englishPage: 'на английски',
  },
});

export const POLICY_LINKS = Object.freeze([
  { id: 'privacy', path: 'privacy.html', labels: { ru: 'Конфиденциальность', en: 'Privacy', bg: 'Поверителност' } },
  { id: 'account-deletion', path: 'account-deletion.html', labels: { ru: 'Удаление аккаунта', en: 'Account deletion', bg: 'Изтриване на акаунт' } },
  { id: 'terms', path: 'terms.html', labels: { ru: 'Условия', en: 'Terms', bg: 'Условия' } },
  { id: 'subscription', path: 'subscription.html', labels: { ru: 'Подписка Kamu Tales Pro', en: 'Kamu Tales Pro', bg: 'Абонамент за Kamu Tales Pro' } },
  { id: 'refunds', path: 'refunds.html', labels: { ru: 'Возврат средств', en: 'Refunds', bg: 'Възстановяване на суми' } },
]);

/** The accessible name of the list of policy links. */
export const POLICY_LIST_LABELS = Object.freeze({
  ru: 'Подписка и правила',
  en: 'Subscription and policy links',
  bg: 'Абонамент и правила',
});

/** The text of a policy link, and its accessible name, which tells a reader of another language that the page is in English.
 * @param {{labels: Readonly<Record<string, string>>}} link @param {string} locale @returns {{label: string, name: string}} */
export function policyLinkText({ labels }, locale) {
  const label = labels[locale];
  return { label, name: locale === 'en' ? label : `${label} (${EXPERIENCE_COPY[locale].englishPage})` };
}

/** @typedef {'web' | 'mobile'} SettingsClient */
/** The facts that decide which items a reader sees.
 * @typedef {{signedIn: boolean, nameEditable: boolean, passwordAction: boolean, billingRecords: boolean, deletionRequest: boolean,
 *   subscription: {showSubscribe: boolean, showRestore: boolean, showManage: boolean}}} SettingsState */
/** @typedef {{id: string, shown: (state: SettingsState) => boolean, clients?: readonly SettingsClient[]}} SettingsItem */

/** @param {SettingsState} state */
const signedIn = (state) => state.signedIn;
const always = () => true;

/** Every Settings item on every client, in reading order. An item with no `clients` belongs to all of them.
 * Clients keep their own controls and arrange them with `arrangeSettings`.
 * @type {readonly {id: string, items: readonly SettingsItem[]}[]} */
const SETTINGS_LAYOUT = Object.freeze([
  { id: 'language', items: [{ id: 'language', shown: always }] },
  { id: 'subscription', items: [
    { id: 'plan', shown: always },
    { id: 'subscribe', shown: (state) => state.subscription.showSubscribe },
    // Only the app stores keep purchases on the device account.
    { id: 'restore', shown: (state) => state.subscription.showRestore, clients: ['mobile'] },
    { id: 'manage', shown: (state) => state.subscription.showManage },
  ] },
  { id: 'account', items: [
    // Sign-in choices before sign-in, then the name, the email, and Sign out.
    { id: 'session', shown: always },
    { id: 'password', shown: (state) => state.signedIn && state.passwordAction },
  ] },
  // A closed fold for the less common account actions.
  { id: 'advanced', items: [
    { id: 'display-name', shown: (state) => state.signedIn && state.nameEditable },
    { id: 'account-data', shown: signedIn },
    { id: 'billing-data', shown: (state) => state.signedIn && state.billingRecords },
    { id: 'delete-account', shown: (state) => state.signedIn && !state.deletionRequest },
  ] },
  // The status of a saved request stays outside Advanced, also after its account is gone.
  { id: 'deletion', items: [{ id: 'deletion-status', shown: (state) => state.deletionRequest }] },
  { id: 'policies', items: POLICY_LINKS.map(({ id }) => ({ id: `policy-${id}`, shown: always })) },
]);

/** @param {SettingsClient} client */
function clientLayout(client) {
  return SETTINGS_LAYOUT.map(({ id, items }) => ({ id, items: items.filter((item) => !item.clients || item.clients.includes(client)) }));
}

/** The sections and items that one client offers, in order. @param {SettingsClient} client */
export function settingsSections(client) {
  return clientLayout(client).map(({ id, items }) => ({ id, items: items.map((item) => item.id) }));
}

/** The items that a reader sees in one state, in order, with Advanced open.
 * @param {SettingsClient} client @param {SettingsState} state @returns {string[]} */
export function visibleSettings(client, state) {
  return clientLayout(client).flatMap(({ items }) => items.filter((item) => item.shown(state)).map((item) => item.id));
}

/** Put one client's controls in the shared order. A missing or an extra control is an error.
 * @template T @param {readonly string[]} ids @param {Record<string, T>} controls @returns {[string, T][]} */
export function arrangeSettings(ids, controls) {
  const missing = ids.filter((id) => !Object.hasOwn(controls, id));
  const extra = Object.keys(controls).filter((id) => !ids.includes(id));
  if (missing.length || extra.length) {
    throw new Error(`Settings controls differ from the shared layout. Missing: ${missing.join(', ') || 'none'}. Extra: ${extra.join(', ') || 'none'}.`);
  }
  return ids.map((id) => [id, controls[id]]);
}

/** @param {string | null | undefined} display @param {string | null | undefined} address */
export function accountIdentity(display, address) {
  const name = display?.trim() || '';
  const email = address?.trim() || '';
  return { name: name.toLowerCase() === email.toLowerCase() ? '' : name, email };
}

/** @typedef {'unknown' | 'active' | 'inactive'} EntitlementState */
/** @typedef {'signed-out' | 'checking' | 'unconfirmed' | 'active' | 'inactive' | 'unavailable'} SubscriptionPresentationStatus */
/**
 * @param {{signedIn: boolean, checking: boolean, entitlement: EntitlementState, purchaseReady?: boolean, restoreReady?: boolean, manageReady?: boolean}} state
 */
export function subscriptionPresentation({ signedIn, checking, entitlement, purchaseReady, restoreReady, manageReady }) {
  const status = subscriptionStatus(signedIn, checking, entitlement, purchaseReady);
  return {
    status,
    showSubscribe: status === 'inactive',
    showRestore: signedIn && Boolean(restoreReady),
    showManage: status === 'active' && Boolean(manageReady),
  };
}

/**
 * @param {boolean} signedIn @param {boolean} checking @param {EntitlementState} entitlement @param {boolean | undefined} purchaseReady
 * @returns {SubscriptionPresentationStatus}
 */
function subscriptionStatus(signedIn, checking, entitlement, purchaseReady) {
  if (!signedIn) return checking ? 'checking' : 'signed-out';
  if (entitlement === 'active') return 'active';
  if (checking) return 'checking';
  if (entitlement === 'unknown') return 'unconfirmed';
  return purchaseReady ? 'inactive' : 'unavailable';
}
