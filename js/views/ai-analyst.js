(function (global) {
  'use strict';

  /**
   * 若您使用 Cloudflare Workers / Vercel 架設了安全代理伺服器，
   * 可將代理網址填在這裡，網站便會自動使用您的代理端點。
   */
  const DEFAULT_PROXY_URL = 'https://f1-gemini.112303068.workers.dev/';

  const SESSION_KEY_STORAGE = 'f1_2026_gemini_session_key';
  const SESSION_PROXY_STORAGE = 'f1_2026_gemini_proxy_url';

  function renderSafeMarkdown(rawText) {
    const { escapeHtml } = global.F1Meta;
    const escaped = escapeHtml(rawText || '');
    const lines = escaped.split(/\r?\n/);
    const out = [];
    let inList = false;

    function formatInline(line) {
      return line
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>');
    }

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
      const numMatch = line.match(/^\s*(\d+)\.\s+(.*)$/);
      const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);

      if (headingMatch) {
        if (inList) {
          out.push('</ul>');
          inList = false;
        }
        const level = Math.min(4, headingMatch[1].length + 1);
        out.push(`<h${level} class="ai-md-heading">${formatInline(headingMatch[2])}</h${level}>`);
      } else if (bulletMatch) {
        if (!inList) {
          out.push('<ul class="ai-md-list">');
          inList = true;
        }
        out.push(`<li>${formatInline(bulletMatch[1])}</li>`);
      } else if (numMatch) {
        if (!inList) {
          out.push('<ul class="ai-md-list">');
          inList = true;
        }
        out.push(`<li><strong>${numMatch[1]}.</strong> ${formatInline(numMatch[2])}</li>`);
      } else if (line.trim() === '') {
        if (inList) {
          out.push('</ul>');
          inList = false;
        }
      } else {
        if (inList) {
          out.push('</ul>');
          inList = false;
        }
        out.push(`<p class="ai-md-p">${formatInline(line)}</p>`);
      }
    }

    if (inList) out.push('</ul>');
    return out.join('');
  }

  function computeDriverAnalytics(driver, dataset) {
    const history = (driver.raceHistory || []).slice().sort((a, b) => a.round - b.round);
    const entered = history.length;
    const finished = history.filter((r) => !r.isDNF && r.finishPosition);
    const dnfs = history.filter((r) => r.isDNF);
    const scoring = history.filter((r) => (r.points || 0) > 0);
    const top10Finishes = finished.filter((r) => r.finishPosition <= 10);

    const deltas = finished
      .filter((r) => r.qualifyingPosition && r.finishPosition)
      .map((r) => ({
        round: r.round,
        raceName: r.raceName,
        shortName: r.shortName,
        q: r.qualifyingPosition,
        f: r.finishPosition,
        delta: r.qualifyingPosition - r.finishPosition // >0 means gained places
      }));

    const avgDelta = deltas.length
      ? deltas.reduce((s, x) => s + x.delta, 0) / deltas.length
      : null;
    const gainedCount = deltas.filter((x) => x.delta > 0).length;
    const lostCount = deltas.filter((x) => x.delta < 0).length;
    const bestGain = deltas.length
      ? deltas.reduce((best, x) => (x.delta > best.delta ? x : best), deltas[0])
      : null;
    const worstDrop = deltas.length
      ? deltas.reduce((worst, x) => (x.delta < worst.delta ? x : worst), deltas[0])
      : null;

    const maxRacePts = history.length ? Math.max(...history.map((r) => r.points || 0)) : 0;
    const maxPtsRaces = maxRacePts > 0 ? history.filter((r) => (r.points || 0) === maxRacePts) : [];
    const bestFinishRaces = driver.bestFinish
      ? finished.filter((r) => r.finishPosition === driver.bestFinish)
      : [];
    const worstFinish = finished.length ? Math.max(...finished.map((r) => r.finishPosition)) : null;

    const recent5 = history.slice(-5);
    const recent5Pts = recent5.reduce((s, r) => s + (r.points || 0), 0);
    const recent5Fin = recent5.filter((r) => !r.isDNF && r.finishPosition);
    const recent5AvgFin = recent5Fin.length
      ? recent5Fin.reduce((s, r) => s + r.finishPosition, 0) / recent5Fin.length
      : null;

    const teamObj = (dataset.constructors || []).find((c) => c.id === driver.teamId) || null;
    const teammates = teamObj
      ? (teamObj.drivers || []).filter((d) => d.driverId !== driver.driverId)
      : [];

    return {
      history,
      entered,
      finished,
      dnfs,
      scoring,
      top10Finishes,
      finishRate: entered ? (finished.length / entered) * 100 : null,
      scoringRate: entered ? (scoring.length / entered) * 100 : null,
      avgDelta,
      gainedCount,
      lostCount,
      bestGain,
      worstDrop,
      maxRacePts,
      maxPtsRaces,
      bestFinishRaces,
      worstFinish,
      recent5,
      recent5Pts,
      recent5AvgFin,
      teamObj,
      teammates
    };
  }

  function computeHeadToHead(d1, d2) {
    const m1 = new Map((d1.raceHistory || []).map((r) => [r.round, r]));
    const m2 = new Map((d2.raceHistory || []).map((r) => [r.round, r]));
    const sharedRounds = Array.from(m1.keys()).filter((r) => m2.has(r)).sort((a, b) => a - b);

    let race1 = 0;
    let race2 = 0;
    let qual1 = 0;
    let qual2 = 0;
    let bothFinished = 0;

    for (const r of sharedRounds) {
      const r1 = m1.get(r);
      const r2 = m2.get(r);
      const p1 = r1.finishPosition ?? 99;
      const p2 = r2.finishPosition ?? 99;
      if (p1 < p2) race1 += 1;
      else if (p2 < p1) race2 += 1;
      if (!r1.isDNF && !r2.isDNF) bothFinished += 1;

      if (r1.qualifyingPosition && r2.qualifyingPosition) {
        if (r1.qualifyingPosition < r2.qualifyingPosition) qual1 += 1;
        else if (r2.qualifyingPosition < r1.qualifyingPosition) qual2 += 1;
      }
    }

    return { sharedCount: sharedRounds.length, race1, race2, qual1, qual2, bothFinished };
  }

  function formatRaceBadgeList(races, limit = 6) {
    if (!races.length) return '無';
    const items = races.slice(0, limit).map((r) => `R${r.round} ${r.shortName || r.raceName}`);
    return races.length > limit ? `${items.join('、')} 等共 ${races.length} 站` : items.join('、');
  }

  function buildSmartLocalAnalysis(driver, secondDriver, question, dataset) {
    const { formatNumber } = global.F1Meta;
    const q = (question || '').toLowerCase();
    const leader = dataset.drivers[0];
    const gapToLeader = leader ? leader.points - driver.points : 0;

    const wantsQual = /排位|起跑|轉換|超車|進步|退步|桿位|pole|qual/.test(q);
    const wantsDnf = /退賽|dnf|穩定|完賽|故障|事故|失常|最差/.test(q);
    const wantsBest = /哪幾站|哪一站|最好|最佳|拿最多|最高|贏|奪冠|勝場|積分/.test(q);
    const wantsTeam = /車隊|隊友|陣容|動力|車廠|隊內/.test(q);
    const wantsTrend = /近期|最近|趨勢|走勢|起伏|收官|阿布達比|卡達/.test(q);

    // Dual-driver comparison Q&A
    if (secondDriver && secondDriver.driverId !== driver.driverId) {
      const a1 = computeDriverAnalytics(driver, dataset);
      const a2 = computeDriverAnalytics(secondDriver, dataset);
      const h2h = computeHeadToHead(driver, secondDriver);
      const ptDiff = driver.points - secondDriver.points;
      const ahead = ptDiff >= 0 ? driver : secondDriver;
      const behind = ptDiff >= 0 ? secondDriver : driver;

      const lines = [
        `### 2026 雙車手數據對比｜${driver.name} vs ${secondDriver.name}`,
        `- **積分差距**：**${ahead.name}**（P${ahead.position}，${ahead.points} 分）領先 **${behind.name}**（P${behind.position}，${behind.points} 分）共 **${Math.abs(ptDiff)} 分**。`
      ];

      if (h2h.sharedCount > 0) {
        lines.push(`- **同場交手比分（共 ${h2h.sharedCount} 站）**：正賽 **${driver.code} ${h2h.race1} - ${h2h.race2} ${secondDriver.code}** ｜ 排位賽 **${driver.code} ${h2h.qual1} - ${h2h.qual2} ${secondDriver.code}**`);
      }

      if (!q || wantsBest || (!wantsQual && !wantsDnf && !wantsTrend)) {
        lines.push(`- **奪冠與領獎台**：${driver.name} 取得 **${formatNumber(driver.wins)} 勝 / ${formatNumber(driver.podiums)} 頒獎台**；${secondDriver.name} 取得 **${formatNumber(secondDriver.wins)} 勝 / ${formatNumber(secondDriver.podiums)} 頒獎台**。`);
        lines.push(`- **得分效率**：${driver.code} 得分率 ${a1.scoringRate !== null ? `${formatNumber(a1.scoringRate, 0)}%` : '—'}（單站最高 ${a1.maxRacePts} 分）；${secondDriver.code} 得分率 ${a2.scoringRate !== null ? `${formatNumber(a2.scoringRate, 0)}%` : '—'}（單站最高 ${a2.maxRacePts} 分）。`);
      }

      if (!q || wantsQual) {
        lines.push(`- **排位與正賽轉換**：${driver.code} 平均排位 ${driver.avgQualifying ? `P${formatNumber(driver.avgQualifying, 1)}` : '—'} → 平均完賽 ${driver.avgFinish ? `P${formatNumber(driver.avgFinish, 1)}` : '—'}（平均${a1.avgDelta !== null ? (a1.avgDelta >= 0 ? `前進 ${formatNumber(a1.avgDelta, 1)} 名` : `退後 ${formatNumber(Math.abs(a1.avgDelta), 1)} 名`) : '—'}）；${secondDriver.code} 平均排位 ${secondDriver.avgQualifying ? `P${formatNumber(secondDriver.avgQualifying, 1)}` : '—'} → 平均完賽 ${secondDriver.avgFinish ? `P${formatNumber(secondDriver.avgFinish, 1)}` : '—'}。`);
      }

      if (!q || wantsDnf) {
        lines.push(`- **完賽穩定度**：${driver.code} 完賽率 ${a1.finishRate !== null ? `${formatNumber(a1.finishRate, 1)}%` : '—'}（DNF ${driver.dnfCount} 次）；${secondDriver.code} 完賽率 ${a2.finishRate !== null ? `${formatNumber(a2.finishRate, 1)}%` : '—'}（DNF ${secondDriver.dnfCount} 次）。`);
      }

      if (wantsTrend) {
        lines.push(`- **近 5 站狀態**：${driver.code} 近 5 站進帳 **${a1.recent5Pts} 分**（平均完賽 ${a1.recent5AvgFin ? `P${formatNumber(a1.recent5AvgFin, 1)}` : '—'}）；${secondDriver.code} 近 5 站進帳 **${a2.recent5Pts} 分**（平均完賽 ${a2.recent5AvgFin ? `P${formatNumber(a2.recent5AvgFin, 1)}` : '—'}）。`);
      }

      if (wantsTeam) {
        lines.push(`- **所屬車隊**：${driver.name} 效力 **${driver.team}**；${secondDriver.name} 效力 **${secondDriver.team}**${driver.teamId === secondDriver.teamId ? '（同隊隊友正面對決）' : ''}。`);
      }

      const edgeDriver = ptDiff > 0 ? driver : (ptDiff < 0 ? secondDriver : null);
      if (q && edgeDriver) {
        lines.push(`\n**結論摘要**：綜合現有 ${dataset.completedRounds} 站數據，**${edgeDriver.name}** 在總積分與整體得分轉化上佔優；雙方在正賽 ${h2h.race1}-${h2h.race2}、排位 ${h2h.qual1}-${h2h.qual2} 的對決細節可搭配「Compare 比較」頁雷達圖交叉檢視。`);
      }

      return lines.join('\n');
    }

    // Single-driver smart Q&A
    const a = computeDriverAnalytics(driver, dataset);
    const lines = [
      `### 2026 車手數據解析｜${driver.name}（#${driver.number} · ${driver.team}）`,
      `- **積分榜定位**：目前排名 **P${driver.position}**，累積 **${driver.points} 分**${driver.position === 1 ? '（領跑年度榜首）' : `（落後榜首 ${leader.name} ${gapToLeader} 分）`}。`
    ];

    // If user asked a targeted question, prioritize the matching analytical modules
    const targeted = wantsQual || wantsDnf || wantsBest || wantsTeam || wantsTrend;

    if (!targeted || wantsBest) {
      lines.push(`- **戰績與得分表現**：勝場 **${formatNumber(driver.wins)}** 次、頒獎台 **${formatNumber(driver.podiums)}** 次、桿位 **${formatNumber(driver.poles)}** 次、最快單圈 **${formatNumber(driver.fastestLaps)}** 次。`);
      if (a.entered > 0) {
        lines.push(`- **積分區效率**：出賽 ${a.entered} 站共 **${a.scoring.length} 站**拿分（得分率 **${formatNumber(a.scoringRate, 0)}%**），最佳單站名次 **P${driver.bestFinish || '—'}**（${formatRaceBadgeList(a.bestFinishRaces, 4)}），單站最高進帳 **${a.maxRacePts} 分**。`);
        if (driver.points > 0 && a.scoring.length > 0 && driver.points < 60) {
          lines.push(`- **得分分站明細**：${a.scoring.map((r) => `R${r.round} ${r.shortName}(P${r.finishPosition}/${r.points}分)`).join('、')}`);
        }
      }
    }

    if (!targeted || wantsQual) {
      lines.push(`- **排位賽 vs 正賽轉換**：平均排位 **${driver.avgQualifying ? `P${formatNumber(driver.avgQualifying, 1)}` : '—'}** → 平均完賽 **${driver.avgFinish ? `P${formatNumber(driver.avgFinish, 1)}` : '—'}**。`);
      if (a.avgDelta !== null) {
        const dirText = a.avgDelta > 0.1 ? `平均正賽前進 **+${formatNumber(a.avgDelta, 1)} 位**` : a.avgDelta < -0.1 ? `平均正賽退後 **${formatNumber(a.avgDelta, 1)} 位**` : '排位與正賽名次幾乎持平';
        lines.push(`- **起跑與正賽推進力**：${dirText}（${a.gainedCount} 站比排位前進、${a.lostCount} 站名次下滑）。${a.bestGain && a.bestGain.delta > 0 ? `最大逆襲為 **R${a.bestGain.round} ${a.bestGain.shortName}**（P${a.bestGain.q} → P${a.bestGain.f}，+${a.bestGain.delta}）。` : ''}${a.worstDrop && a.worstDrop.delta < 0 ? `最大落差為 **R${a.worstDrop.round} ${a.worstDrop.shortName}**（P${a.worstDrop.q} → P${a.worstDrop.f}，${a.worstDrop.delta}）。` : ''}`);
      }
    }

    if (!targeted || wantsDnf) {
      lines.push(`- **完賽穩定度與 DNF**：已完成 ${a.finished.length} / ${a.entered} 站（完賽率 **${a.finishRate !== null ? `${formatNumber(a.finishRate, 1)}%` : '—'}**），退賽 **${driver.dnfCount}** 次${a.worstFinish ? `，最差完賽名次 P${a.worstFinish}` : ''}。`);
      if (a.dnfs.length > 0) {
        lines.push(`- **DNF 明細**：${a.dnfs.map((r) => `R${r.round} ${r.shortName}（${r.status}）`).join('、')}`);
      }
    }

    if (wantsTeam && a.teamObj) {
      const share = a.teamObj.points > 0 ? (driver.points / a.teamObj.points) * 100 : 0;
      lines.push(`- **車隊貢獻度**：所屬 **${a.teamObj.name}**（車隊榜 P${a.teamObj.position}，${a.teamObj.points} 分，動力單元：${a.teamObj.powerUnit}），${driver.name} 個人貢獻全隊 **${formatNumber(share, 1)}%** 積分。`);
      if (a.teammates.length > 0) {
        lines.push(`- **同隊隊友對照**：${a.teammates.map((tm) => `${tm.name}（P${tm.position}，${tm.points} 分）`).join('、')}`);
      }
    }

    if (wantsTrend && a.recent5.length > 0) {
      lines.push(`- **近 ${a.recent5.length} 站走勢**：共拿下 **${a.recent5Pts} 分**，平均完賽 **${a.recent5AvgFin ? `P${formatNumber(a.recent5AvgFin, 1)}` : '—'}**；逐站為 ${a.recent5.map((r) => `R${r.round} ${r.shortName}(${r.finishText}/${r.points}分)`).join(' → ')}。`);
    }

    if (dataset.source === 'snapshot') {
      lines.push(`\n> *提醒：目前為離線快照模式，部分逐站趨勢將於連線 Jolpica F1 API 後完整呈現。*`);
    }

    return lines.join('\n');
  }

  function compactDriverData(d) {
    return {
      name: d.name,
      number: d.number,
      code: d.code,
      nationality: d.nationality,
      team: d.team,
      championshipPosition: d.position,
      totalPoints: d.points,
      wins: d.wins,
      podiums: d.podiums,
      poles: d.poles,
      fastestLaps: d.fastestLaps,
      avgFinish: d.avgFinish ? Number(d.avgFinish.toFixed(2)) : null,
      avgQualifying: d.avgQualifying ? Number(d.avgQualifying.toFixed(2)) : null,
      bestFinish: d.bestFinish,
      dnfCount: d.dnfCount,
      racesEntered: d.racesEntered,
      raceHistory: (d.raceHistory || []).map((r) => ({
        r: r.round,
        gp: r.shortName || r.raceName,
        q: r.qualifyingPosition,
        f: r.isDNF ? 'DNF' : r.finishPosition,
        pts: r.points,
        cumPts: r.cumulativePoints,
        fl: r.fastestLap ? 1 : 0,
        status: r.status
      }))
    };
  }

  function buildSystemInstruction(d1, d2, dataset) {
    const constructors = (dataset.constructors || []).map((c) => ({
      pos: c.position,
      team: c.name,
      pu: c.powerUnit,
      pts: c.points,
      wins: c.wins
    }));

    const topDrivers = (dataset.drivers || []).slice(0, 10).map((d) => ({
      pos: d.position,
      name: d.name,
      team: d.team,
      pts: d.points,
      wins: d.wins
    }));

    const h2h = d2 && d2.driverId !== d1.driverId ? computeHeadToHead(d1, d2) : null;

    const contextPayload = {
      season: dataset.season,
      completedRounds: dataset.completedRounds,
      totalRounds: dataset.totalRounds || 23,
      latestRace: dataset.latestRaceName,
      nextRace: dataset.nextRaceName || null,
      dataSource: dataset.sourceLabel,
      top10DriverStandings: topDrivers,
      constructorStandings: constructors,
      primaryDriver: compactDriverData(d1),
      compareDriver: d2 && d2.driverId !== d1.driverId ? compactDriverData(d2) : null,
      headToHead: h2h ? {
        raceScore: `${d1.code} ${h2h.race1} - ${h2h.race2} ${d2.code}`,
        qualifyingScore: `${d1.code} ${h2h.qual1} - ${h2h.qual2} ${d2.code}`
      } : null
    };

    return [
      '你是一位專業的 Formula 1 賽事數據分析師（2026 賽季）。',
      '請使用繁體中文回答使用者關於車手、車隊與比賽表現的問題。',
      '重要規則：',
      '1. 必須嚴格依據下方提供的 JSON 數據回答，絕對不可編造未出現的分站名次、單圈時間、天氣或策略細節。',
      '2. 若有特定數據欄位為 null（例如尚未同步完整排位賽或離線快照模式），請誠實說明目前資料尚未涵蓋該項目，不要猜測數字。',
      '3. 回答請條理分明，善用重點條列與粗體標出關鍵數據。',
      '',
      '【2026 F1 賽季整理數據 JSON】',
      JSON.stringify(contextPayload)
    ].join('\n');
  }

  async function callGeminiApi({ mode, apiKey, proxyUrl, model, systemInstruction, chatHistory }) {
    const contents = chatHistory.map((msg) => ({
      role: msg.role === 'model' ? 'model' : 'user',
      parts: [{ text: msg.text }]
    }));

    const requestBody = {
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      contents,
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 1600
      }
    };

    const endpoint = mode === 'proxy'
      ? proxyUrl
      : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const headers = { 'Content-Type': 'application/json' };
    if (mode !== 'proxy') {
      headers['x-goog-api-key'] = apiKey;
    }

    const payload = mode === 'proxy' ? { model, ...requestBody } : requestBody;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        errMsg = errJson?.error?.message || errMsg;
      } catch (_) {
        const txt = await res.text().catch(() => '');
        if (txt) errMsg = txt.slice(0, 180);
      }
      throw new Error(errMsg);
    }

    const data = await res.json();
    const answer = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!answer) {
      throw new Error('Gemini API 未回傳文字內容。');
    }
    return answer;
  }

  function renderAiAnalystView(container, state) {
    const drivers = state.dataset.drivers || [];
    const primary = drivers.find((d) => d.driverId === state.selectedDriverId) || drivers[0];
    const { escapeHtml } = global.F1Meta;

    if (!state.aiState) {
      let savedKey = '';
      let savedProxy = DEFAULT_PROXY_URL;
      try {
        savedKey = sessionStorage.getItem(SESSION_KEY_STORAGE) || '';
        savedProxy = sessionStorage.getItem(SESSION_PROXY_STORAGE) || DEFAULT_PROXY_URL;
      } catch (_) {}

      state.aiState = {
        mode: savedProxy ? 'proxy' : 'direct',
        model: 'gemini-3.5-flash-lite',
        apiKey: savedKey,
        proxyUrl: savedProxy,
        compareDriverId: '',
        messages: []
      };
    }

    const aiState = state.aiState;
    const seasonProgressText = (state.dataset.completedRounds >= (state.dataset.totalRounds || 23))
      ? '2026 全季表現'
      : `2026 賽季截至 ${state.dataset.latestRaceName}`;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">AI Analyst 車手數據解讀 <span class="phase-tag">Gemini 已連線</span></h1>
          <p class="page-subtitle">已串接安全代理與 Gemini 模型，支援針對 2026 賽季車手戰績、排位轉換、DNF 與雙車手對決進行多輪問答。</p>
        </div>
        <button id="aiClearChatBtn" class="btn btn-sm">清空對話紀錄</button>
      </div>

      <div class="ai-grid">
        <!-- Left Config Sidebar -->
        <div class="card">
          <div class="card-title">
            <span>分析對象</span>
            <span class="card-badge" id="aiConnectionBadge">免 Key 本機分析</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <label style="font-size:0.78rem;color:var(--text-secondary);display:block;margin-bottom:5px;">主要分析車手</label>
              <select id="aiDriver1" class="select-control" style="width:100%;">
                ${drivers.map((d) => `<option value="${escapeHtml(d.driverId)}" ${d.driverId === primary.driverId ? 'selected' : ''}>P${d.position} · ${escapeHtml(d.name)} (${escapeHtml(d.team)})</option>`).join('')}
              </select>
            </div>

            <div>
              <label style="font-size:0.78rem;color:var(--text-secondary);display:block;margin-bottom:5px;">對比車手（選填）</label>
              <select id="aiDriver2" class="select-control" style="width:100%;">
                <option value="">不指定（單一車手深度分析）</option>
                ${drivers.map((d) => `<option value="${escapeHtml(d.driverId)}" ${d.driverId === aiState.compareDriverId ? 'selected' : ''}>P${d.position} · ${escapeHtml(d.name)} (${escapeHtml(d.team)})</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="ai-prompt-list">
            <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:6px;">點選常見問題直接測試：</div>
            <button class="ai-prompt-btn" data-q="請分析他 ${escapeHtml(seasonProgressText)} 的整體表現、得分效率與近期走勢？">📊 整體表現、得分效率與近期走勢</button>
            <button class="ai-prompt-btn" data-q="他在排位賽與正賽的轉換效率如何？哪幾站前進或退步最多？">⚡ 排位賽 vs 正賽名次轉換分析</button>
            <button class="ai-prompt-btn" data-q="他的完賽穩定度與 DNF 退賽紀錄如何？">🛡️ 完賽率與 DNF 穩定度紀錄</button>
            <button class="ai-prompt-btn" data-q="在所屬車隊與隊友對比中，他的貢獻與競爭力如何？">🏎️ 車隊貢獻與隊友對比分析</button>
          </div>

          <details class="ai-advanced-box">
            <summary>進階設定：選填 Gemini API（可不填）</summary>
            <div class="ai-advanced-body">
              <div style="font-size:0.75rem;color:var(--text-secondary);line-height:1.5;">
                不填 Key 即可使用內建數據問答；若希望改由 Google Gemini 模型生成更自由的文字分析，可於下方填入。
              </div>

              <div>
                <label style="font-size:0.75rem;color:var(--text-secondary);display:block;margin-bottom:4px;">連線方式</label>
                <select id="aiModeSelect" class="select-control" style="width:100%;">
                  <option value="direct" ${aiState.mode === 'direct' ? 'selected' : ''}>直連 Gemini API（個人 Key）</option>
                  <option value="proxy" ${aiState.mode === 'proxy' ? 'selected' : ''}>代理伺服器 URL</option>
                </select>
              </div>

              <div id="directKeyGroup" class="${aiState.mode === 'direct' ? '' : 'hidden'}">
                <label style="font-size:0.75rem;color:var(--text-secondary);display:block;margin-bottom:4px;">Gemini API Key</label>
                <input id="geminiKeyInput" type="password" class="input-control" style="width:100%;" placeholder="選填：AQ. 或 AIza...（留空即免 Key）" value="${escapeHtml(aiState.apiKey)}" />
              </div>

              <div id="proxyUrlGroup" class="${aiState.mode === 'proxy' ? '' : 'hidden'}">
                <label style="font-size:0.75rem;color:var(--text-secondary);display:block;margin-bottom:4px;">代理伺服器 Endpoint URL</label>
                <input id="proxyUrlInput" type="url" class="input-control" style="width:100%;" placeholder="https://your-worker.workers.dev" value="${escapeHtml(aiState.proxyUrl)}" />
              </div>

              <div>
                <label style="font-size:0.75rem;color:var(--text-secondary);display:block;margin-bottom:4px;">Gemini 模型</label>
                <select id="aiModelSelect" class="select-control" style="width:100%;">
                  <option value="gemini-3.5-flash-lite" ${aiState.model === 'gemini-3.5-flash-lite' ? 'selected' : ''}>gemini-3.5-flash-lite（快速・省額度）</option>
                  <option value="gemini-4-hydrogen" ${aiState.model === 'gemini-4-hydrogen' ? 'selected' : ''}>gemini-4-hydrogen（深度推理）</option>
                </select>
              </div>
            </div>
          </details>
        </div>

        <!-- Right Multi-Turn Chat Card -->
        <div class="card ai-chat-card">
          <div class="card-title">
            <span>2026 F1 數據分析問答室</span>
            <span class="card-badge" id="aiModeBadge">內建智慧數據引擎</span>
          </div>

          <div id="aiChatMessages" class="ai-chat-messages"></div>

          <form id="aiChatForm" class="ai-chat-input-row">
            <input
              id="aiQuestionInput"
              type="text"
              class="input-control"
              style="flex:1;"
              placeholder="試著問：他哪幾站表現最好？排位賽強還是正賽強？退賽幾次？"
              autocomplete="off"
            />
            <button id="aiRunBtn" type="submit" class="btn btn-primary">送出提問</button>
          </form>
        </div>
      </div>
    `;

    const sel1 = container.querySelector('#aiDriver1');
    const sel2 = container.querySelector('#aiDriver2');
    const modeSelect = container.querySelector('#aiModeSelect');
    const directGroup = container.querySelector('#directKeyGroup');
    const proxyGroup = container.querySelector('#proxyUrlGroup');
    const keyInput = container.querySelector('#geminiKeyInput');
    const proxyInput = container.querySelector('#proxyUrlInput');
    const modelSelect = container.querySelector('#aiModelSelect');
    const qInput = container.querySelector('#aiQuestionInput');
    const runBtn = container.querySelector('#aiRunBtn');
    const chatForm = container.querySelector('#aiChatForm');
    const messagesEl = container.querySelector('#aiChatMessages');
    const modeBadge = container.querySelector('#aiModeBadge');
    const connBadge = container.querySelector('#aiConnectionBadge');

    function syncConnectionBadges() {
      const hasGemini = aiState.mode === 'proxy'
        ? Boolean(aiState.proxyUrl.trim())
        : Boolean(aiState.apiKey.trim());

      if (hasGemini) {
        modeBadge.textContent = aiState.mode === 'proxy'
          ? `代理伺服器 · ${aiState.model}`
          : `Gemini API · ${aiState.model}`;
        connBadge.textContent = '已啟用 Gemini';
        connBadge.style.color = 'var(--accent-cyan)';
      } else {
        modeBadge.textContent = '內建智慧數據引擎（免 Key）';
        connBadge.textContent = '免 Key 本機分析';
        connBadge.style.color = 'var(--accent-green)';
      }
    }

    function renderMessages() {
      if (aiState.messages.length === 0) {
        const d1 = drivers.find((d) => d.driverId === sel1.value) || drivers[0];
        const d2 = sel2.value ? drivers.find((d) => d.driverId === sel2.value) : null;
        const introSummary = buildSmartLocalAnalysis(d1, d2, '', state.dataset);
        messagesEl.innerHTML = `
          <div class="ai-msg ai-msg-model">
            <div class="ai-msg-meta">數據預覽 · ${escapeHtml(d1.name)}${d2 ? ` vs ${escapeHtml(d2.name)}` : ''}</div>
            <div class="ai-msg-body">${renderSafeMarkdown(introSummary)}</div>
          </div>
          <div class="ai-empty-hint">
            👆 點擊左側「常見問題」或在下方直接輸入想查的指標（排位、正賽、DNF、近況、車隊比較）。
          </div>
        `;
        return;
      }

      messagesEl.innerHTML = aiState.messages.map((m) => `
        <div class="ai-msg ${m.role === 'user' ? 'ai-msg-user' : 'ai-msg-model'}">
          <div class="ai-msg-meta">
            ${m.role === 'user' ? '您' : `AI Analyst · ${escapeHtml(m.sourceTag || '數據引擎')}`}
          </div>
          <div class="ai-msg-body">
            ${m.pending
              ? '<span class="ai-typing">正在分析 2026 F1 數據並生成回答中...</span>'
              : (m.role === 'user' ? escapeHtml(m.text) : renderSafeMarkdown(m.text))}
          </div>
        </div>
      `).join('');

      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    async function sendQuestion(questionText) {
      const question = questionText.trim();
      if (!question) return;

      const d1 = drivers.find((d) => d.driverId === sel1.value) || drivers[0];
      const d2 = sel2.value ? drivers.find((d) => d.driverId === sel2.value) : null;

      aiState.messages.push({ role: 'user', text: question });
      const pendingMsg = { role: 'model', text: '', pending: true, sourceTag: aiState.model };
      aiState.messages.push(pendingMsg);
      renderMessages();

      const hasGemini = aiState.mode === 'proxy'
        ? Boolean(aiState.proxyUrl.trim())
        : Boolean(aiState.apiKey.trim());

      if (!hasGemini) {
        pendingMsg.pending = false;
        pendingMsg.sourceTag = '內建數據引擎';
        pendingMsg.text = buildSmartLocalAnalysis(d1, d2, question, state.dataset);
        renderMessages();
        return;
      }

      runBtn.disabled = true;
      qInput.disabled = true;

      try {
        const systemInstruction = buildSystemInstruction(d1, d2, state.dataset);
        const historyForApi = aiState.messages
          .filter((m) => !m.pending && m.text)
          .slice(-10);

        const answer = await callGeminiApi({
          mode: aiState.mode,
          apiKey: aiState.apiKey.trim(),
          proxyUrl: aiState.proxyUrl.trim(),
          model: aiState.model,
          systemInstruction,
          chatHistory: historyForApi
        });

        pendingMsg.pending = false;
        pendingMsg.sourceTag = aiState.mode === 'proxy' ? `${aiState.model} (Proxy)` : aiState.model;
        pendingMsg.text = answer;
      } catch (err) {
        pendingMsg.pending = false;
        pendingMsg.sourceTag = 'API 錯誤備援';
        pendingMsg.text = `**Gemini API 呼叫失敗**：\`${err.message}\`\n\n已自動改由內建數據引擎為您解答：\n\n---\n\n${buildSmartLocalAnalysis(d1, d2, question, state.dataset)}`;
      } finally {
        runBtn.disabled = false;
        qInput.disabled = false;
        qInput.focus();
        renderMessages();
      }
    }

    sel1.addEventListener('change', () => {
      state.selectedDriverId = sel1.value;
      aiState.messages = [];
      renderMessages();
    });

    sel2.addEventListener('change', () => {
      aiState.compareDriverId = sel2.value;
      aiState.messages = [];
      renderMessages();
    });

    modeSelect?.addEventListener('change', () => {
      aiState.mode = modeSelect.value;
      directGroup?.classList.toggle('hidden', aiState.mode !== 'direct');
      proxyGroup?.classList.toggle('hidden', aiState.mode !== 'proxy');
      syncConnectionBadges();
    });

    keyInput?.addEventListener('input', () => {
      aiState.apiKey = keyInput.value;
      try { sessionStorage.setItem(SESSION_KEY_STORAGE, aiState.apiKey); } catch (_) {}
      syncConnectionBadges();
    });

    proxyInput?.addEventListener('input', () => {
      aiState.proxyUrl = proxyInput.value;
      try { sessionStorage.setItem(SESSION_PROXY_STORAGE, aiState.proxyUrl); } catch (_) {}
      syncConnectionBadges();
    });

    modelSelect?.addEventListener('change', () => {
      aiState.model = modelSelect.value;
      syncConnectionBadges();
    });

    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = qInput.value;
      if (!q.trim()) return;
      qInput.value = '';
      sendQuestion(q);
    });

    container.querySelectorAll('.ai-prompt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        sendQuestion(btn.dataset.q);
      });
    });

    container.querySelector('#aiClearChatBtn')?.addEventListener('click', () => {
      aiState.messages = [];
      renderMessages();
    });

    syncConnectionBadges();
    renderMessages();
  }

  global.F1Views = global.F1Views || {};
  global.F1Views['ai-analyst'] = renderAiAnalystView;
})(window);
