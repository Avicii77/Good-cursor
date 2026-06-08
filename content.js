console.log('[GazeAI] loaded');

let lastPayload   = null;
let tooltipShownAt = 0;
let activePort    = null;

// -- local telemetry helper (storage write direct, no message round-trip) --

function logLocal(name, data = {}) {
  chrome.storage.local.get('_telemetry').then(({ _telemetry }) => {
    const events = _telemetry ?? [];
    events.push({ name, data, ts: Date.now() });
    if (events.length > 500) events.splice(0, events.length - 500);
    chrome.storage.local.set({ _telemetry: events });
  }).catch(() => {});
}

// -- port-based streaming to background --

function sendExplain(payload, { onChunk, onDone, onError }) {
  // cancel any in-progress stream to avoid stale messages on new tooltip
  activePort?.disconnect();
  activePort = null;

  let port;
  try {
    port = chrome.runtime.connect({ name: 'explain' });
  } catch {
    onError?.('연결 끊김 — 확장 재로드 후 새로고침', 'DISCONNECT');
    return;
  }

  activePort = port;
  port.postMessage({ type: 'EXPLAIN', payload });

  port.onMessage.addListener((msg) => {
    if (port !== activePort) return; // stale port
    switch (msg.type) {
      case 'CHUNK': onChunk?.(msg.chunk); break;
      case 'DONE':  onDone?.(msg);  activePort = null; port.disconnect(); break;
      case 'ERROR': onError?.(msg.error, msg.code); activePort = null; port.disconnect(); break;
    }
  });

  port.onDisconnect.addListener(() => {
    if (activePort === port) activePort = null;
    if (chrome.runtime.lastError) {
      onError?.('연결 끊김 — 확장 재로드 후 새로고침', 'DISCONNECT');
    }
  });
}

// -- error message HTML --

function errorHtml(error, code) {
  if (code === 'EMPTY') {
    return `<span style="color:#888">이해하지 못했어요.</span>`;
  }
  const actionHtml = code === 'AUTH_ERROR' || code === 'NO_KEY'
    ? `<br><button class="gazeai-chip" style="margin-top:6px" data-action="open-popup">설정 열기</button>`
    : '';
  return `<span style="color:#f87171">${error || '오류가 발생했어요.'}</span>${actionHtml}`;
}

// -- chip click handler --

function onChipClick(subIntent) {
  if (!lastPayload) return;
  const bodyEl = tooltip?.querySelector('.gazeai-body');
  const chipsEl = tooltip?.querySelector('.gazeai-chips');
  if (bodyEl) bodyEl.innerHTML = '<span class="gazeai-spinner"></span>';
  if (chipsEl) chipsEl.innerHTML = '';

  logLocal('chip_clicked', { subIntent, tokenType: lastPayload.tokenType });

  let accText = '';
  sendExplain(
    { ...lastPayload, subIntent },
    {
      onChunk: (chunk) => {
        accText += chunk;
        const body = tooltip?.querySelector('.gazeai-body');
        if (body) body.textContent = accText;
      },
      onDone: ({ chips, chipLabels }) => {
        if (chips?.length) appendTooltipChips(chips, chipLabels, onChipClick);
      },
      onError: (error, code) => {
        const body = tooltip?.querySelector('.gazeai-body');
        if (body) body.innerHTML = errorHtml(error, code);
      },
    }
  );
}

// -- main explain trigger --

function triggerExplain({ token, tokenType, context, isRevisit, x, y }) {
  console.log(`[GazeAI] [${tokenType}] →`, token.slice(0, 60));

  renderTooltip(x, y, '<span class="gazeai-spinner"></span>', null, null, true);

  const payload = {
    token, tokenType, context, isRevisit,
    pageHostname: location.hostname,
    pageTitle: document.title,
  };
  lastPayload = payload;
  tooltipShownAt = Date.now();

  logLocal('hover_triggered', { tokenType });

  let accText = '';
  let firstChunk = true;

  sendExplain(payload, {
    onChunk: (chunk) => {
      accText += chunk;
      if (firstChunk) {
        firstChunk = false;
        renderTooltip(x, y, accText, null, null, false);
      } else {
        updateTooltipBody(accText);
      }
    },
    onDone: ({ text, chips, chipLabels }) => {
      if (text) {
        // cache hit — full text at once
        renderTooltip(x, y, text, chips, chipLabels);
        setupChipListeners(onChipClick);
      } else {
        // streaming complete — add chips to existing tooltip
        if (chips?.length) appendTooltipChips(chips, chipLabels, onChipClick);
      }
      logLocal('response_received', { tokenType, ms: Date.now() - tooltipShownAt });
    },
    onError: (error, code) => {
      renderTooltip(x, y, errorHtml(error, code), null, null);
    },
  });
}

// -- dwell and selection event listeners --

window.addEventListener('gazeai:dwell', (e) => {
  const { x, y, isRevisit } = e.detail;
  const tokenResult = getHoveredToken(x, y);
  const elResult    = getTextElement(x, y);
  if (!tokenResult && !elResult) return;

  const token     = tokenResult?.token ?? elResult.text.slice(0, 500);
  const tokenType = tokenResult?.tokenType ?? 'sentence';
  const el        = elResult?.el;

  triggerExplain({ token, tokenType, context: el ? getContext(el) : '', isRevisit, x, y });
});

window.addEventListener('gazeai:selection', (e) => {
  const { token, tokenType, context, x, y } = e.detail;
  triggerExplain({ token, tokenType, context, isRevisit: false, x, y });
});
