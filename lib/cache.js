const CACHE_TTL = 5 * 60 * 1000;

export async function getCached(key) {
  try {
    const { _cache } = await chrome.storage.session.get('_cache');
    const entry = (_cache ?? {})[key];
    if (!entry || Date.now() - entry.ts > CACHE_TTL) return null;
    return entry.value;
  } catch {
    return null;
  }
}

export async function setCached(key, value) {
  try {
    const { _cache } = await chrome.storage.session.get('_cache');
    const cache = _cache ?? {};
    const now = Date.now();
    for (const k of Object.keys(cache)) {
      if (now - cache[k].ts > CACHE_TTL) delete cache[k];
    }
    cache[key] = { value, ts: now };
    await chrome.storage.session.set({ _cache: cache });
  } catch {}
}
