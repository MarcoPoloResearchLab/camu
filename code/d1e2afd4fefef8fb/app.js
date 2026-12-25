// @ts-check
import { parseStoryContentGuidance } from './catalog-guidance.js';
import { observeSettingsSubscription } from './settings-subscription.js';
import { EXPERIENCE_COPY } from './settings-experience.js';
const {
  closeSettingsDialog,
  initializeSettingsDialog,
  openSettingsDialog,
} = globalThis.KamuSettings;

const UI_COPY = Object.freeze({
  ru: {
    heroEyebrow: 'Фольклор для взрослых',
    heroTitle: 'Сказки от Каму',
    heroLede: 'Читайте и слушайте сказки со всего света. Выбирайте, какими историями поделиться.',
    stats: {
      clean: 'чистых',
      audio: 'с аудио',
      visual: 'с иллюстрациями',
    },
    heroCard: 'Выбирайте сказку, устраивайтесь поудобнее, и начинайте читать.',
    footerManifest: 'Сказки для чтения и прослушивания.',
    kamuName: 'Каму',
    searchPlaceholder: 'Найти сказку',
    searchSubmit: 'Показать фильтры и сказки',
    aria: {
      stats: 'Сводка каталога',
      heroCard: 'Каму',
      search: 'Поиск сказок',
      searchInput: 'Найти сказку',
      toolbar: 'Библиотека сказок',
      catalog: 'Каталог сказок',
    },
    toolbarLabel: 'Библиотека',
    filters: {
      all: 'Все сказки',
    },
    openStory: (title) => `Открыть ${title}`,
    audioLabel: 'Аудио',
    videoLabel: 'Видео',
    popularityLabel: 'Популярность',
    readTimeLabel: 'Чтение',
    charactersLabel: 'Персонажи',
    readTime: (minutes) => `${minutes} мин чтения`,
    loading: 'Загружаем сказки...',
    loadError: (message) => `Не удалось загрузить каталог: ${message}`,
    empty: 'В этом разделе пока нет сказок.',
  },
  en: {
    heroEyebrow: 'Folklore for adults',
    heroTitle: 'Fairy Tales by Kamu',
    heroLede: 'Read and listen to traditional tales from around the world. Choose which stories to share.',
    stats: {
      clean: 'ready',
      audio: 'audio',
      visual: 'illustrated',
    },
    heroCard: 'Choose a tale, settle in, and start reading.',
    footerManifest: 'Fairy tales to read and listen to.',
    kamuName: 'Kamu',
    searchPlaceholder: 'Find a tale',
    searchSubmit: 'Show filters and tales',
    aria: {
      stats: 'Catalog summary',
      heroCard: 'Kamu',
      search: 'Search fairy tales',
      searchInput: 'Find a tale',
      toolbar: 'Fairy tale library',
      catalog: 'Fairy tale catalog',
    },
    toolbarLabel: 'Library',
    filters: {
      all: 'All tales',
    },
    openStory: (title) => `Open ${title}`,
    audioLabel: 'Audio',
    videoLabel: 'Video',
    popularityLabel: 'Popularity',
    readTimeLabel: 'Read time',
    charactersLabel: 'Characters',
    readTime: (minutes) => `${minutes} min read`,
    loading: 'Loading fairy tales...',
    loadError: (message) => `The catalog could not be loaded: ${message}`,
    empty: 'No fairy tales in this section yet.',
  },
  bg: {
    heroEyebrow: 'Фолклор за възрастни',
    heroTitle: 'Приказки от Каму',
    heroLede: 'Четете и слушайте приказки от цял свят. Изберете кои истории да споделите.',
    stats: {
      clean: 'готови',
      audio: 'с аудио',
      visual: 'с илюстрации',
    },
    heroCard: 'Изберете приказка, настанете се удобно и започнете да четете.',
    footerManifest: 'Приказки за четене и слушане.',
    kamuName: 'Каму',
    searchPlaceholder: 'Намерете приказка',
    searchSubmit: 'Показване на филтрите и приказките',
    aria: {
      stats: 'Обобщение на каталога',
      heroCard: 'Каму',
      search: 'Търсене на приказки',
      searchInput: 'Намерете приказка',
      toolbar: 'Библиотека с приказки',
      catalog: 'Каталог с приказки',
    },
    toolbarLabel: 'Библиотека',
    filters: {
      all: 'Всички приказки',
    },
    openStory: (title) => `Отваряне на „${title}“`,
    audioLabel: 'Аудио',
    videoLabel: 'Видео',
    popularityLabel: 'Популярност',
    readTimeLabel: 'Четене',
    charactersLabel: 'Герои',
    readTime: (minutes) => `${minutes} мин четене`,
    loading: 'Зареждаме приказките...',
    loadError: (message) => `Каталогът не можа да бъде зареден: ${message}`,
    empty: 'В този раздел все още няма приказки.',
  },
});

