// -- tooltip state and rendering (content script global) --

let tooltip        = null;
let tooltipOriginX = 0;
let tooltipOriginY = 0;
let triggered      = false;

function removeTooltip() {
  tooltip?.remove();
  tooltip = null;
}

function renderTooltip(x, y, bodyHtml, chips, chipLabels, isLoading = false) {
  removeTooltip();
  tooltip = document.createElement('div');
  tooltip.className = 'gazeai-tooltip' + (isLoading ? ' gazeai-loading' : '');

  const chipHtml = (!isLoading && chips?.length)
    ? `<div class="gazeai-chips">${chips.map(c =>
        `<button class="gazeai-chip" data-intent="${c}">${chipLabels?.[c] ?? c}</button>`
      ).join('')}</div>`
    : '';

  tooltip.innerHTML = `
    <div class="gazeai-header">
      <span class="gazeai-logo">⚡ GazeAI</span>
      ${isLoading ? '' : '<button class="gazeai-close">✕</button>'}
    </div>
    <div class="gazeai-body">${bodyHtml}</div>
    ${chipHtml}
  `;
  document.body.appendChild(tooltip);

  // event delegation for action buttons (e.g. open-popup)
  tooltip.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="open-popup"]');
    if (btn) chrome.runtime.sendMessage({ type: 'OPEN_POPUP' }).catch(() => {});
  });

  const W = 310, H = tooltip.offsetHeight || 120;
  const vw = window.innerWidth, vh = window.innerHeight;
  let left = x + 14, top = y + 14;
  if (left + W > vw) left = x - W - 6;
  if (top + H > vh) top = y - H - 6;
  tooltip.style.left = `${left + window.scrollX}px`;
  tooltip.style.top  = `${top  + window.scrollY}px`;

  tooltipOriginX = x;
  tooltipOriginY = y;

  tooltip.querySelector('.gazeai-close')?.addEventListener('click', () => {
    removeTooltip();
    triggered = false;
  });
}

function updateTooltipBody(html) {
  const el = tooltip?.querySelector('.gazeai-body');
  if (el) el.innerHTML = html;
}

function appendTooltipChips(chips, chipLabels, onChipClick) {
  if (!tooltip || !chips?.length) return;
  let chipsEl = tooltip.querySelector('.gazeai-chips');
  if (!chipsEl) {
    chipsEl = document.createElement('div');
    chipsEl.className = 'gazeai-chips';
    tooltip.appendChild(chipsEl);
  }
  chipsEl.innerHTML = chips.map(c =>
    `<button class="gazeai-chip" data-intent="${c}">${chipLabels?.[c] ?? c}</button>`
  ).join('');
  chipsEl.querySelectorAll('.gazeai-chip').forEach(btn => {
    btn.addEventListener('click', () => onChipClick(btn.dataset.intent));
  });
}

function setupChipListeners(onChipClick) {
  tooltip?.querySelectorAll('.gazeai-chip').forEach(btn => {
    btn.addEventListener('click', () => onChipClick(btn.dataset.intent));
  });
}
