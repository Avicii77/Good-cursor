import { buildPrompt, buildUserPrompt, CHIPS, CHIP_LABEL } from './lib/prompt.js';
import { inferDomain } from './lib/domain.js';
import { getCached, setCached } from './lib/cache.js';
import { streamGroq } from './lib/api.js';
import { logEvent } from './lib/telemetry.js';

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== 'explain') return;
  port.onMessage.addListener(async (msg) => {
    if (msg.type !== 'EXPLAIN') return;
    try {
      await handleExplain(msg.payload, port);
    } catch (e) {
      try { port.postMessage({ type: 'ERROR', error: e.message, code: 'API_ERROR' }); } catch {}
    }
  });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'OPEN_POPUP') {
    chrome.action.openPopup().catch(() => {});
  }
  if (msg.type === 'LOG_EVENT') {
    logEvent(msg.name, msg.data ?? {});
  }
  return false;
});

async function handleExplain(payload, port) {
  const { token, tokenType, context, isRevisit, pageHostname, subIntent } = payload;

  const cacheKey = `${pageHostname}::${token}::${subIntent ?? 'main'}`;
  const cached = await getCached(cacheKey);
  if (cached) {
    port.postMessage({ type: 'DONE', text: cached.text, chips: cached.chips, chipLabels: cached.chipLabels });
    return;
  }

  const { apiKey } = await chrome.storage.local.get('apiKey');
  if (!apiKey) {
    port.postMessage({ type: 'ERROR', error: 'API 키 없음. 팝업에서 설정해주세요.', code: 'NO_KEY' });
    return;
  }

  const domain = inferDomain(pageHostname);
  const systemPrompt = buildPrompt({ domain, tokenType, isRevisit, subIntent });

  const userPrompt = buildUserPrompt({ tokenType, token, context, subIntent });

  const maxTokens = subIntent === 'deep'
    ? 200
    : (tokenType === 'sentence' || tokenType === 'abbrev' ? 120 : 80);

  const startTs = Date.now();
  let fullText = '';
  let firstChunk = true;

  let disconnected = false;
  port.onDisconnect.addListener(() => { disconnected = true; });

  function safePost(msg) {
    if (disconnected) return false;
    try { port.postMessage(msg); return true; } catch { return false; }
  }

  try {
    for await (const chunk of streamGroq(apiKey, systemPrompt, userPrompt, maxTokens)) {
      if (disconnected) return; // port closed by content script — stop early
      fullText += chunk;
      if (firstChunk) {
        firstChunk = false;
        await logEvent('response_latency_ms', { ms: Date.now() - startTs, tokenType });
      }
      safePost({ type: 'CHUNK', chunk });
    }

    if (!fullText.trim()) {
      safePost({ type: 'ERROR', error: '', code: 'EMPTY' });
      return;
    }

    const chips = subIntent ? [] : (CHIPS[tokenType] ?? CHIPS.word);
    safePost({ type: 'DONE', chips, chipLabels: CHIP_LABEL });

    await setCached(cacheKey, { text: fullText, chips, chipLabels: CHIP_LABEL });
    await logEvent('response_received', { tokenType, subIntent: subIntent ?? null });

  } catch (e) {
    const status = e.status ?? 0;
    let error = e.message;
    let code = 'API_ERROR';

    if (status === 429) {
      error = '잠시 후 다시 시도해주세요 (Groq 분당 한도)';
      code = 'RATE_LIMIT';
    } else if (status === 401) {
      error = 'API 키를 확인해주세요';
      code = 'AUTH_ERROR';
    } else if (!navigator.onLine) {
      error = '오프라인 상태입니다. 연결 후 다시 시도해주세요.';
      code = 'OFFLINE';
    }

    safePost({ type: 'ERROR', error, code });
  }
}