const DEFAULT_UI_LOCALE = 'ru';
const UI_LOCALES = Object.freeze(['ru', 'en', 'bg']);
const SEARCH_LOCALES = Object.freeze({ ru: 'ru-RU', en: 'en-US', bg: 'bg-BG' });

const DEFAULT_COLLECTION = Object.freeze({
  id: 'all',
  labels: { ru: 'Сказки', en: 'Fairy tales', bg: 'Приказки' },
  shortLabels: { ru: 'Сказки', en: 'Tales', bg: 'Приказки' },
  uiLanguage: 'ru',
  order: 999,
  accent: '#b85d2b',
});

const RUSSIAN_POPULARITY_LABELS = Object.freeze({
  'Very High': 'Очень высокая',
  High: 'Высокая',
  Medium: 'Средняя',
  Low: 'Низкая',
  'Very Low': 'Очень низкая',
});
const CATALOG_EAGER_IMAGE_COUNT = 12;
const SUBSCRIBER_CATALOG_PATH = '/api/catalog/subscriber';
// The free stories wait this long for the previews. Later previews join the catalog when they arrive.
const PREVIEW_WAIT_MS = 1000;
const PREVIEW_CATALOG_SCHEMA = 'kamu.fairy-tales.previews.v1';
const ACCOUNT_SETTINGS_PATH = '/account';
const TAUTH_TENANT_ID = 'kamu';

const state = {
  stories: [],
  filters: [{ id: 'all', labels: { ru: 'Все сказки', en: 'All tales', bg: 'Всички приказки' }, uiLanguage: 'ru' }],
  allFilters: [{ id: 'all', labels: { ru: 'Все сказки', en: 'All tales', bg: 'Всички приказки' }, uiLanguage: 'ru' }],
  collections: new Map(),
  activeFilter: 'all',
  searchExpanded: false,
  searchQuery: '',
  uiLocale: DEFAULT_UI_LOCALE,
  assetPrefix: '',
  catalogSource: 'public',
  publicCatalog: null,
  /** @type {Promise<any> | null} */
  publicCatalogLoad: null,
  previewCatalog: null,
  previewsLoading: false,
  previewsFailed: false,
  authProfile: null,
  backendSession: null,
  subscriptionState: 'signed-out',
  webCheckoutUrl: '',
  webCheckoutUnavailable: false,
  authCatalogRequestId: 0,
};

const catalogMain = document.querySelector('[data-catalog-main]');
const catalogRoot = document.querySelector('[data-catalog-grid]');
const emptyState = document.querySelector('[data-empty-state]');
const manifestContainer = document.querySelector('[data-manifest-url]');
const manifestUrl = manifestContainer?.dataset.manifestUrl || 'data/fairy-tales.manifest.json';
const previewsUrl = manifestUrl.replace('fairy-tales.manifest.json', 'fairy-tales.previews.json');
const previewStatus = document.querySelector('[data-preview-status]');
state.uiLocale = normalizeUiLocale(manifestContainer?.dataset.uiLocale || document.documentElement.lang);
state.assetPrefix = manifestContainer?.dataset.assetPrefix || assetPrefixFromManifestUrl(manifestUrl);

async function initializeCatalog() {
  state.publicCatalogLoad = fetchManifest(manifestUrl).then((manifest) => { state.publicCatalog = manifest; return manifest; });
  restoreCatalogView();
  bindSearch();
  bindAuthCatalog();
  updateSearchVisibility();
  openSettingsModalForAccountRoute();
  try {
    const previews = loadPreviewCatalog();
    const manifest = await state.publicCatalogLoad;
    await Promise.race([previews, new Promise((resolve) => { window.setTimeout(resolve, PREVIEW_WAIT_MS); })]);
    if (state.catalogSource === 'subscriber') return;
    const waiting = state.previewsLoading;
    applyCatalogDocument(manifest, 'public');
    if (!waiting) return;
    await previews;
    if (state.catalogSource === 'public') restorePublicCatalogDocument();
  } catch (error) {
    if (state.catalogSource === 'subscriber') {
      console.warn('Public catalog unavailable after subscriber catalog loaded', error);
      return;
    }
    renderError(error);
  }
}

