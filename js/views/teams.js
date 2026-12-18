(function (global) {
  'use strict';

  function renderTeamsView(container, state, navigate) {
    const constructors = state.dataset.constructors || [];
    const { escapeHtml, formatNumber } = global.F1Meta;

    const powerUnits = Array.from(new Set(constructors.map((c) => c.powerUnit).filter((p) => p && p !== '—')));
    const selectedPU = state.teamsPowerUnitFilter || 'all';

    const leaderTeam = constructors[0];
    const p3Team = constructors[2];
    const p4Team = constructors[3];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">2026 F1 車隊介紹與製造商積分榜</h1>
          <p class="page-subtitle">瀏覽 11 支 2026 參賽車隊的動力單元配置、隊史焦點、車手陣容與隊友對比入口。</p>
        </div>
        <span class="card-badge tabular">共 ${constructors.length} 支車隊</span>
      </div>

      <!-- Highlight KPI Row -->
      <section class="kpi-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
        <div class="kpi-card" style="--kpi-accent: ${leaderTeam ? leaderTeam.color : '#27F4D2'}">
          <div class="kpi-label">2026 車隊總冠軍</div>
          <div class="kpi-value">${leaderTeam ? escapeHtml(leaderTeam.name) : '—'}</div>
          <div class="kpi-sub tabular">${leaderTeam ? `${leaderTeam.points} 積分 · ${leaderTeam.wins} 勝 · 動力：${escapeHtml(leaderTeam.powerUnit)}` : ''}</div>
        </div>

        <div class="kpi-card" style="--kpi-accent: #FF8000">
          <div class="kpi-label">車隊榜 P3 焦點對決</div>
          <div class="kpi-value tabular">${p3Team && p4Team ? `${p3Team.name} vs ${p4Team.name}` : '—'}</div>
          <div class="kpi-sub tabular">${p3Team && p4Team ? `${p3Team.points} vs ${p4Team.points} 積分` : ''}</div>
        </div>

        <div class="kpi-card" style="--kpi-accent: #F50537">
          <div class="kpi-label">2026 新制重點陣容</div>
          <div class="kpi-value">Audi 廠隊 &amp; Cadillac 新軍</div>
          <div class="kpi-sub">5 家動力單元供應商（Mercedes / Ferrari / RB Ford / Audi / Honda）</div>
        </div>
      </section>

      <!-- Standings Table + Chart -->
      <section class="grid-home" style="margin-bottom:24px;">
        <div class="card">
          <div class="card-title">
            <span>2026 車隊積分榜 (Constructors' Standings)</span>
            <span class="card-badge">點擊隊名跳至車隊卡片</span>
          </div>
          <div class="table-wrap">
            <table class="data-table tabular">
              <thead>
                <tr>
                  <th>名次</th>
                  <th>車隊</th>
                  <th>動力單元</th>
                  <th>勝場</th>
                  <th>頒獎台</th>
                  <th>總積分</th>
                </tr>
              </thead>
              <tbody>
                ${constructors.map((c) => {
                  const posClass = c.position <= 3 ? `pos-${c.position}` : '';
                  return `
                    <tr class="clickable-row team-row-jump" data-team-id="${escapeHtml(c.id)}">
                      <td><span class="pos-badge ${posClass}">${c.position}</span></td>
                      <td>
                        <span class="team-dot" style="background:${c.color}"></span>
                        <strong>${escapeHtml(c.name)}</strong>
                      </td>
                      <td style="color:var(--text-secondary);">${escapeHtml(c.powerUnit)}</td>
                      <td>${formatNumber(c.wins)}</td>
                      <td>${formatNumber(c.podiums)}</td>
                      <td><strong>${c.points}</strong></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-title">
            <span>車隊積分分布對比</span>
            <span class="card-badge">Chart.js 長條圖</span>
          </div>
          <div class="chart-box chart-box-tall">
            <canvas id="teamsStandingsChart"></canvas>
          </div>
        </div>
      </section>

      <!-- Power Unit Filter Pills -->
      <div class="card-title" style="margin-bottom:10px;">
        <span>車隊詳情與車手陣容</span>
        <span class="card-badge">依動力單元篩選</span>
      </div>
      <div class="preset-pills" id="puFilterPills">
        <button class="preset-btn ${selectedPU === 'all' ? 'active-pill' : ''}" data-pu="all">全部車隊 (${constructors.length})</button>
        ${powerUnits.map((pu) => `
          <button class="preset-btn ${selectedPU === pu ? 'active-pill' : ''}" data-pu="${escapeHtml(pu)}">${escapeHtml(pu)} 動力</button>
        `).join('')}
      </div>

      <section id="teamsCardGrid" class="teams-grid"></section>
    `;

    const grid = container.querySelector('#teamsCardGrid');

    function renderTeamCards(puFilter) {
      state.teamsPowerUnitFilter = puFilter;
      container.querySelectorAll('#puFilterPills .preset-btn').forEach((btn) => {
        btn.classList.toggle('active-pill', btn.dataset.pu === puFilter);
      });

      const list = puFilter === 'all'
        ? constructors
        : constructors.filter((c) => c.powerUnit === puFilter);

      grid.innerHTML = list.map((c) => {
        const roster = c.drivers || [];
        const mainPair = roster.slice(0, 2);
        const canComparePair = mainPair.length >= 2;

        return `
          <article class="team-card" id="team-card-${escapeHtml(c.id)}" style="--team-color: ${c.color}">
            <div class="team-stripe"></div>
            <div class="team-card-header">
              <div>
                <span class="spotlight-rank tabular">P${c.position} · ${escapeHtml(c.flag)} ${escapeHtml(c.base)}</span>
                <h3 class="team-card-name">${escapeHtml(c.name)}</h3>
                <div class="team-card-fullname">${escapeHtml(c.fullName)}</div>
              </div>
              <span class="team-pu-pill">PU: ${escapeHtml(c.powerUnit)}</span>
            </div>

            <p class="team-summary">${escapeHtml(c.summary)}</p>

            <div class="driver-mini-stats tabular" style="grid-template-columns: repeat(4, 1fr);">
              <div>
                <div class="mini-stat-label">總積分</div>
                <div class="mini-stat-val">${c.points}</div>
              </div>
              <div>
                <div class="mini-stat-label">分站冠軍</div>
                <div class="mini-stat-val">${formatNumber(c.wins)}</div>
              </div>
              <div>
                <div class="mini-stat-label">頒獎台</div>
                <div class="mini-stat-val">${formatNumber(c.podiums)}</div>
              </div>
              <div>
                <div class="mini-stat-label">平均完賽</div>
                <div class="mini-stat-val">${c.avgFinish ? `P${formatNumber(c.avgFinish, 1)}` : '—'}</div>
              </div>
            </div>

            <div>
              <div style="font-size:0.75rem;color:var(--text-secondary);margin-bottom:8px;">2026 出賽車手陣容（點擊查看個人數據）</div>
              <div class="lineup-row">
                ${roster.length === 0 ? `<span style="font-size:0.82rem;color:var(--text-muted);">尚無出賽車手資料</span>` : roster.map((d) => `
                  <button class="lineup-chip" data-driver-id="${escapeHtml(d.driverId)}">
                    <span class="driver-num" style="color:${c.color}">#${escapeHtml(d.number)}</span>
                    <span>${escapeHtml(d.flag)} ${escapeHtml(d.name)}</span>
                    <span class="tabular" style="color:var(--text-secondary);font-size:0.76rem;">${d.points} pts</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="driver-card-actions">
              <button class="btn btn-sm filter-team-drivers-btn" data-team-name="${escapeHtml(c.name)}" style="flex:1;">在車手庫檢視</button>
              ${canComparePair ? `
                <button class="btn btn-primary btn-sm compare-teammates-btn" data-d1="${escapeHtml(mainPair[0].driverId)}" data-d2="${escapeHtml(mainPair[1].driverId)}" style="flex:1;">
                  隊友對決 (${escapeHtml(mainPair[0].code)} vs ${escapeHtml(mainPair[1].code)})
                </button>
              ` : ''}
            </div>
          </article>
        `;
      }).join('');

      grid.querySelectorAll('.lineup-chip').forEach((btn) => {
        btn.addEventListener('click', () => navigate('profile', { driverId: btn.dataset.driverId }));
      });

      grid.querySelectorAll('.compare-teammates-btn').forEach((btn) => {
        btn.addEventListener('click', () => navigate('compare', { d1: btn.dataset.d1, d2: btn.dataset.d2 }));
      });

      grid.querySelectorAll('.filter-team-drivers-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.driversFilter = {
            search: '',
            team: btn.dataset.teamName,
            pointsOnly: false,
            sortBy: 'position'
          };
          navigate('drivers');
        });
      });
    }

    container.querySelectorAll('#puFilterPills .preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => renderTeamCards(btn.dataset.pu));
    });

    container.querySelectorAll('.team-row-jump').forEach((row) => {
      row.addEventListener('click', () => {
        if (state.teamsPowerUnitFilter !== 'all') {
          renderTeamCards('all');
        }
        const target = document.getElementById(`team-card-${row.dataset.teamId}`);
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    renderTeamCards(selectedPU);
    global.F1Charts.renderConstructorStandingsBar('teamsStandingsChart', constructors);
  }

  global.F1Views = global.F1Views || {};
  global.F1Views.teams = renderTeamsView;
})(window);
