(function (global) {
  'use strict';

  function renderCompareView(container, state, navigate) {
    const drivers = state.dataset.drivers || [];
    if (drivers.length < 2) {
      container.innerHTML = `<div class="card">需要至少兩位車手資料才能進行比較。</div>`;
      return;
    }

    const d1 = drivers.find((d) => d.driverId === state.compareIds[0]) || drivers[0];
    const d2 = drivers.find((d) => d.driverId === state.compareIds[1]) || drivers[1];
    state.compareIds = [d1.driverId, d2.driverId];

    const { escapeHtml, formatNumber } = global.F1Meta;

    // Head-to-head race & qualifying score
    const map1 = new Map((d1.raceHistory || []).map((r) => [r.round, r]));
    const map2 = new Map((d2.raceHistory || []).map((r) => [r.round, r]));
    const sharedRounds = Array.from(map1.keys()).filter((r) => map2.has(r)).sort((a, b) => a - b);

    let raceH2H1 = 0;
    let raceH2H2 = 0;
    let qualH2H1 = 0;
    let qualH2H2 = 0;

    for (const r of sharedRounds) {
      const r1 = map1.get(r);
      const r2 = map2.get(r);
      const pos1 = r1.finishPosition ?? 99;
      const pos2 = r2.finishPosition ?? 99;
      if (pos1 < pos2) raceH2H1 += 1;
      else if (pos2 < pos1) raceH2H2 += 1;

      if (r1.qualifyingPosition && r2.qualifyingPosition) {
        if (r1.qualifyingPosition < r2.qualifyingPosition) qualH2H1 += 1;
        else if (r2.qualifyingPosition < r1.qualifyingPosition) qualH2H2 += 1;
      }
    }

    const metrics = [
      { label: '積分榜名次', v1: d1.position, v2: d2.position, fmt: (v) => `P${v}`, lowerWins: true },
      { label: '總積分 (Points)', v1: d1.points, v2: d2.points, fmt: (v) => String(v), lowerWins: false },
      { label: '分站冠軍 (Wins)', v1: d1.wins, v2: d2.wins, fmt: (v) => formatNumber(v), lowerWins: false },
      { label: '頒獎台 (Podiums)', v1: d1.podiums, v2: d2.podiums, fmt: (v) => formatNumber(v), lowerWins: false },
      { label: '桿位 (Poles)', v1: d1.poles, v2: d2.poles, fmt: (v) => formatNumber(v), lowerWins: false },
      { label: '最快單圈 (FL)', v1: d1.fastestLaps, v2: d2.fastestLaps, fmt: (v) => formatNumber(v), lowerWins: false },
      { label: '平均完賽名次', v1: d1.avgFinish, v2: d2.avgFinish, fmt: (v) => v ? `P${formatNumber(v, 1)}` : '—', lowerWins: true },
      { label: 'DNF 次數', v1: d1.dnfCount, v2: d2.dnfCount, fmt: (v) => formatNumber(v), lowerWins: true },
      { label: '正賽交手勝負', v1: raceH2H1, v2: raceH2H2, fmt: (v) => `${v} 勝`, lowerWins: false },
      { label: '排位賽交手勝負', v1: qualH2H1, v2: qualH2H2, fmt: (v) => `${v} 勝`, lowerWins: false }
    ];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">雙車手數據比較 (Head-to-Head Compare)</h1>
          <p class="page-subtitle">任選兩位 2026 賽季車手，透過關鍵指標、雷達圖與分站趨勢全面對比。</p>
        </div>
      </div>

      <!-- Quick Presets -->
      <div class="preset-pills">
        <button class="preset-btn" data-d1="antonelli" data-d2="max_verstappen">冠亞軍：Antonelli vs Verstappen</button>
        <button class="preset-btn" data-d1="russell" data-d2="hamilton">P3 爭奪：Russell vs Hamilton</button>
        <button class="preset-btn" data-d1="hamilton" data-d2="leclerc">Ferrari 隊內：Hamilton vs Leclerc</button>
        <button class="preset-btn" data-d1="norris" data-d2="piastri">McLaren 隊內：Norris vs Piastri</button>
        <button class="preset-btn" data-d1="antonelli" data-d2="russell">Mercedes 隊內：Antonelli vs Russell</button>
      </div>

      <!-- Driver Selectors -->
      <section class="card compare-selector-card">
        <div style="border-left:4px solid ${d1.teamColor};padding-left:14px;">
          <div style="font-size:0.75rem;color:var(--text-secondary);margin-bottom:6px;">車手 A</div>
          <select id="compareSelect1" class="select-control" style="width:100%;">
            ${drivers.map((d) => `
              <option value="${escapeHtml(d.driverId)}" ${d.driverId === d1.driverId ? 'selected' : ''}>
                P${d.position} · #${escapeHtml(d.number)} ${escapeHtml(d.name)} (${escapeHtml(d.team)})
              </option>
            `).join('')}
          </select>
        </div>

        <div class="vs-badge">VS</div>

        <div style="border-right:4px solid ${d2.teamColor};padding-right:14px;text-align:right;">
          <div style="font-size:0.75rem;color:var(--text-secondary);margin-bottom:6px;">車手 B</div>
          <select id="compareSelect2" class="select-control" style="width:100%;">
            ${drivers.map((d) => `
              <option value="${escapeHtml(d.driverId)}" ${d.driverId === d2.driverId ? 'selected' : ''}>
                P${d.position} · #${escapeHtml(d.number)} ${escapeHtml(d.name)} (${escapeHtml(d.team)})
              </option>
            `).join('')}
          </select>
        </div>
      </section>

      <!-- Metrics + Radar Chart -->
      <section class="grid-2" style="margin-bottom:22px;">
        <div class="card">
          <div class="card-title">
            <span>核心數據對比</span>
            <span class="card-badge">${escapeHtml(d1.code)} vs ${escapeHtml(d2.code)}</span>
          </div>
          <div>
            ${metrics.map((m) => {
              const hasBoth = m.v1 !== null && m.v1 !== undefined && m.v2 !== null && m.v2 !== undefined;
              const win1 = hasBoth && (m.lowerWins ? m.v1 < m.v2 : m.v1 > m.v2);
              const win2 = hasBoth && (m.lowerWins ? m.v2 < m.v1 : m.v2 > m.v1);
              return `
                <div class="compare-metric-row tabular">
                  <div class="metric-val-left ${win1 ? 'metric-winner' : ''}">${escapeHtml(m.fmt(m.v1))}</div>
                  <div class="metric-center-label">${escapeHtml(m.label)}</div>
                  <div class="metric-val-right ${win2 ? 'metric-winner' : ''}">${escapeHtml(m.fmt(m.v2))}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-title">
            <span>六維戰力雷達圖</span>
            <span class="card-badge">Chart.js Radar</span>
          </div>
          <div class="chart-box chart-box-tall">
            <canvas id="compareRadarChart"></canvas>
          </div>
        </div>
      </section>

      <!-- Trend Charts -->
      <section class="grid-2" style="margin-bottom:22px;">
        <div class="card">
          <div class="card-title">
            <span>累積積分追逐曲線</span>
            <span class="card-badge">折線圖</span>
          </div>
          <div class="chart-box">
            <canvas id="comparePointsLineChart"></canvas>
          </div>
        </div>
        <div class="card">
          <div class="card-title">
            <span>每站得分對比</span>
            <span class="card-badge">長條圖</span>
          </div>
          <div class="chart-box">
            <canvas id="compareRacePointsBar"></canvas>
          </div>
        </div>
      </section>
    `;

    const sel1 = container.querySelector('#compareSelect1');
    const sel2 = container.querySelector('#compareSelect2');

    function updateSelection() {
      navigate('compare', { d1: sel1.value, d2: sel2.value });
    }

    sel1?.addEventListener('change', updateSelection);
    sel2?.addEventListener('change', updateSelection);

    function findDriverByKey(key) {
      const norm = key.toLowerCase().replace('max_', '');
      return drivers.find((d) =>
        d.driverId.toLowerCase() === key.toLowerCase() ||
        d.driverId.toLowerCase().includes(norm) ||
        d.name.toLowerCase().includes(norm)
      );
    }

    container.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target1 = findDriverByKey(btn.dataset.d1)?.driverId;
        const target2 = findDriverByKey(btn.dataset.d2)?.driverId;
        if (target1 && target2) {
          navigate('compare', { d1: target1, d2: target2 });
        }
      });
    });

    global.F1Charts.renderCompareRadar('compareRadarChart', d1, d2, drivers);
    global.F1Charts.renderComparePointsChart('comparePointsLineChart', d1, d2);
    global.F1Charts.renderCompareRacePointsBar('compareRacePointsBar', d1, d2);
  }

  global.F1Views = global.F1Views || {};
  global.F1Views.compare = renderCompareView;
})(window);
