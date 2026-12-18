(function (global) {
  'use strict';

  function renderProfileView(container, state, navigate) {
    const drivers = state.dataset.drivers || [];
    if (!drivers.length) {
      container.innerHTML = `<div class="card">尚無車手資料。</div>`;
      return;
    }

    const driver = drivers.find((d) => d.driverId === state.selectedDriverId) || drivers[0];
    state.selectedDriverId = driver.driverId;

    const { escapeHtml, formatNumber } = global.F1Meta;
    const history = driver.raceHistory || [];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">車手個人詳細數據檔案 (Driver Profile)</h1>
          <p class="page-subtitle">涵蓋基本資料、賽季統計與逐站排位／完賽表現趨勢。</p>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <select id="profileDriverSelect" class="select-control" aria-label="選擇車手">
            ${drivers.map((d) => `
              <option value="${escapeHtml(d.driverId)}" ${d.driverId === driver.driverId ? 'selected' : ''}>
                P${d.position} · #${escapeHtml(d.number)} ${escapeHtml(d.name)} (${escapeHtml(d.team)})
              </option>
            `).join('')}
          </select>
          <button class="btn btn-primary" id="profileCompareBtn">與其他車手比較</button>
          <button class="btn" id="profileAiBtn">AI 解讀數據</button>
        </div>
      </div>

      <!-- Layer A: Basic Info Hero -->
      <section class="profile-hero" style="--team-color: ${driver.teamColor}">
        <div class="profile-identity">
          <div class="profile-number-box tabular">#${escapeHtml(driver.number)}</div>
          <div>
            <h2 class="profile-name">${escapeHtml(driver.flag)} ${escapeHtml(driver.name)}</h2>
            <div class="profile-tags">
              <span class="team-pill" style="--team-color: ${driver.teamColor}">${escapeHtml(driver.team)}</span>
              <span>代碼：<strong>${escapeHtml(driver.code)}</strong></span>
              <span>國籍：<strong>${escapeHtml(driver.nationality)}</strong></span>
              <span>Team Color：<code>${escapeHtml(driver.teamColor)}</code></span>
            </div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:0.75rem;color:var(--text-secondary);text-transform:uppercase;">Championship Standing</div>
          <div class="tabular" style="font-family:var(--font-display);font-size:2.4rem;font-weight:900;color:${driver.teamColor}">P${driver.position}</div>
          <div class="tabular" style="font-size:0.85rem;color:var(--text-secondary);">${driver.points} 總積分</div>
        </div>
      </section>

      <!-- Layer B & C Summary Tiles -->
      <section class="stat-grid-6 tabular">
        <div class="stat-tile">
          <div class="stat-tile-label">總積分 (Total Points)</div>
          <div class="stat-tile-value">${driver.points}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">分站冠軍 (Wins)</div>
          <div class="stat-tile-value">${formatNumber(driver.wins)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">頒獎台 (Podiums)</div>
          <div class="stat-tile-value">${formatNumber(driver.podiums)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">桿位 (Pole Positions)</div>
          <div class="stat-tile-value">${formatNumber(driver.poles)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">最快單圈 (Fastest Laps)</div>
          <div class="stat-tile-value">${formatNumber(driver.fastestLaps)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">平均完賽名次</div>
          <div class="stat-tile-value">${driver.avgFinish ? `P${formatNumber(driver.avgFinish, 1)}` : '—'}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">平均排位賽名次</div>
          <div class="stat-tile-value">${driver.avgQualifying ? `P${formatNumber(driver.avgQualifying, 1)}` : '—'}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">最佳正賽名次</div>
          <div class="stat-tile-value">${driver.bestFinish ? `P${driver.bestFinish}` : '—'}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">退賽次數 (DNF)</div>
          <div class="stat-tile-value">${formatNumber(driver.dnfCount)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">已記錄分站數</div>
          <div class="stat-tile-value">${history.length}</div>
        </div>
      </section>

      ${state.dataset.source === 'snapshot' ? `
        <div class="info-banner">
          <span>目前為離線備援快照模式，逐站明細僅含已驗證之卡達站（R22）正賽數據；連線至 Jolpica F1 API 後將自動繪製完整逐站表現曲線。</span>
        </div>
      ` : ''}

      <!-- Charts -->
      <section class="grid-2" style="margin-bottom:22px;">
        <div class="card">
          <div class="card-title">
            <span>每站積分與累積積分趨勢</span>
            <span class="card-badge">折線圖 + 長條圖</span>
          </div>
          <div class="chart-box">
            <canvas id="profilePointsChart"></canvas>
          </div>
        </div>
        <div class="card">
          <div class="card-title">
            <span>排位賽 vs 正賽完賽名次走勢</span>
            <span class="card-badge">折線圖 (P1 在最上方)</span>
          </div>
          <div class="chart-box">
            <canvas id="profilePosChart"></canvas>
          </div>
        </div>
      </section>

      <!-- Layer C: Round-by-Round Table -->
      <section class="card">
        <div class="card-title">
          <span>分站詳細成績列表</span>
          <span class="card-badge">${history.length} 站紀錄</span>
        </div>
        <div class="table-wrap">
          <table class="data-table tabular">
            <thead>
              <tr>
                <th>站別</th>
                <th>大獎賽</th>
                <th>排位賽</th>
                <th>正賽完賽</th>
                <th>起跑→完賽差</th>
                <th>單站積分</th>
                <th>狀態</th>
              </tr>
            </thead>
            <tbody>
              ${history.length === 0 ? `
                <tr><td colspan="7" style="text-align:center;color:var(--text-secondary);padding:24px;">此車手尚無分站正賽紀錄。</td></tr>
              ` : history.slice().reverse().map((r) => {
                const delta = (!r.isDNF && r.qualifyingPosition && r.finishPosition)
                  ? r.qualifyingPosition - r.finishPosition
                  : null;
                const deltaText = delta === null ? '—' : delta > 0 ? `+${delta} ▲` : delta < 0 ? `${delta} ▼` : '0';
                const deltaColor = delta > 0 ? 'var(--accent-green)' : delta < 0 ? '#f87171' : 'var(--text-secondary)';
                return `
                  <tr>
                    <td><strong>R${r.round}</strong></td>
                    <td>${escapeHtml(r.raceName)}</td>
                    <td>${r.qualifyingPosition ? `P${r.qualifyingPosition}` : '—'}</td>
                    <td>
                      <span class="pos-badge ${r.finishPosition && r.finishPosition <= 3 ? `pos-${r.finishPosition}` : ''}">
                        ${escapeHtml(r.finishText)}
                      </span>
                      ${r.fastestLap ? '<span title="最快單圈" style="margin-left:6px;color:#c084fc;font-weight:700;">FL</span>' : ''}
                    </td>
                    <td style="color:${deltaColor};font-weight:700;">${deltaText}</td>
                    <td><strong>${r.points}</strong></td>
                    <td style="color:${r.isDNF ? '#f87171' : 'var(--text-secondary)'};">${escapeHtml(r.status)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;

    container.querySelector('#profileDriverSelect')?.addEventListener('change', (e) => {
      navigate('profile', { driverId: e.target.value });
    });

    container.querySelector('#profileCompareBtn')?.addEventListener('click', () => {
      const other = drivers.find((d) => d.driverId !== driver.driverId)?.driverId || driver.driverId;
      navigate('compare', { d1: driver.driverId, d2: other });
    });

    container.querySelector('#profileAiBtn')?.addEventListener('click', () => {
      navigate('ai-analyst', { driverId: driver.driverId });
    });

    global.F1Charts.renderDriverPointsTrend('profilePointsChart', driver);
    global.F1Charts.renderDriverPositionTrend('profilePosChart', driver);
  }

  global.F1Views = global.F1Views || {};
  global.F1Views.profile = renderProfileView;
})(window);
