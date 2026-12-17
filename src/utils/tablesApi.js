import { PAGE_SIZE } from '../config/projects';

function authHeaders(token) {
  return {
    accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    client: `Bearer ${token}`,
  };
}

async function getJson(url, token, signal) {
  const response = await fetch(url, { method: 'GET', headers: authHeaders(token), signal });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Request failed (${response.status}): ${text || response.statusText}`);
  }
  return response.json();
}

export async function fetchContentTypes(apiBase, token, signal) {
  const payload = await getJson(`${apiBase}/content-types/?page_size=${PAGE_SIZE}`, token, signal);
  return Array.isArray(payload?.results) ? payload.results : [];
}

export async function fetchContentTypeFields(apiBase, token, pk, signal) {
  const payload = await getJson(`${apiBase}/content-types/${pk}/`, token, signal);
  return Array.isArray(payload?.results) ? payload.results : [];
}

// Runs `worker` over `items` with at most `limit` in flight at once.
export async function runWithConcurrency(items, limit, worker) {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await worker(items[index], index);
    }
  });
  await Promise.all(runners);
}
