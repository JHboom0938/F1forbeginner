(function (global) {
  'use strict';

  const state = {
    route: 'home',
    selectedDriverId: 'antonelli',
    compareIds: ['antonelli', 'max_verstappen'],
    driversFilter: null,
    dataset: null
  };

  function updateStatusUI(dataset) {
    const badge = document.getElementById('dataSourceBadge');
    const textEl = document.getElementById('dataSourceText');
    const roundLabel = document.getElementById('seasonRoundLabel');

    if (!badge || !textEl) return;
    badge.classList.remove('status-loading', 'status-live', 'status-snapshot');

    if (dataset.source === 'live') {
      badge.classList.add('status-live');
      textEl.textContent = dataset.fromCache ? 'Jolpica API (快取)' : 'Jolpica API (即時)';
    } else {
      badge.classList.add('status-snapshot');
      textEl.textContent = dataset.sourceLabel || '離線快照';
    }

    if (roundLabel) {
      const totalRounds = dataset.totalRounds || Math.max(dataset.completedRounds || 22, 23);
      const completed = dataset.completedRounds || 22;
      const remaining = Math.max(0, totalRounds - completed);
      roundLabel.textContent = remaining > 0
        ? `目前資料更新至：${dataset.latestRaceName} · 尚餘 ${remaining} 站${dataset.nextRaceName ? `（${dataset.nextRaceName}）` : ''}`
        : `2026 賽季全部 ${completed} 站已完賽`;
    }
  }

  function updateActiveNav(route) {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === route);
    });
  }

  function syncHash(route, params = {}) {
    let hash = `#${route}`;
    if (route === 'profile' && params.driverId) {
      hash = `#profile/${encodeURIComponent(params.driverId)}`;
    } else if (route === 'compare' && params.d1 && params.d2) {
      hash = `#compare/${encodeURIComponent(params.d1)}/${encodeURIComponent(params.d2)}`;
    }
    if (window.location.hash !== hash) {
      history.replaceState(null, '', hash);
    }
  }

  function parseHash() {
    const raw = (window.location.hash || '#home').replace(/^#/, '');
    const parts = raw.split('/').filter(Boolean);
    const route = parts[0] || 'home';
    if (route === 'profile' && parts[1]) {
      state.selectedDriverId = decodeURIComponent(parts[1]);
    } else if (route === 'compare' && parts[1] && parts[2]) {
      state.compareIds = [decodeURIComponent(parts[1]), decodeURIComponent(parts[2])];
    }
    return ['home', 'teams', 'drivers', 'profile', 'compare', 'ai-analyst'].includes(route) ? route : 'home';
  }

  function renderCurrentRoute() {
    const viewRoot = document.getElementById('viewRoot');
    if (!viewRoot || !state.dataset) return;

    global.F1Charts.destroyAll();
    updateActiveNav(state.route);

    const renderer = global.F1Views[state.route] || global.F1Views.home;
    renderer(viewRoot, state, navigate);
  }

  function navigate(route, params = {}) {
    if (params.driverId) state.selectedDriverId = params.driverId;
    if (params.d1 && params.d2) state.compareIds = [params.d1, params.d2];
    state.route = route;
    syncHash(route, params);
    renderCurrentRoute();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function initData(forceRefresh = false) {
    const loading = document.getElementById('loadingOverlay');
    const viewRoot = document.getElementById('viewRoot');
    const refreshBtn = document.getElementById('refreshDataBtn');
    const badge = document.getElementById('dataSourceBadge');
    const textEl = document.getElementById('dataSourceText');

    if (refreshBtn) refreshBtn.disabled = true;
    if (badge) {
      badge.classList.remove('status-live', 'status-snapshot');
      badge.classList.add('status-loading');
    }
    if (textEl) textEl.textContent = '同步中...';

    if (!state.dataset) {
      loading?.classList.remove('hidden');
      viewRoot?.classList.add('hidden');
    }

    const dataset = await global.F1Api.loadSeasonData({ forceRefresh });
    state.dataset = dataset;

    // Ensure default selected drivers exist in dataset
    const drivers = dataset.drivers || [];
    if (drivers.length && !drivers.some((d) => d.driverId === state.selectedDriverId)) {
      state.selectedDriverId = drivers[0].driverId;
    }
    if (drivers.length >= 2) {
      if (!drivers.some((d) => d.driverId === state.compareIds[0])) state.compareIds[0] = drivers[0].driverId;
      if (!drivers.some((d) => d.driverId === state.compareIds[1])) state.compareIds[1] = drivers[1].driverId;
    }

    loading?.classList.add('hidden');
    viewRoot?.classList.remove('hidden');
    if (refreshBtn) refreshBtn.disabled = false;

    updateStatusUI(dataset);
    renderCurrentRoute();
  }

  document.addEventListener('DOMContentLoaded', () => {
    state.route = parseHash();

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.nav));
    });

    document.querySelector('.brand')?.addEventListener('click', (e) => {
      e.preventDefault();
      navigate('home');
    });

    document.getElementById('refreshDataBtn')?.addEventListener('click', () => {
      initData(true);
    });

    window.addEventListener('hashchange', () => {
      state.route = parseHash();
      renderCurrentRoute();
    });

    initData(false);
  });
})(window);
