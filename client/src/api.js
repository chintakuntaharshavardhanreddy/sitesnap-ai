const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function request(path, options) {
  const response = await fetch(`${API}${path}`, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

export function createJob(config) {
  return request('/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config)
  });
}
export function getJob(id) { return request(`/jobs/${encodeURIComponent(id)}`); }
export function assetUrl(id, mode, filename) {
  return `${API}/jobs/${encodeURIComponent(id)}/screenshots/${mode}/${encodeURIComponent(filename)}`;
}
export function downloadUrl(id, type) {
  return `${API}/jobs/${encodeURIComponent(id)}/download/${type}`;
}