/** Load the openings of subscriber stories. The free stories stay available when this fails. */
async function loadPreviewCatalog() {
  if (state.previewsLoading || state.previewCatalog) return;
  state.previewsLoading = true;
  try {
    const response = await fetch(previewsUrl);
    if (!response.ok) throw new Error(`Preview catalog failed to load: ${response.status}`);
    const previews = parseCatalogDocument(await response.json(), 'Preview catalog');
    if (previews.schema !== PREVIEW_CATALOG_SCHEMA || previews.stories.some((story) => !['listen', 'read'].includes(story.preview?.mode))) {
      throw new Error('Preview catalog: preview records required.');
    }
    state.previewCatalog = previews;
    state.previewsFailed = false;
  } catch (error) {
    state.previewsFailed = true;
    console.warn('Preview catalog unavailable', error);
  } finally {
    state.previewsLoading = false;
  }
}

async function retryPreviewCatalog() {
  if (!state.previewsFailed || state.previewsLoading || document.visibilityState !== 'visible') return;
  await loadPreviewCatalog();
  if (state.previewCatalog && state.catalogSource === 'public') restorePublicCatalogDocument();
}

function applyCatalogDocument(manifest, source) {
  const nextSource = source === 'subscriber' ? 'subscriber' : 'public';
  if (nextSource === 'public') state.publicCatalog = manifest;
  const visible = nextSource === 'public' && state.previewCatalog
    ? mergePublicAndSubscriberCatalog(manifest, state.previewCatalog)
    : manifest;
  state.catalogSource = nextSource;
  state.stories = Array.isArray(visible?.stories) ? visible.stories : [];
  updateCatalogRuntimeState();
  state.allFilters = Array.isArray(visible?.filters) ? visible.filters : state.allFilters;
  state.collections = new Map((visible?.collections || []).map((collection) => [collection.id, collection]));
  state.filters = filtersForStories(state.allFilters, storiesForCurrentLanguage());
  hydrateFilters();
  bindToolbar();
  updateStats(statsForStories(storiesForCurrentLanguage()));
  renderCatalog();
}

function bindAuthCatalog() {
  document.addEventListener('mpr-user:logout', handleUserLogoutEvent);
  for (const event of ['online', 'focus']) window.addEventListener(event, () => { void retryPreviewCatalog(); });
  document.addEventListener('visibilitychange', () => { void retryPreviewCatalog(); });
  initializeSettingsDialog();
  observeSettingsSubscription(snapshot => {
    if (!snapshot.profile) { restorePublicCatalog(); return; }
    state.authProfile = snapshot.profile;
    state.backendSession = snapshot.session;
    state.webCheckoutUrl = snapshot.checkoutUrl;
    state.webCheckoutUnavailable = snapshot.phase === 'unavailable' && Boolean(snapshot.session);
    if (snapshot.phase === 'loading') {
      state.authCatalogRequestId++;
      restorePublicCatalogDocument();
      setSubscriptionState('signed-in-checking-subscription');
    } else if (snapshot.phase === 'active') {
      void loadAuthenticatedCatalog();
    } else {
      state.authCatalogRequestId++;
      setSubscriptionState(snapshot.session ? 'signed-in-inactive' : 'subscription-check-failed');
      restorePublicCatalogDocument();
    }
  });
}

function openSettingsModalForAccountRoute() {
  if (isAccountSettingsRoute()) openSettingsDialog();
}

function isAccountSettingsRoute() {
  const pathname = String(window.location?.pathname || '');
  const withoutIndex = pathname.replace(/\/index\.html$/i, '');
  const normalized = withoutIndex.replace(/\/+$/, '') || '/';
  return normalized === ACCOUNT_SETTINGS_PATH;
}

function handleUserLogoutEvent() {
  closeSettingsDialog();
  restorePublicCatalog();
  window.setTimeout(clearSignedOutHash, 0);
}

function clearSignedOutHash() {
  if (window.location.hash !== '#signed-out') return;
  try {
    window.history.replaceState(null, document.title, `${window.location.pathname}${window.location.search}`);
  } catch {
    // If history is unavailable, the harmless hash can remain in the URL.
  }
}

function restorePublicCatalog() {
  state.authProfile = null;
  state.backendSession = null;
  state.webCheckoutUrl = '';
  state.webCheckoutUnavailable = false;
  state.authCatalogRequestId += 1;
  setSubscriptionState('signed-out');
  restorePublicCatalogDocument();
}

function restorePublicCatalogDocument() {
  if (state.publicCatalog) applyCatalogDocument(state.publicCatalog, 'public');
}

async function loadAuthenticatedCatalog() {
  const requestId = ++state.authCatalogRequestId;
  setSubscriptionState('subscriber-catalog-loading');
  try {
    // The merge needs both catalogs, and either one can arrive first.
    const [manifest] = await Promise.all([fetchSubscriberCatalog(), state.publicCatalogLoad]);
    if (requestId !== state.authCatalogRequestId || !state.authProfile) return;
    setSubscriptionState('subscriber-catalog-ready');
    applySubscriberCatalogDocument(manifest);
  } catch (error) {
    if (requestId === state.authCatalogRequestId) {
      setSubscriptionState('subscriber-catalog-failed');
      restorePublicCatalogDocument();
      console.warn('Subscriber catalog unavailable', error);
    }
  }
}

