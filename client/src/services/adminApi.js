const API = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

export function saveSession(data) {
  localStorage.setItem('geprek_token', data.token);
  localStorage.setItem('geprek_user', JSON.stringify(data.user));
}
export function clearSession() {
  localStorage.removeItem('geprek_token');
  localStorage.removeItem('geprek_user');
}
export function getSessionUser() {
  try { return JSON.parse(localStorage.getItem('geprek_user') || 'null'); }
  catch { return null; }
}
export async function adminRequest(path, options = {}) {
  const token = localStorage.getItem('geprek_token');
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.message || 'Permintaan gagal.');
  return body;
}
