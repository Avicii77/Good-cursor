const content = document.getElementById('content');
const clearBtn = document.getElementById('clearBtn');

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.floor((p / 100) * (sorted.length - 1));
  return sorted[idx];
}

function render(events) {
  if (!events.length) {
    content.innerHTML = '<p class="empty">아직 데이터가 없어요. 웹 페이지에서 단어를 hover 해보세요.</p>';
    return;
  }

  const now = Date.now();
  const DAY = 86400000;
  const WEEK = 7 * DAY;

  const recent = events.filter(e => now - e.ts < WEEK);

  const triggered   = recent.filter(e => e.name === 'hover_triggered').length;
  const received    = recent.filter(e => e.name === 'response_received').length;
  const chipClicked = recent.filter(e => e.name === 'chip_clicked').length;
  const latencies   = recent
    .filter(e => e.name === 'response_latency_ms')
    .map(e => e.data.ms)
    .sort((a, b) => a - b);

  const satisfactionRate = received > 0
    ? Math.round((received / Math.max(triggered, received)) * 100)
    : 0;
  const chipRate = received > 0 ? Math.round((chipClicked / received) * 100) : 0;
  const p50 = percentile(latencies, 50);
  const p95 = percentile(latencies, 95);

  // Daily counts (last 7 days)
  const days = Array.from({ length: 7 }, (_, i) => {
    const dayStart = now - (6 - i) * DAY;
    const dayEnd   = dayStart + DAY;
    const label = new Date(dayStart).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
    const count = recent.filter(e => e.name === 'hover_triggered' && e.ts >= dayStart && e.ts < dayEnd).length;
    return { label, count };
  });
  const maxDay = Math.max(...days.map(d => d.count), 1);

  // Token type breakdown
  const typeCount = {};
  recent.filter(e => e.name === 'hover_triggered').forEach(e => {
    const t = e.data.tokenType ?? 'unknown';
    typeCount[t] = (typeCount[t] ?? 0) + 1;
  });

  content.innerHTML = `
    <div class="grid">
      <div class="card"><div class="card-val">${triggered}</div><div class="card-lbl">7일 hover</div></div>
      <div class="card"><div class="card-val">${chipRate}%</div><div class="card-lbl">chip 클릭률</div></div>
      <div class="card"><div class="card-val">${p50 || '—'}<span style="font-size:13px;color:#555">${p50 ? 'ms' : ''}</span></div><div class="card-lbl">latency p50</div></div>
    </div>

    <h2>일별 hover (최근 7일)</h2>
    <table>
      <tr>${days.map(d => `<th style="text-align:center">${d.label}</th>`).join('')}</tr>
      <tr>${days.map(d => `<td style="text-align:center;color:#7c9fff">${d.count}</td>`).join('')}</tr>
    </table>
    ${days.map(d => `<div class="bar-wrap" style="display:inline-block;width:calc(${Math.round(100/7)}% - 6px);margin:4px 3px 0">
      <div class="bar" style="width:${Math.round((d.count/maxDay)*100)}%"></div>
    </div>`).join('')}

    <h2>토큰 타입 분포</h2>
    <table>
      <tr><th>타입</th><th>횟수</th><th>비율</th></tr>
      ${Object.entries(typeCount).sort((a,b) => b[1]-a[1]).map(([t, n]) =>
        `<tr><td>${t}</td><td>${n}</td><td>${Math.round(n/triggered*100)}%</td></tr>`
      ).join('')}
    </table>

    ${latencies.length ? `
    <h2>Latency</h2>
    <table>
      <tr><th>p50</th><th>p95</th><th>샘플</th></tr>
      <tr><td>${p50}ms</td><td>${p95}ms</td><td>${latencies.length}</td></tr>
    </table>` : ''}
  `;
}

chrome.storage.local.get('_telemetry', ({ _telemetry }) => {
  render(_telemetry ?? []);
});

clearBtn.addEventListener('click', () => {
  if (!confirm('통계 데이터를 모두 지울까요?')) return;
  chrome.storage.local.remove('_telemetry', () => {
    render([]);
  });
});
