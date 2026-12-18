(function (global) {
  'use strict';

  const activeCharts = new Map();

  function destroyChart(canvasId) {
    if (activeCharts.has(canvasId)) {
      activeCharts.get(canvasId).destroy();
      activeCharts.delete(canvasId);
    }
  }

  function destroyAll() {
    for (const chart of activeCharts.values()) {
      chart.destroy();
    }
    activeCharts.clear();
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#8A94A6').replace('#', '');
    if (clean.length !== 6) return `rgba(138, 148, 166, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function baseDarkOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: '#c9d1df',
            font: { family: "'Inter', 'Noto Sans TC', sans-serif", size: 12, weight: '600' },
            usePointStyle: true,
            pointStyle: 'circle'
          }
        },
        tooltip: {
          backgroundColor: 'rgba(11, 14, 20, 0.94)',
          borderColor: 'rgba(255, 255, 255, 0.16)',
          borderWidth: 1,
          titleColor: '#f3f5f8',
          bodyColor: '#c9d1df',
          padding: 10,
          cornerRadius: 8
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.06)' },
          ticks: { color: '#9aa4b5', font: { size: 11 } }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.06)' },
          ticks: { color: '#9aa4b5', font: { size: 11 } }
        }
      }
    };
  }

  function renderTopStandingsBar(canvasId, drivers) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    destroyChart(canvasId);
    const top = drivers.slice(0, 10);
    const opts = baseDarkOptions();
    opts.indexAxis = 'y';
    opts.plugins.legend.display = false;
    opts.scales.x.title = { display: true, text: '積分 (Points)', color: '#9aa4b5', font: { size: 11 } };
    opts.scales.y.grid.display = false;

    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: top.map((d) => `${d.position}. ${d.code} · ${d.name.split(' ').slice(-1)[0]}`),
        datasets: [{
          label: '賽季積分',
          data: top.map((d) => d.points),
          backgroundColor: top.map((d) => hexToRgba(d.teamColor, 0.85)),
          borderColor: top.map((d) => d.teamColor),
          borderWidth: 1.5,
          borderRadius: 6
        }]
      },
      options: opts
    });

    activeCharts.set(canvasId, chart);
  }

  function renderDriverPointsTrend(canvasId, driver) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    destroyChart(canvasId);
    const history = driver.raceHistory || [];
    const opts = baseDarkOptions();
    opts.interaction = { mode: 'index', intersect: false };
    opts.scales.y = {
      type: 'linear',
      position: 'left',
      grid: { color: 'rgba(255, 255, 255, 0.06)' },
      ticks: { color: '#9aa4b5' },
      title: { display: true, text: '單站積分', color: '#9aa4b5', font: { size: 11 } },
      suggestedMin: 0,
      suggestedMax: 26
    };
    opts.scales.y1 = {
      type: 'linear',
      position: 'right',
      grid: { drawOnChartArea: false },
      ticks: { color: '#27f4d2' },
      title: { display: true, text: '累積積分', color: '#27f4d2', font: { size: 11 } },
      suggestedMin: 0
    };

    const chart = new Chart(canvas, {
      data: {
        labels: history.map((h) => h.shortName || `R${h.round}`),
        datasets: [
          {
            type: 'bar',
            label: '單站積分',
            data: history.map((h) => h.points),
            backgroundColor: hexToRgba(driver.teamColor, 0.55),
            borderColor: driver.teamColor,
            borderWidth: 1,
            borderRadius: 5,
            yAxisID: 'y'
          },
          {
            type: 'line',
            label: '累積積分',
            data: history.map((h) => h.cumulativePoints),
            borderColor: '#27f4d2',
            backgroundColor: 'rgba(39, 244, 210, 0.15)',
            borderWidth: 2.5,
            tension: 0.25,
            pointRadius: 3.5,
            yAxisID: 'y1'
          }
        ]
      },
      options: opts
    });

    activeCharts.set(canvasId, chart);
  }

  function renderDriverPositionTrend(canvasId, driver) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    destroyChart(canvasId);
    const history = driver.raceHistory || [];
    const opts = baseDarkOptions();
    opts.interaction = { mode: 'index', intersect: false };
    opts.scales.y = {
      reverse: true,
      min: 1,
      max: 22,
      grid: { color: 'rgba(255, 255, 255, 0.06)' },
      ticks: {
        color: '#9aa4b5',
        stepSize: 3,
        callback: (val) => `P${val}`
      },
      title: { display: true, text: '名次 (越上方越佳)', color: '#9aa4b5', font: { size: 11 } }
    };

    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: history.map((h) => h.shortName || `R${h.round}`),
        datasets: [
          {
            label: '正賽完賽名次',
            data: history.map((h) => h.finishPosition),
            borderColor: driver.teamColor,
            backgroundColor: hexToRgba(driver.teamColor, 0.2),
            borderWidth: 2.8,
            tension: 0.2,
            spanGaps: false,
            pointRadius: 4,
            pointBackgroundColor: driver.teamColor
          },
          {
            label: '排位賽名次',
            data: history.map((h) => h.qualifyingPosition),
            borderColor: '#9aa4b5',
            borderDash: [5, 4],
            borderWidth: 2,
            tension: 0.2,
            spanGaps: true,
            pointRadius: 3,
            pointBackgroundColor: '#9aa4b5'
          }
        ]
      },
      options: opts
    });

    activeCharts.set(canvasId, chart);
  }

  function renderCompareRadar(canvasId, d1, d2, allDrivers) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    destroyChart(canvasId);
    const maxPts = Math.max(1, ...allDrivers.map((d) => d.points || 0));
    const maxWins = Math.max(1, ...allDrivers.map((d) => d.wins || 0));
    const maxPodiums = Math.max(1, ...allDrivers.map((d) => d.podiums || 0));
    const maxPoles = Math.max(1, ...allDrivers.map((d) => d.poles || 0));
    const maxFL = Math.max(1, ...allDrivers.map((d) => d.fastestLaps || 0));

    function scoreDriver(d) {
      const avgFinScore = d.avgFinish ? Math.max(0, ((23 - d.avgFinish) / 22) * 100) : (100 - Math.min(95, (d.position - 1) * 4));
      return [
        Math.round(((d.points || 0) / maxPts) * 100),
        Math.round(((d.wins || 0) / maxWins) * 100),
        Math.round(((d.podiums || 0) / maxPodiums) * 100),
        Math.round(((d.poles || 0) / maxPoles) * 100),
        Math.round(((d.fastestLaps || 0) / maxFL) * 100),
        Math.round(avgFinScore)
      ];
    }

    const c1 = d1.teamColor;
    const c2 = d1.teamColor === d2.teamColor ? '#f5c542' : d2.teamColor;

    const chart = new Chart(canvas, {
      type: 'radar',
      data: {
        labels: ['總積分', '分站冠軍', '頒獎台', '桿位', '最快單圈', '完賽名次力'],
        datasets: [
          {
            label: d1.name,
            data: scoreDriver(d1),
            borderColor: c1,
            backgroundColor: hexToRgba(c1, 0.25),
            borderWidth: 2.5,
            pointBackgroundColor: c1
          },
          {
            label: d2.name,
            data: scoreDriver(d2),
            borderColor: c2,
            backgroundColor: hexToRgba(c2, 0.22),
            borderWidth: 2.5,
            pointBackgroundColor: c2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: '#e2e8f0', font: { size: 12, weight: '700' } }
          }
        },
        scales: {
          r: {
            min: 0,
            max: 100,
            angleLines: { color: 'rgba(255, 255, 255, 0.1)' },
            grid: { color: 'rgba(255, 255, 255, 0.1)' },
            pointLabels: { color: '#cbd5e1', font: { size: 12, weight: '600' } },
            ticks: { display: false, stepSize: 25 }
          }
        }
      }
    });

    activeCharts.set(canvasId, chart);
  }

  function renderComparePointsChart(canvasId, d1, d2) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    destroyChart(canvasId);
    const map1 = new Map((d1.raceHistory || []).map((r) => [r.round, r]));
    const map2 = new Map((d2.raceHistory || []).map((r) => [r.round, r]));
    const rounds = Array.from(new Set([...map1.keys(), ...map2.keys()])).sort((a, b) => a - b);

    const labels = rounds.map((r) => (map1.get(r) || map2.get(r))?.shortName || `R${r}`);
    const c1 = d1.teamColor;
    const c2 = d1.teamColor === d2.teamColor ? '#f5c542' : d2.teamColor;

    const opts = baseDarkOptions();
    opts.interaction = { mode: 'index', intersect: false };
    opts.scales.y.title = { display: true, text: '累積積分', color: '#9aa4b5', font: { size: 11 } };

    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: d1.name,
            data: rounds.map((r) => map1.get(r)?.cumulativePoints ?? null),
            borderColor: c1,
            backgroundColor: hexToRgba(c1, 0.15),
            borderWidth: 2.8,
            tension: 0.25,
            spanGaps: true
          },
          {
            label: d2.name,
            data: rounds.map((r) => map2.get(r)?.cumulativePoints ?? null),
            borderColor: c2,
            backgroundColor: hexToRgba(c2, 0.15),
            borderWidth: 2.8,
            tension: 0.25,
            spanGaps: true
          }
        ]
      },
      options: opts
    });

    activeCharts.set(canvasId, chart);
  }

  function renderCompareRacePointsBar(canvasId, d1, d2) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    destroyChart(canvasId);
    const map1 = new Map((d1.raceHistory || []).map((r) => [r.round, r]));
    const map2 = new Map((d2.raceHistory || []).map((r) => [r.round, r]));
    const rounds = Array.from(new Set([...map1.keys(), ...map2.keys()])).sort((a, b) => a - b);
    const labels = rounds.map((r) => (map1.get(r) || map2.get(r))?.shortName || `R${r}`);
    const c1 = d1.teamColor;
    const c2 = d1.teamColor === d2.teamColor ? '#f5c542' : d2.teamColor;

    const opts = baseDarkOptions();
    opts.scales.y.title = { display: true, text: '單站積分', color: '#9aa4b5', font: { size: 11 } };

    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: `${d1.code} 單站積分`,
            data: rounds.map((r) => map1.get(r)?.points ?? 0),
            backgroundColor: hexToRgba(c1, 0.8),
            borderRadius: 4
          },
          {
            label: `${d2.code} 單站積分`,
            data: rounds.map((r) => map2.get(r)?.points ?? 0),
            backgroundColor: hexToRgba(c2, 0.8),
            borderRadius: 4
          }
        ]
      },
      options: opts
    });

    activeCharts.set(canvasId, chart);
  }

  function renderConstructorStandingsBar(canvasId, constructors) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    destroyChart(canvasId);
    const list = constructors || [];
    const opts = baseDarkOptions();
    opts.indexAxis = 'y';
    opts.plugins.legend.display = false;
    opts.scales.x.title = { display: true, text: '車隊總積分 (Points)', color: '#9aa4b5', font: { size: 11 } };
    opts.scales.y.grid.display = false;

    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: list.map((c) => `${c.position}. ${c.name}`),
        datasets: [{
          label: '車隊積分',
          data: list.map((c) => c.points),
          backgroundColor: list.map((c) => hexToRgba(c.color, 0.85)),
          borderColor: list.map((c) => c.color),
          borderWidth: 1.5,
          borderRadius: 6
        }]
      },
      options: opts
    });

    activeCharts.set(canvasId, chart);
  }

  global.F1Charts = {
    destroyAll,
    renderTopStandingsBar,
    renderConstructorStandingsBar,
    renderDriverPointsTrend,
    renderDriverPositionTrend,
    renderCompareRadar,
    renderComparePointsChart,
    renderCompareRacePointsBar
  };
})(window);
