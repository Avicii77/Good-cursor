const MAX_EVENTS = 500;

export async function logEvent(name, data = {}) {
  try {
    const { _telemetry } = await chrome.storage.local.get('_telemetry');
    const events = _telemetry ?? [];
    events.push({ name, data, ts: Date.now() });
    if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
    await chrome.storage.local.set({ _telemetry: events });
  } catch {}
}

export async function getEvents() {
  const { _telemetry } = await chrome.storage.local.get('_telemetry');
  return _telemetry ?? [];
}