function applySubscriberCatalogDocument(manifest) {
  const merged = mergePublicAndSubscriberCatalog(state.publicCatalog, manifest);
  applyCatalogDocument(merged, 'subscriber');
}

function mergePublicAndSubscriberCatalog(publicCatalog, subscriberCatalog) {
  if (!publicCatalog || !Array.isArray(publicCatalog.stories)) {
    throw new Error('Public catalog must be loaded before subscriber catalog.');
  }
  const publicStories = publicCatalog.stories;
  const publicStoryIds = new Set(publicStories.map((story) => story?.storyId).filter(Boolean));
  const subscriberStories = [];
  for (const story of subscriberCatalog?.stories || []) {
    const storyId = story?.storyId;
    if (!storyId) continue;
    if (publicStoryIds.has(storyId)) continue;
    if (story?.access?.tier !== 'subscriber') continue;
    if (subscriberStories.some((candidate) => candidate.storyId === storyId)) {
      throw new Error(`Subscriber catalog duplicates story ${storyId}.`);
    }
    subscriberStories.push(story);
  }
  // The larger catalog knows each language that a collection has.
  const collections = mergeCatalogRecords(subscriberCatalog?.collections, publicCatalog.collections);
  const filters = mergeCatalogRecords(subscriberCatalog?.filters, publicCatalog.filters);
  return {
    ...subscriberCatalog,
    stories: [...publicStories, ...subscriberStories],
    collections,
    filters,
  };
}

function mergeCatalogRecords(preferredRecords = [], otherRecords = []) {
  const byId = new Map();
  for (const record of [...preferredRecords, ...otherRecords]) {
    if (!record?.id || byId.has(record.id)) continue;
    byId.set(record.id, record);
  }
  return [...byId.values()];
}

function bindToolbar() {
  for (const button of filterButtons()) {
    button.addEventListener('click', () => {
      state.activeFilter = button.dataset.filter || 'all';
      for (const candidate of filterButtons()) {
        const isActive = candidate === button;
        candidate.classList.toggle('is-active', isActive);
        candidate.setAttribute('aria-pressed', String(isActive));
      }
      updateUiLanguage();
      renderCatalog();
    });
  }
}

function filterButtons() {
  return [...document.querySelectorAll('[data-filter]')];
}

/** A page with a signed-in reader loads again on Back. Its history entry keeps the search and the filter. */
function restoreCatalogView() {
  const view = window.history.state?.catalogView;
  if (typeof view?.query === 'string' && typeof view.filter === 'string') {
    state.searchQuery = view.query;
    state.activeFilter = view.filter;
    state.searchExpanded = view.expanded === true;
  }
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('a[href]')) return;
    window.history.replaceState({ ...window.history.state,
      catalogView: { query: state.searchQuery, filter: state.activeFilter, expanded: state.searchExpanded } }, '');
  }, true);
}

function bindSearch() {
  const form = document.querySelector('[data-search-form]');
  const input = document.querySelector('[data-search-input]');
  const button = document.querySelector('[data-search-submit]');
  if (!form || !input) return;
  input.value = state.searchQuery;

  input.addEventListener('input', () => {
    state.searchQuery = input.value;
    renderCatalog();
  });

  input.addEventListener('search', () => {
    state.searchQuery = input.value;
    renderCatalog();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    state.searchQuery = input.value;
    completeSearch();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    state.searchQuery = input.value;
    completeSearch();
  });

  button?.addEventListener('click', () => {
    state.searchQuery = input.value;
    if (state.searchQuery.trim()) {
      completeSearch();
      return;
    }
    toggleSearchRows();
  });
}

function completeSearch() {
  state.searchExpanded = false;
  updateSearchVisibility();
  renderCatalog();
}

function toggleSearchRows() {
  state.searchExpanded = !state.searchExpanded;
  updateSearchVisibility();
  renderCatalog();
}

function updateSearchVisibility() {
  if (catalogMain) catalogMain.dataset.searchExpanded = String(state.searchExpanded);
  const filterPanel = document.querySelector('[data-filter-panel]');
  if (filterPanel) filterPanel.hidden = !state.searchExpanded;
  if (catalogRoot) catalogRoot.hidden = false;
}

