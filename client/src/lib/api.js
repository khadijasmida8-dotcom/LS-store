// One place for every call to the API: adds the login token, sends JSON or FormData, turns errors into exceptions
export const TOKEN_KEY = 'token';

export async function api(path, { method, body, signal } = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const isForm = body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.message || 'Request failed'), { status: res.status, code: data.code, data });
  }
  return data;
}

export const localeOf = (lang) => (lang === 'ar' ? 'ar-TN' : lang === 'fr' ? 'fr-TN' : 'en-GB');
