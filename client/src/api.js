async function request(path, options = {}) {
  const res = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json' }, ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}
export const api = {
  get: p => request(p),
  post: (p, body) => request(p, { method: 'POST', body: body || {} }),
  patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: p => request(p, { method: 'DELETE' })
};
export const fmt = d => d ? new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—';
export const TYPES = ['functional', 'negative', 'boundary', 'security', 'accessibility', 'usability', 'performance', 'compatibility'];
