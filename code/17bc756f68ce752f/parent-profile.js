// @ts-check
export const PARENT_PROFILE_PATH = '/auth/account';
const INVALID = 'parent_profile_invalid';
const UNAVAILABLE = 'parent_profile_unavailable';

/** Name editing wording for every client. */
export const PARENT_PROFILE_COPY = Object.freeze({
  en: { label: 'Your name', hint: 'Changes are applied when you finish editing. Change your sign-in email with your identity provider.', busy: 'Updating your name…', error: 'Your name could not be updated. Edit it again to retry.' },
  ru: { label: 'Ваше имя', hint: 'Изменения применяются после редактирования. Адрес для входа изменяется у поставщика авторизации.', busy: 'Обновляем ваше имя…', error: 'Не удалось обновить имя. Измените его снова, чтобы повторить попытку.' },
  bg: { label: 'Вашето име', hint: 'Промените се прилагат след редактирането. Адресът за вход се променя при доставчика на удостоверяване.', busy: 'Обновяване на името…', error: 'Името не се обнови. Редактирайте го отново, за да опитате пак.' },
});

/** @typedef {{id: string, name: string, email: string, picture: string, provider: 'tauth'}} ParentProfile */
/** @param {string} url
 * @param {{name: string, userId: string, tenantId: string, fetchImpl: typeof fetch, signal: AbortSignal}} options
 * @returns {Promise<ParentProfile>} */
export async function correctParentProfile(url, { name, userId, tenantId, fetchImpl, signal }) {
  const display = name.trim();
  if (!display || [...display].length > 200 || /[\u0000-\u001f\u007f-\u009f]/.test(name)) throw new Error(INVALID);
  const response = await fetchImpl(url, {
    method: 'PATCH', credentials: 'include', signal,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-TAuth-Tenant': tenantId },
    body: JSON.stringify({ display_name: display }),
  });
  if (!response.ok) throw new Error(UNAVAILABLE);
  let payload;
  try { payload = JSON.parse(await response.text()); } catch { throw new Error(INVALID); }
  const fields = ['display', 'user_id', 'user_email', 'avatar_url', 'roles', 'state'];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)
    || Object.keys(payload).length !== fields.length || fields.some((field) => !Object.hasOwn(payload, field))
    || ['display', 'user_id', 'user_email', 'avatar_url'].some((field) => typeof payload[field] !== 'string')
    || !userId || payload.user_id !== userId || payload.display !== display || payload.state !== 'active'
    || (payload.roles !== null && (!Array.isArray(payload.roles) || payload.roles.some((role) => typeof role !== 'string')))) throw new Error(INVALID);
  return { id: payload.user_id, name: payload.display, email: payload.user_email, picture: payload.avatar_url, provider: 'tauth' };
}
