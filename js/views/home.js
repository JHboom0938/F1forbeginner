(function (global) {
  'use strict';

  function renderHomeView(container, state, navigate) {
    const { dataset } = state;
    const drivers = dataset.drivers || [];
    const leader = drivers[0];
    const p2 = drivers[1];
    const p3 = drivers[2];
    const p4 = drivers[3];
    const p5 = drivers[4];

    const { escapeHtml, formatNumber } = global.F1Meta;
    const spotlightDrivers = drivers.slice(0, 4);

    const p3Gap = p3 && p5 ? p3.points - p5.points : 0;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">2026 F1 賽季概況與車手積分榜</h1>
          <p class="page-subtitle">掌握 2026 賽季目前積分領先者、熱門車手焦點與完整排名走勢。</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn" id="homeGoDriversBtn">瀏覽全部 ${drivers.length} 位車手</button>
          <button class="btn btn-primary" id="homeGoCompareBtn">進入車手比較</button>
        </div>
      </div>

      ${dataset.source === 'snapshot' ? `
        <div class="info-banner">
          <span><strong>目前為離線備援快照模式（卡達站後數據）：</strong>瀏覽器無法即時連線至 Jolpica F1 API（${escapeHtml(dataset.fallbackReason || '離線模式')}）。逐站歷程圖表將在恢復連線並點擊「更新資料」後完整顯示。</span>
          <button class="btn btn-sm" id="bannerRetryApiBtn">重試即時 API</button>
        </div>
      ` : ''}

      <!-- Season KPI Cards -->
      <section class="kpi-grid">
        <div class="kpi-card" style="--kpi-accent: ${leader ? leader.teamColor : '#e10600'}">
          <div class="kpi-label">2026 年度總冠軍領先者</div>
          <div class="kpi-value">${leader ? escapeHtml(leader.name) : '—'}</div>
          <div class="kpi-sub tabular">${leader ? `${leader.team} · ${leader.points} pts · ${leader.wins ?? '—'} 勝` : ''}</div>
        </div>

        <div class="kpi-card" style="--kpi-accent: #3671C6">
          <div class="kpi-label">年度亞軍鎖定</div>
          <div class="kpi-value tabular">${p2 ? escapeHtml(p2.name) : '—'}</div>
          <div class="kpi-sub tabular">${p2 ? `${p2.team} · ${p2.points} pts（落後 ${leader.points - p2.points} 分）` : ''}</div>
        </div>

        <div class="kpi-card" style="--kpi-accent: #f5c542">
          <div class="kpi-label">阿布達比最終戰 P3 激戰</div>
          <div class="kpi-value tabular">${p3 ? `${p3Gap} pts 差距` : '—'}</div>
          <div class="kpi-sub tabular">${p3 && p4 && p5 ? `${p3.code} (${p3.points}) / ${p4.code} (${p4.points}) / ${p5.code} (${p5.points})` : ''}</div>
        </div>

        <div class="kpi-card" style="--kpi-accent: #22c55e">
          <div class="kpi-label">賽季進度</div>
          <div class="kpi-value tabular">${dataset.completedRounds} / ${dataset.totalRounds || 23} 站</div>
          <div class="kpi-sub">最新完成：${escapeHtml(dataset.latestRaceName)}</div>
        </div>
      </section>

      <!-- Featured / Popular Drivers -->
      <div class="card-title" style="margin-bottom: 12px;">
        <span>熱門焦點車手</span>
        <span class="card-badge">點擊卡片查看完整個人表現數據</span>
      </div>
      <section class="featured-grid">
        ${spotlightDrivers.map((d) => `
          <article class="driver-spotlight" data-driver-id="${escapeHtml(d.driverId)}" data-number="#${escapeHtml(d.number)}" style="--team-color: ${d.teamColor}">
            <div class="team-stripe"></div>
            <span class="spotlight-rank tabular">P${d.position} · ${escapeHtml(d.flag)} ${escapeHtml(d.code)}</span>
            <h3 class="spotlight-name">${escapeHtml(d.name)}</h3>
            <p class="spotlight-team">${escapeHtml(d.team)}</p>
            <div class="spotlight-stats tabular">
              <div><span style="color:var(--text-muted);font-size:0.72rem;">積分</span><strong>${d.points}</strong></div>
              <div><span style="color:var(--text-muted);font-size:0.72rem;">分站冠軍</span><strong>${formatNumber(d.wins)}</strong></div>
              <div><span style="color:var(--text-muted);font-size:0.72rem;">頒獎台</span><strong>${formatNumber(d.podiums)}</strong></div>
            </div>
          </article>
        `).join('')}
      </section>

      <!-- Standings Table + Top 10 Bar Chart -->
      <section class="grid-home">
        <div class="card">
          <div class="card-title">
            <span>2026 車手積分榜</span>
            <span class="card-badge">點擊任一列進入 Driver Profile</span>
          </div>
          <div class="table-wrap">
            <table class="data-table tabular">
              <thead>
                <tr>
                  <th>名次</th>
                  <th>車手</th>
                  <th>車隊</th>
                  <th>勝場</th>
                  <th>頒獎台</th>
                  <th>總積分</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                ${drivers.map((d) => {
                  const posClass = d.position <= 3 ? `pos-${d.position}` : '';
                  return `
                    <tr class="clickable-row" data-driver-id="${escapeHtml(d.driverId)}">
                      <td><span class="pos-badge ${posClass}">${d.position}</span></td>
                      <td>
                        <div class="driver-cell">
                          <span class="driver-num">#${escapeHtml(d.number)}</span>
                          <span>${escapeHtml(d.flag)} <strong>${escapeHtml(d.name)}</strong></span>
                        </div>
                      </td>
                      <td>
                        <span class="team-dot" style="background:${d.teamColor}"></span>${escapeHtml(d.team)}
                      </td>
                      <td>${formatNumber(d.wins)}</td>
                      <td>${formatNumber(d.podiums)}</td>
                      <td><strong>${d.points}</strong></td>
                      <td>
                        <button class="btn btn-sm compare-quick-btn" data-compare-id="${escapeHtml(d.driverId)}" title="帶入雙車手比較">比較</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-title">
            <span>Top 10 車手積分分布</span>
            <span class="card-badge">Chart.js 長條圖</span>
          </div>
          <div class="chart-box chart-box-tall">
            <canvas id="homeTopStandingsChart"></canvas>
          </div>
        </div>
      </section>
    `;

    // Bind navigation & row clicks
    container.querySelector('#homeGoDriversBtn')?.addEventListener('click', () => navigate('drivers'));
    container.querySelector('#homeGoCompareBtn')?.addEventListener('click', () => navigate('compare'));
    container.querySelector('#bannerRetryApiBtn')?.addEventListener('click', () => {
      document.getElementById('refreshDataBtn')?.click();
    });

    container.querySelectorAll('.driver-spotlight').forEach((card) => {
      card.addEventListener('click', () => {
        navigate('profile', { driverId: card.dataset.driverId });
      });
    });

    container.querySelectorAll('tr.clickable-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('.compare-quick-btn')) return;
        navigate('profile', { driverId: row.dataset.driverId });
      });
    });

    container.querySelectorAll('.compare-quick-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const selected = btn.dataset.compareId;
        const other = drivers.find((d) => d.driverId !== selected)?.driverId || selected;
        navigate('compare', { d1: selected, d2: other });
      });
    });

    global.F1Charts.renderTopStandingsBar('homeTopStandingsChart', drivers);
  }

  global.F1Views = global.F1Views || {};
  global.F1Views.home = renderHomeView;
})(window);