function hydrateFilters() {
  const toolbar = document.querySelector('.catalog-toolbar');
  if (!toolbar) return;
  for (const button of filterButtons()) {
    button.remove();
  }
  state.filters = filtersForStories(state.allFilters || state.filters, storiesForCurrentLanguage());
  if (state.activeFilter !== 'all' && !state.filters.some((filter) => filter.id === state.activeFilter)) {
    state.activeFilter = 'all';
  }
  const buttons = (state.filters || []).map((filter) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `filter-button${filter.id === state.activeFilter ? ' is-active' : ''}`;
    button.dataset.filter = filter.id;
    button.setAttribute('aria-pressed', String(filter.id === state.activeFilter));
    button.textContent = filterLabel(filter.id);
    return button;
  });
  const label = toolbar.querySelector('[data-toolbar-label]');
  if (label) {
    label.after(...buttons);
  } else {
    toolbar.prepend(...buttons);
  }
}

async function fetchManifest(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Catalog manifest failed to load: ${response.status}`);
  }
  return parseCatalogDocument(await response.json(), 'Public catalog');
}

async function fetchSubscriberCatalog() {
  return parseCatalogDocument(await fetchKamuApiJson(SUBSCRIBER_CATALOG_PATH, 'Subscriber catalog'), 'Subscriber catalog');
}

function parseCatalogDocument(manifest, subject) {
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.stories)) {
    throw new Error(`${subject}: stories array required.`);
  }
  const identities = new Set();
  const stories = manifest.stories.map((story) => {
    if (!story || typeof story !== 'object' || typeof story.storyId !== 'string' || !story.storyId
      || !['en', 'ru', 'bg'].includes(story.language)) throw new Error(`${subject}: invalid story identity.`);
    const identity = `${story.storyId}/${story.language}`;
    if (identities.has(identity)) throw new Error(`${subject}: duplicate story ${identity}.`);
    identities.add(identity);
    const contentGuidance = parseStoryContentGuidance(story, `${subject} ${identity}`);
    return { ...story, contentGuidance };
  });
  return { ...manifest, stories };
}

async function fetchKamuApiJson(path, label) {
  const response = await fetch(kamuApiUrl(path), {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'X-TAuth-Tenant': TAUTH_TENANT_ID,
    },
  });
  if (!response.ok) {
    throw new Error(`${label} failed to load: ${response.status}`);
  }
  return response.json();
}

function kamuApiUrl(path) {
  const loginButton = document.querySelector('mpr-header[data-config-url]');
  const apiOrigin = loginButton?.getAttribute('data-kamu-api-origin') || '';
  const configUrl = loginButton?.getAttribute('data-config-url') || '';
  try {
    const url = new URL(apiOrigin || configUrl || path, window.location.href);
    url.pathname = path;
    url.search = '';
    url.hash = '';
    return url.href;
  } catch {
    return path;
  }
}

function setSubscriptionState(nextState) {
  state.subscriptionState = nextState;
  updateCatalogRuntimeState();
}

function updateCatalogRuntimeState() {
  if (!catalogMain) return;
  catalogMain.dataset.catalogSource = state.catalogSource;
  catalogMain.dataset.subscriptionState = state.subscriptionState;
  catalogMain.dataset.catalogStoryCount = String(state.stories.length);
  catalogMain.dataset.webCheckoutReady = state.webCheckoutUrl ? 'true' : 'false';
  catalogMain.dataset.webCheckoutUnavailable = state.webCheckoutUnavailable ? 'true' : 'false';
}

function updateStats(stats) {
  setStat('total', stats.total);
  setStat('clean', stats.ready ?? stats.clean ?? stats.total);
  setStat('audio', stats.audio);
  setStat('visual', stats.visual);
}

function setStat(name, value) {
  for (const element of document.querySelectorAll(`[data-stat="${name}"]`)) {
    element.textContent = String(value ?? 0);
  }
}

function renderCatalog() {
  if (!catalogRoot) return;
  updateUiLanguage();
  updateSearchVisibility();
  const visibleStories = storiesForCurrentLanguage();
  const stories = visibleStories.filter(matchesActiveFilter).filter(matchesSearchQuery);
  catalogRoot.replaceChildren(...catalogNodesForStories(stories));
  if (emptyState) emptyState.hidden = stories.length > 0;
  if (previewStatus) previewStatus.textContent = state.previewsFailed && state.catalogSource === 'public'
    ? EXPERIENCE_COPY[currentLanguage()].proStoriesUnavailable : '';
}

function matchesActiveFilter(story) {
  if (state.activeFilter === 'all') return true;
  return story.collection === state.activeFilter;
}

function matchesSearchQuery(story) {
  const query = state.searchQuery.trim();
  if (!query) return true;
  const locale = SEARCH_LOCALES[currentLanguage()];
  const haystack = [
    story.title,
    collectionLabel(story.collection),
    story.excerpt,
    story.aboutText,
    ...(story.characters || []),
  ].join(' ');
  return haystack.toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale));
}

function storiesForCurrentLanguage() {
  return state.stories.filter((story) => normalizeUiLocale(story.language) === currentLanguage());
}

function filtersForStories(filters, stories) {
  const collectionIds = new Set((stories || []).map((story) => story.collection).filter(Boolean));
  const baseFilters = Array.isArray(filters) ? filters : [];
  const visibleFilters = baseFilters.filter((filter) => filter.id === 'all' || collectionIds.has(filter.id));
  if (visibleFilters.some((filter) => filter.id === 'all')) return visibleFilters;
  return [{ id: 'all', labels: { ru: 'Все сказки', en: 'All tales', bg: 'Всички приказки' }, uiLanguage: 'ru' }, ...visibleFilters];
}

function statsForStories(stories) {
  const visibleStories = stories || [];
  return {
    total: visibleStories.length,
    ready: visibleStories.length,
    audio: visibleStories.filter((story) => story.media?.audio?.status === 'available').length,
    visual: visibleStories.filter((story) => story.hasStoryboardArt).length,
  };
}

function catalogNodesForStories(stories) {
  if (state.activeFilter !== 'all') {
    return sortedCatalogStories(stories).map((story, index) => createStoryCard(story, index, 2));
  }

  const nodes = [];
  let storyIndex = 0;
  for (const group of collectionGroupsForStories(stories)) {
    nodes.push(createCollectionHeading(group.collection));
    nodes.push(...group.stories.map((story) => createStoryCard(story, storyIndex++)));
  }
  return nodes;
}

function collectionGroupsForStories(stories) {
  const groups = new Map();
  for (const story of stories) {
    const collection = story.collection || 'source_needed';
    if (!groups.has(collection)) groups.set(collection, []);
    groups.get(collection).push(story);
  }

  return [...groups.entries()]
    .sort(([leftCollection], [rightCollection]) => compareCollections(leftCollection, rightCollection))
    .map(([collection, groupStories]) => ({
      collection,
      stories: sortedCatalogStories(groupStories),
    }));
}

function sortedCatalogStories(stories) {
  return stories.slice().sort((left, right) => {
    const mediaDelta = mediaTier(left) - mediaTier(right);
    if (mediaDelta !== 0) return mediaDelta;
    return state.stories.indexOf(left) - state.stories.indexOf(right);
  });
}

function mediaTier(story) {
  if (story.media?.video?.status === 'available') return 0;
  if (story.media?.audio?.status === 'available') return 1;
  return 2;
}

function compareCollections(leftCollection, rightCollection) {
  const leftOrder = collectionRecord(leftCollection).order ?? 999;
  const rightOrder = collectionRecord(rightCollection).order ?? 999;
  if (leftOrder !== rightOrder) return leftOrder - rightOrder;
  return collectionLabel(leftCollection).localeCompare(collectionLabel(rightCollection), currentLanguage());
}

function createCollectionHeading(collection) {
  const heading = document.createElement('section');
  heading.className = 'catalog-culture-heading';
  heading.style.setProperty('--accent', collectionAccent(collection));
  heading.setAttribute('aria-label', collectionLabel(collection));

  const title = document.createElement('h2');
  const link = document.createElement('a');
  link.href = collectionHref(collectionRecord(collection));
  link.textContent = collectionLabel(collection);
  title.append(link);

  heading.append(title);
  return heading;
}

function createStoryCard(story, storyIndex = CATALOG_EAGER_IMAGE_COUNT, headingLevel = 3) {
  const article = document.createElement('article');
  article.className = 'story-card';
  article.style.setProperty('--accent', collectionAccent(story.collection));

  const coverLink = document.createElement('a');
  coverLink.className = 'cover-link';
  coverLink.href = storyHref(story);
  coverLink.setAttribute('aria-label', currentCopy().openStory(story.title));

  const coverImage = createResponsiveImage(story.coverImage || { src: story.coverPath }, story.title, 'story-cover', {
    loading: storyIndex < CATALOG_EAGER_IMAGE_COUNT ? 'eager' : 'lazy',
    fetchpriority: storyIndex < 4 ? 'high' : undefined,
    coverSource: story.coverSource || story.coverImage?.coverSource,
  });

  coverLink.append(coverImage);

  const body = document.createElement('div');
  body.className = 'story-card-body';

  const kicker = document.createElement('div');
  kicker.className = 'story-kicker';
  if (story.preview) {
    const pro = createPill(EXPERIENCE_COPY[currentLanguage()].proLabel);
    pro.className = 'pro-pill';
    kicker.append(pro);
  }
  kicker.append(createPill(collectionLabel(story.collection)));

  for (const pill of mediaPills(story)) {
    kicker.append(createMediaPill(pill));
  }

  const title = document.createElement(headingLevel === 2 ? 'h2' : 'h3');
  const titleLink = document.createElement('a');
  titleLink.href = storyHref(story);
  titleLink.textContent = story.title;
  title.append(titleLink);

  body.append(kicker, title);

  const storyFacts = [
    formatFact(currentCopy().popularityLabel, displayPopularity(story)),
    formatFact(currentCopy().readTimeLabel, estimatedReadTime(story.wordCount)),
  ].filter(Boolean);

  if (storyFacts.length > 0) {
    const facts = document.createElement('p');
    facts.className = 'story-card-facts';
    facts.textContent = storyFacts.join(' · ');
    body.append(facts);
  }

  const characters = compactCharacterList(story.characters);
  if (characters) {
    const heroes = document.createElement('p');
    heroes.className = 'story-card-heroes';
    heroes.textContent = formatFact(currentCopy().charactersLabel, characters);
    body.append(heroes);
  }

  article.append(coverLink, body);
  return article;
}

function createResponsiveImage(image, alt, className, options = {}) {
  const picture = document.createElement('picture');
  for (const sourceData of responsiveSources(image)) {
    const source = document.createElement('source');
    source.type = sourceData.type;
    source.srcset = sourceData.variants
      .slice()
      .sort((a, b) => a.width - b.width)
      .map((variant) => `${assetHref(variant.src)} ${variant.width}w`)
      .join(', ');
    if (sourceData.sizes) source.sizes = sourceData.sizes;
    picture.append(source);
  }

  const img = document.createElement('img');
  img.className = className;
  img.src = assetHref(image.src);
  img.alt = alt;
  img.decoding = 'async';
  if (image.width) img.width = image.width;
  if (image.height) img.height = image.height;
  if (options.loading) img.loading = options.loading;
  if (options.fetchpriority) img.setAttribute('fetchpriority', options.fetchpriority);
  const coverSource = options.coverSource || image.coverSource;
  if (coverSource) img.dataset.coverSource = coverSource;
  picture.append(img);
  return picture;
}

function responsiveSources(image) {
  if (!Array.isArray(image?.variants) || image.variants.length === 0) return [];
  const variantsByType = new Map();
  for (const variant of image.variants) {
    if (!variant.type || !variant.src || !variant.width) continue;
    const variants = variantsByType.get(variant.type) || [];
    variants.push(variant);
    variantsByType.set(variant.type, variants);
  }
  return [...variantsByType.entries()].map(([type, variants]) => ({
    type,
    variants,
    sizes: image.sizes,
  }));
}

function createPill(label) {
  const pill = document.createElement('span');
  pill.textContent = label;
  return pill;
}

function createMediaPill(pill) {
  if (pill.type !== 'audio') return createPill(pill.label);
  const mediaPill = document.createElement('span');
  mediaPill.className = 'media-pill media-pill-audio';
  mediaPill.setAttribute('role', 'img');
  mediaPill.setAttribute('aria-label', pill.label);
  mediaPill.title = pill.label;
  mediaPill.append(createSpeakerIcon());
  return mediaPill;
}

function createSpeakerIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'speaker-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const body = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  body.setAttribute('d', 'M4 9v6h4l5 4V5L8 9H4Z');

  const waveInner = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  waveInner.setAttribute('d', 'M16 9.2a4.2 4.2 0 0 1 0 5.6');

  const waveOuter = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  waveOuter.setAttribute('d', 'M18.4 6.8a7.6 7.6 0 0 1 0 10.4');

  svg.append(body, waveInner, waveOuter);
  return svg;
}

function collectionRecord(collectionId) {
  return state.collections.get(collectionId) || { ...DEFAULT_COLLECTION, id: collectionId || DEFAULT_COLLECTION.id };
}

function collectionLabel(collectionId, language = currentLanguage(), short = false) {
  if (collectionId === 'all') return currentCopy().filters.all;
  const collection = collectionRecord(collectionId);
  const labels = short ? collection.shortLabels : collection.labels;
  return labels?.[language] || labels?.ru || labels?.en || collection.id || currentCopy().filters.all;
}

function filterLabel(filterId) {
  if (filterId === 'all') return currentCopy().filters.all;
  const filter = (state.filters || []).find((candidate) => candidate.id === filterId);
  return filter?.labels?.[currentLanguage()] || filter?.labels?.ru || collectionLabel(filterId, currentLanguage(), true);
}

function collectionAccent(collectionId) {
  return collectionRecord(collectionId).accent || DEFAULT_COLLECTION.accent;
}

function mediaPills(story) {
  const pills = [];
  if (story.media?.audio?.status === 'available') pills.push({ type: 'audio', label: currentCopy().audioLabel });
  if (story.media?.video?.status === 'available') pills.push({ type: 'video', label: currentCopy().videoLabel });
  return pills;
}

function displayPopularity(story) {
  if (!story.popularity) return '';
  if (currentLanguage() !== 'ru') return story.popularity;
  return RUSSIAN_POPULARITY_LABELS[story.popularity] || story.popularity;
}

function formatFact(label, value) {
  return value ? `${label}: ${value}` : '';
}

function estimatedReadTime(wordCount) {
  const minutes = Math.max(1, Math.ceil((wordCount || 0) / 150));
  return currentCopy().readTime(minutes);
}

function compactCharacterList(characters = []) {
  const visibleCharacters = characters.slice(0, 2);
  if (visibleCharacters.length === 0) return '';
  const remaining = characters.length - visibleCharacters.length;
  return `${visibleCharacters.join(', ')}${remaining > 0 ? ` +${remaining}` : ''}`;
}

function currentLanguage() {
  return state.uiLocale;
}

function currentCopy() {
  return UI_COPY[currentLanguage()];
}

function updateUiLanguage() {
  const copy = currentCopy();
  document.documentElement.lang = currentLanguage();
  document.body.classList.toggle('catalog-english', currentLanguage() === 'en');

  setText('[data-i18n="hero-eyebrow"]', copy.heroEyebrow);
  setText('[data-i18n="hero-title"]', copy.heroTitle);
  setText('[data-i18n="hero-lede"]', copy.heroLede);
  setText('[data-i18n="stat-clean"]', copy.stats.clean);
  setText('[data-i18n="stat-audio"]', copy.stats.audio);
  setText('[data-i18n="stat-visual"]', copy.stats.visual);
  setText('[data-i18n="hero-card"]', copy.heroCard);
  setText('[data-i18n="footer-manifest"]', copy.footerManifest);
  updateFilterLabels();
  setText('[data-empty-state]', copy.empty);
  setAttribute('.hero-stats', 'aria-label', copy.aria.stats);
  setAttribute('.hero-card', 'aria-label', copy.aria.heroCard);
  setAttribute('.hero-mascot', 'alt', copy.kamuName);
  setAttribute('[data-search-form]', 'aria-label', copy.aria.search);
  setAttribute('[data-search-input]', 'aria-label', copy.aria.searchInput);
  setAttribute('[data-search-input]', 'placeholder', copy.searchPlaceholder);
  setAttribute('[data-search-submit]', 'aria-label', copy.searchSubmit);
  setAttribute('[data-search-submit]', 'title', copy.searchSubmit);
  setAttribute('.catalog-toolbar', 'aria-label', copy.aria.toolbar);
  setAttribute('[data-toolbar-label]', 'aria-label', copy.toolbarLabel);
  setAttribute('[data-catalog-grid]', 'aria-label', copy.aria.catalog);
}

function normalizeUiLocale(value) {
  return UI_LOCALES.includes(value) ? value : DEFAULT_UI_LOCALE;
}

function storyHref(story) {
  return localizedRuntimeHref(story.localizedPagePaths?.[currentLanguage()] || story.canonicalPagePath || story.pagePath || '');
}

function collectionHref(collection) {
  return localizedRuntimeHref(collection.localizedPagePaths?.[currentLanguage()] || collection.pagePath || `stories/${String(collection.id || '').replace(/_/g, '-')}/index.html`);
}

function localizedRuntimeHref(webPath) {
  return `/${String(webPath || '').replace(/^\/+/, '')}`;
}

function assetHref(webPath) {
  const path = String(webPath || '');
  if (!path || /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(path)) return path;
  return `${state.assetPrefix}${path}`;
}

function assetPrefixFromManifestUrl(url) {
  const path = String(url || '');
  const marker = 'data/fairy-tales.manifest.json';
  if (path.endsWith(marker)) return path.slice(0, -marker.length);
  return '';
}

function updateFilterLabels() {
  for (const button of filterButtons()) {
    button.textContent = filterLabel(button.dataset.filter || 'all');
  }
}

function setText(selector, text) {
  const element = document.querySelector(selector);
  if (element) element.textContent = text;
}

function setAttribute(selector, name, value) {
  const element = document.querySelector(selector);
  if (element) element.setAttribute(name, value);
}

function renderError(error) {
  if (!catalogRoot) return;
  state.searchExpanded = false;
  updateSearchVisibility();
  const message = document.createElement('p');
  message.className = 'catalog-loading';
  message.textContent = currentCopy().loadError(error.message);
  catalogRoot.replaceChildren(message);
}

initializeCatalog();
