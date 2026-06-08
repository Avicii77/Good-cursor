const apiKeyInput    = document.getElementById('apiKey');
const saveBtn        = document.getElementById('save');
const statusEl       = document.getElementById('status');
const dwellSlider    = document.getElementById('dwell');
const dwellLabel     = document.getElementById('dwellLabel');
const enabledToggle  = document.getElementById('enabledToggle');
const toggleLabel    = document.getElementById('toggleLabel');

function setToggle(enabled) {
  enabledToggle.checked = enabled;
  toggleLabel.textContent = enabled ? '켜짐' : '꺼짐';
  toggleLabel.style.color = enabled ? '#7c9fff' : '#555';
}

chrome.storage.local.get(['apiKey', 'dwellTime', 'enabled'], (data) => {
  if (data.apiKey) apiKeyInput.value = data.apiKey;
  if (data.dwellTime) {
    dwellSlider.value = data.dwellTime;
    dwellLabel.textContent = (data.dwellTime / 1000).toFixed(1);
  }
  setToggle(data.enabled !== false);
});

enabledToggle.addEventListener('change', () => {
  const enabled = enabledToggle.checked;
  setToggle(enabled);
  chrome.storage.local.set({ enabled });
});

dwellSlider.addEventListener('input', () => {
  dwellLabel.textContent = (dwellSlider.value / 1000).toFixed(1);
  chrome.storage.local.set({ dwellTime: Number(dwellSlider.value) });
});

document.getElementById('statsBtn').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('stats.html') });
});

saveBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  if (key.length < 10) {
    statusEl.style.color = '#ef4444';
    statusEl.textContent = 'API 키를 확인해주세요';
    return;
  }
  chrome.storage.local.set({ apiKey: key }, () => {
    statusEl.style.color = '#22c55e';
    statusEl.textContent = '저장됐어요 ✓';
    setTimeout(() => { statusEl.textContent = ''; }, 2000);
  });
});
