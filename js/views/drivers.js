(function (global) {
  'use strict';

  function renderDriversView(container, state, navigate) {
    const drivers = state.dataset.drivers || [];
    const { escapeHtml, formatNumber } = global.F1Meta;

    const teams = Array.from(new Set(drivers.map((d) => d.team))).sort();
    const filterState = state.driversFilter || {
      search: '',
      team: 'all',
      pointsOnly: false,
      sortBy: 'position'
    };

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">2026 全部車手資料庫</h1>
          <p class="page-subtitle">搜尋、依車隊與積分狀態篩選，並快速進入車手檔案或雙車手對比。</p>
        </div>
        <span class="card-badge tabular" id="driversCountBadge">共 ${drivers.length} 位車手</span>
      </div>

      <div class="filter-bar">
        <input
          type="text"
          id="driverSearchInput"
          class="input-control search-input"
          placeholder="搜尋車手姓名、車號（如 12）、代碼（ANT）、國籍或車隊..."
          value="${escapeHtml(filterState.search)}"
        />
        <select id="teamFilterSelect" class="select-control">
          <option value="all">全部車隊 (${teams.length})</option>
          ${teams.map((t) => `<option value="${escapeHtml(t)}" ${filterState.team === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
        </select>
        <select id="sortFilterSelect" class="select-control">
          <option value="position" ${filterState.sortBy === 'position' ? 'selected' : ''}>依積分榜名次排序</option>
          <option value="points" ${filterState.sortBy === 'points' ? 'selected' : ''}>依總積分由高到低</option>
          <option value="wins" ${filterState.sortBy === 'wins' ? 'selected' : ''}>依勝場數排序</option>
          <option value="number" ${filterState.sortBy === 'number' ? 'selected' : ''}>依車號排序</option>
          <option value="name" ${filterState.sortBy === 'name' ? 'selected' : ''}>依姓名字母排序</option>
        </select>
        <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;cursor:pointer;">
          <input type="checkbox" id="pointsOnlyCheckbox" ${filterState.pointsOnly ? 'checked' : ''} />
          僅顯示有積分車手
        </label>
      </div>

      <div id="driversGrid" class="drivers-grid"></div>
    `;

    const searchInput = container.querySelector('#driverSearchInput');
    const teamSelect = container.querySelector('#teamFilterSelect');
    const sortSelect = container.querySelector('#sortFilterSelect');
    const pointsCheckbox = container.querySelector('#pointsOnlyCheckbox');
    const grid = container.querySelector('#driversGrid');
    const countBadge = container.querySelector('#driversCountBadge');

    function applyFilterAndRender() {
      const q = searchInput.value.trim().toLowerCase();
      const teamVal = teamSelect.value;
      const sortVal = sortSelect.value;
      const ptsOnly = pointsCheckbox.checked;

      state.driversFilter = { search: searchInput.value, team: teamVal, pointsOnly: ptsOnly, sortBy: sortVal };

      let filtered = drivers.filter((d) => {
        if (teamVal !== 'all' && d.team !== teamVal) return false;
        if (ptsOnly && d.points <= 0) return false;
        if (!q) return true;
        const haystack = `${d.name} ${d.number} ${d.code} ${d.team} ${d.nationality}`.toLowerCase();
        return haystack.includes(q);
      });

      filtered = filtered.slice().sort((a, b) => {
        if (sortVal === 'points') return b.points - a.points || a.position - b.position;
        if (sortVal === 'wins') return (b.wins || 0) - (a.wins || 0) || b.points - a.points;
        if (sortVal === 'number') return (Number(a.number) || 999) - (Number(b.number) || 999);
        if (sortVal === 'name') return a.name.localeCompare(b.name);
        return a.position - b.position;
      });

      countBadge.textContent = `顯示 ${filtered.length} / ${drivers.length} 位車手`;

      if (filtered.length === 0) {
        grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;color:var(--text-secondary);padding:40px;">找不到符合條件的車手，請調整搜尋或篩選條件。</div>`;
        return;
      }

      grid.innerHTML = filtered.map((d) => `
        <article class="driver-card" style="--team-color: ${d.teamColor}">
          <div class="team-stripe"></div>
          <div class="driver-card-top">
            <div>
              <span class="spotlight-rank tabular">P${d.position} · ${escapeHtml(d.code)}</span>
              <h3 style="font-family:var(--font-display);font-size:1.25rem;font-weight:800;">${escapeHtml(d.flag)} ${escapeHtml(d.name)}</h3>
              <div class="driver-card-meta">
                <span class="team-dot" style="background:${d.teamColor}"></span>${escapeHtml(d.team)} · ${escapeHtml(d.nationality)}
              </div>
            </div>
            <div class="driver-card-num tabular">#${escapeHtml(d.number)}</div>
          </div>

          <div class="driver-mini-stats tabular">
            <div>
              <div class="mini-stat-label">總積分</div>
              <div class="mini-stat-val">${d.points}</div>
            </div>
            <div>
              <div class="mini-stat-label">勝場 / 頒獎台</div>
              <div class="mini-stat-val">${formatNumber(d.wins)} / ${formatNumber(d.podiums)}</div>
            </div>
            <div>
              <div class="mini-stat-label">平均完賽</div>
              <div class="mini-stat-val">${d.avgFinish ? `P${formatNumber(d.avgFinish, 1)}` : '—'}</div>
            </div>
          </div>

          <div class="driver-card-actions">
            <button class="btn btn-primary btn-sm view-profile-btn" data-driver-id="${escapeHtml(d.driverId)}" style="flex:1;">查看表現檔案</button>
            <button class="btn btn-sm compare-driver-btn" data-driver-id="${escapeHtml(d.driverId)}">比較</button>
          </div>
        </article>
      `).join('');

      grid.querySelectorAll('.view-profile-btn').forEach((btn) => {
        btn.addEventListener('click', () => navigate('profile', { driverId: btn.dataset.driverId }));
      });

      grid.querySelectorAll('.compare-driver-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const d1 = btn.dataset.driverId;
          const d2 = drivers.find((x) => x.driverId !== d1)?.driverId || d1;
          navigate('compare', { d1, d2 });
        });
      });
    }

    searchInput.addEventListener('input', applyFilterAndRender);
    teamSelect.addEventListener('change', applyFilterAndRender);
    sortSelect.addEventListener('change', applyFilterAndRender);
    pointsCheckbox.addEventListener('change', applyFilterAndRender);

    applyFilterAndRender();
  }

  global.F1Views = global.F1Views || {};
  global.F1Views.drivers = renderDriversView;
})(window);
