// -- dwell detection and event handling (content script global) --

const DEFAULT_DWELL     = 1500;
const REVISIT_DWELL     = 400;
const MOVE_THRESHOLD    = 8;
const AUTO_CLOSE_DIST   = 120;
const REREAD_RADIUS     = 130;
const REREAD_WINDOW     = 45000;
const REREAD_MIN_TRAVEL = 200;

let dwellTimer       = null;
let lastX = 0, lastY = 0;
let dwellTime        = DEFAULT_DWELL;
let isEnabled        = true;

const readPoints = [];
let maxTravelFromLast = 0;
let lastPointPageX = 0, lastPointPageY = 0;

function recordReadPoint(px, py) {
  const now = Date.now();
  const dx = px - lastPointPageX, dy = py - lastPointPageY;
  if (readPoints.length > 0 && Math.sqrt(dx*dx + dy*dy) < 60) return;
  readPoints.push({ pageX: px, pageY: py, time: now, explained: false });
  lastPointPageX = px; lastPointPageY = py;
  maxTravelFromLast = 0;
  const cutoff = now - REREAD_WINDOW;
  while (readPoints.length && readPoints[0].time < cutoff) readPoints.shift();
}

function checkReread(px, py) {
  if (maxTravelFromLast < REREAD_MIN_TRAVEL) return false;
  const now = Date.now();
  for (const p of readPoints) {
    if (p.explained) continue;
    if (now - p.time > REREAD_WINDOW) continue;
    const dx = px - p.pageX, dy = py - p.pageY;
    if (Math.sqrt(dx*dx + dy*dy) < REREAD_RADIUS) {
      p.explained = true;
      return true;
    }
  }
  return false;
}

try {
  chrome.storage.local.get(['dwellTime', 'enabled'], (d) => {
    if (!chrome.runtime.lastError) {
      if (d.dwellTime) dwellTime = d.dwellTime;
      if (d.enabled !== undefined) isEnabled = d.enabled;
    }
  });
  chrome.storage.onChanged.addListener((c) => {
    if (c.dwellTime) dwellTime = c.dwellTime.newValue;
    if (c.enabled) {
      isEnabled = c.enabled.newValue;
      if (!isEnabled) removeTooltip();
    }
  });
} catch {}

document.addEventListener('mouseup', (e) => {
  if (!isEnabled) return;
  if (tooltip?.contains(e.target)) return;
  if (e.target.closest('input, textarea, [contenteditable="true"]')) return;

  const sel = window.getSelection();
  const text = sel?.toString().trim();
  if (!text || text.length < 2) return;

  let x = e.clientX, y = e.clientY;
  try {
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (rect.width > 0) { x = rect.right; y = rect.bottom; }
  } catch {}

  const tokenType = classifySelection(text);
  const context = (() => {
    try { return getSelectionContext(sel.getRangeAt(0)); } catch { return ''; }
  })();

  clearTimeout(dwellTimer);
  triggered = true;
  window.dispatchEvent(new CustomEvent('gazeai:selection', {
    detail: { token: text, tokenType, context, x, y },
  }));
});

document.addEventListener('mousemove', (e) => {
  if (e.buttons !== 0) { clearTimeout(dwellTimer); return; }

  const pageX = e.clientX + window.scrollX;
  const pageY = e.clientY + window.scrollY;

  const td = Math.sqrt((pageX - lastPointPageX) ** 2 + (pageY - lastPointPageY) ** 2);
  maxTravelFromLast = Math.max(maxTravelFromLast, td);

  if (tooltip) {
    const dx = e.clientX - tooltipOriginX, dy = e.clientY - tooltipOriginY;
    if (Math.sqrt(dx*dx + dy*dy) > AUTO_CLOSE_DIST) {
      removeTooltip(); triggered = false;
    }
    return;
  }

  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  if (Math.sqrt(dx*dx + dy*dy) < MOVE_THRESHOLD) return;

  lastX = e.clientX; lastY = e.clientY;
  triggered = false;
  clearTimeout(dwellTimer);

  const cx = e.clientX, cy = e.clientY;
  const isRevisit = checkReread(pageX, pageY);
  const delay = isRevisit ? REVISIT_DWELL : dwellTime;

  dwellTimer = setTimeout(() => {
    if (triggered || !isEnabled) return;
    triggered = true;
    if (!isRevisit) recordReadPoint(cx + window.scrollX, cy + window.scrollY);
    window.dispatchEvent(new CustomEvent('gazeai:dwell', {
      detail: { x: cx, y: cy, isRevisit },
    }));
  }, delay);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { removeTooltip(); triggered = false; }
});
