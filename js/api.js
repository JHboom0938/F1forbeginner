(function (global) {
  'use strict';

  const JOLPICA_BASE = 'https://api.jolpi.ca/ergast/f1/2026';
  const CACHE_KEY = 'f1_2026_jolpica_cache_v4';
  const OLD_CACHE_KEYS = ['f1_2026_jolpica_cache_v1', 'f1_2026_jolpica_cache_v2', 'f1_2026_jolpica_cache_v3'];
  const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function fetchJsonWithTimeout(url, timeoutMs = 10000, retries = 2) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal
        });
        if (res.status === 429 && attempt < retries) {
          clearTimeout(timer);
          await sleep(1100 * (attempt + 1));
          continue;
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} for ${url}`);
        }
        return await res.json();
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(`Failed after retries for ${url}`);
  }

  async function fetchPaginatedRaceTable(endpoint) {
    const limit = 100;
    let offset = 0;
    let total = Infinity;
    const raceMap = new Map();
    let safetyPages = 0;

    while (offset < total && safetyPages < 12) {
      if (safetyPages > 0) {
        await sleep(260); // Respect Jolpica 4 req/s burst limit
      }
      const sep = endpoint.includes('?') ? '&' : '?';
      const url = `${JOLPICA_BASE}/${endpoint}${sep}limit=${limit}&offset=${offset}`;
      const payload = await fetchJsonWithTimeout(url);
      const mr = payload?.MRData;
      if (!mr) break;

      total = Number(mr.total || 0);
      const races = mr.RaceTable?.Races || [];
      if (races.length === 0) break;

      for (const race of races) {
        const roundNum = Number(race.round);
        if (!raceMap.has(roundNum)) {
          raceMap.set(roundNum, {
            ...race,
            Results: [...(race.Results || [])],
            QualifyingResults: [...(race.QualifyingResults || [])]
          });
        } else {
          const existing = raceMap.get(roundNum);
          if (race.Results) existing.Results.push(...race.Results);
          if (race.QualifyingResults) existing.QualifyingResults.push(...race.QualifyingResults);
        }
      }

      offset += limit;
      safetyPages += 1;
    }

    return Array.from(raceMap.values()).sort((a, b) => Number(a.round) - Number(b.round));
  }

  function isDnfStatus(statusText, positionText) {
    if (positionText && /^\d+$/.test(positionText)) {
      const s = (statusText || '').toLowerCase();
      if (s === 'finished' || s.startsWith('+') || s.includes('lap')) {
        return false;
      }
    }
    return true;
  }

  function createDriverEntry(driverObj, constructorObj, fallbackMeta, overrides = {}) {
    const d = driverObj || {};
    const teamMeta = constructorObj
      ? global.F1Meta.resolveTeamMeta(constructorObj)
      : (fallbackMeta
          ? { id: fallbackMeta.teamId, name: fallbackMeta.team, color: fallbackMeta.teamColor }
          : { id: 'unknown', name: '未登錄車隊', color: '#8A94A6' });
    const fullName = `${d.givenName || ''} ${d.familyName || ''}`.trim() || d.driverId;

    return {
      driverId: d.driverId,
      code: d.code || fallbackMeta?.code || (d.familyName ? d.familyName.slice(0, 3).toUpperCase() : 'DRV'),
      number: d.permanentNumber || fallbackMeta?.number || '—',
      name: fullName,
      nationality: d.nationality || fallbackMeta?.nationality || 'Unknown',
      flag: global.F1Meta.getFlag(d.nationality || fallbackMeta?.nationality),
      team: teamMeta.name,
      teamId: teamMeta.id,
      teamColor: teamMeta.color,

      position: overrides.position ?? 99,
      points: overrides.points ?? 0,
      wins: overrides.wins ?? 0,
      podiums: 0,
      poles: overrides.poles ?? 0,
      fastestLaps: 0,

      raceHistory: [],
      dnfCount: 0,
      avgFinish: null,
      avgQualifying: null,
      bestFinish: null,
      racesEntered: 0,
      hasFullTelemetry: true
    };
  }

  function normalizeJolpicaDataset(standingsPayload, constructorStandingsPayload, driversPayload, schedulePayload, resultRaces, qualifyingRaces) {
    const standingsList = standingsPayload?.MRData?.StandingsTable?.StandingsLists?.[0];
    const driverStandings = standingsList?.DriverStandings || [];
    const constructorStandings = constructorStandingsPayload?.MRData?.StandingsTable?.StandingsLists?.[0]?.ConstructorStandings || [];
    const driverDirectory = driversPayload?.MRData?.DriverTable?.Drivers || [];
    const scheduleRaces = schedulePayload?.MRData?.RaceTable?.Races || [];

    if (driverStandings.length === 0 && resultRaces.length === 0) {
      throw new Error('Jolpica API returned empty 2026 dataset');
    }

    // Build fallback metadata lookup & /drivers.json directory lookup
    const fallbackDrivers = global.F1Fallback.buildFallbackDataset().drivers;
    const fallbackById = new Map(fallbackDrivers.map((d) => [d.driverId, d]));
    const directoryById = new Map(driverDirectory.map((d) => [d.driverId, d]));

    const driverMap = new Map();

    // 1. Seed from official DriverStandings
    for (const row of driverStandings) {
      const d = row.Driver || {};
      const dirInfo = directoryById.get(d.driverId);
      const mergedDriver = { ...dirInfo, ...d };
      const constructorObj = row.Constructors?.[row.Constructors.length - 1];
      const fb = fallbackById.get(d.driverId);

      driverMap.set(
        d.driverId,
        createDriverEntry(mergedDriver, constructorObj, fb, {
          position: Number(row.position) || 99,
          points: Number(row.points) || 0,
          wins: Number(row.wins) || 0
        })
      );
    }

    // 2. Build qualifying lookup (and enrich missing drivers/teams from qualifying)
    const hasQualifyingData = qualifyingRaces.length > 0;
    if (!hasQualifyingData) {
      for (const driver of driverMap.values()) {
        driver.poles = null;
      }
    }

    const qualLookup = new Map();
    for (const race of qualifyingRaces) {
      const roundNum = Number(race.round);
      const map = new Map();
      for (const q of race.QualifyingResults || []) {
        const did = q.Driver?.driverId;
        if (!did) continue;

        if (!driverMap.has(did)) {
          const mergedDriver = { ...directoryById.get(did), ...q.Driver };
          driverMap.set(
            did,
            createDriverEntry(mergedDriver, q.Constructor, fallbackById.get(did), {
              position: driverMap.size + 1
            })
          );
        } else if (q.Constructor && driverMap.get(did).teamId === 'unknown') {
          const teamMeta = global.F1Meta.resolveTeamMeta(q.Constructor);
          driverMap.get(did).team = teamMeta.name;
          driverMap.get(did).teamId = teamMeta.id;
          driverMap.get(did).teamColor = teamMeta.color;
        }

        const qPos = Number(q.position);
        if (qPos) {
          map.set(did, qPos);
          if (qPos === 1 && driverMap.has(did)) {
            driverMap.get(did).poles = (driverMap.get(did).poles || 0) + 1;
          }
        }
      }
      qualLookup.set(roundNum, map);
    }

    // 3. Process race results (adding any race starter omitted from standings, ignoring unused FP1-only /drivers.json entries)
    const roundSummaries = [];
    for (const race of resultRaces) {
      const roundNum = Number(race.round);
      const raceNameLower = (race.raceName || '').toLowerCase();
      const calMatch = global.F1Fallback.CALENDAR_2026.find(
        (c) => raceNameLower && c.raceName.toLowerCase() === raceNameLower
      ) || global.F1Fallback.CALENDAR_2026.find((c) => c.round === roundNum);
      const shortName = calMatch ? calMatch.shortName : `R${roundNum}`;
      roundSummaries.push({
        round: roundNum,
        raceName: race.raceName,
        shortName,
        date: race.date
      });

      const qMap = qualLookup.get(roundNum) || new Map();

      for (const res of race.Results || []) {
        const did = res.Driver?.driverId;
        if (!did) continue;

        if (!driverMap.has(did)) {
          const mergedDriver = { ...directoryById.get(did), ...res.Driver };
          driverMap.set(
            did,
            createDriverEntry(mergedDriver, res.Constructor, fallbackById.get(did), {
              position: driverMap.size + 1,
              poles: hasQualifyingData ? 0 : null
            })
          );
        }

        const driver = driverMap.get(did);

        // Update team info from latest race constructor if missing
        if (res.Constructor && (driver.team === '未登錄車隊' || driver.teamId === 'unknown')) {
          const teamMeta = global.F1Meta.resolveTeamMeta(res.Constructor);
          driver.team = teamMeta.name;
          driver.teamId = teamMeta.id;
          driver.teamColor = teamMeta.color;
        }
        if (driver.number === '—' && res.number) {
          driver.number = res.number;
        }

        const finishPos = Number(res.position);
        const dnf = isDnfStatus(res.status, res.positionText);
        const pts = Number(res.points) || 0;
        const qualPos = qMap.get(did) || (Number(res.grid) > 0 ? Number(res.grid) : null);
        const hasFL = res.FastestLap?.rank === '1';

        if (!dnf && finishPos >= 1 && finishPos <= 3) driver.podiums += 1;
        if (hasFL) driver.fastestLaps += 1;
        if (dnf) driver.dnfCount += 1;

        driver.raceHistory.push({
          round: roundNum,
          raceName: race.raceName,
          shortName,
          date: race.date,
          finishPosition: dnf ? null : finishPos,
          finishText: dnf ? 'DNF' : `P${finishPos}`,
          points: pts,
          cumulativePoints: 0,
          qualifyingPosition: qualPos,
          status: res.status || (dnf ? 'DNF' : 'Finished'),
          isDNF: dnf,
          fastestLap: hasFL
        });
      }
    }

    // 4. Compute Layer C aggregates & cumulative points
    const drivers = Array.from(driverMap.values()).map((driver) => {
      driver.raceHistory.sort((a, b) => a.round - b.round);
      let running = 0;
      const finishedPositions = [];
      const qualPositions = [];

      for (const item of driver.raceHistory) {
        running += item.points;
        item.cumulativePoints = running;
        if (!item.isDNF && item.finishPosition) {
          finishedPositions.push(item.finishPosition);
        }
        if (item.qualifyingPosition) {
          qualPositions.push(item.qualifyingPosition);
        }
      }

      driver.racesEntered = driver.raceHistory.length;
      driver.avgFinish = finishedPositions.length
        ? finishedPositions.reduce((s, p) => s + p, 0) / finishedPositions.length
        : null;
      driver.avgQualifying = qualPositions.length
        ? qualPositions.reduce((s, p) => s + p, 0) / qualPositions.length
        : null;
      driver.bestFinish = finishedPositions.length ? Math.min(...finishedPositions) : null;
      driver.hasFullTelemetry = driver.raceHistory.length > 0;

      return driver;
    });

    drivers.sort((a, b) => a.position - b.position || b.points - a.points);

    // 5. Build Constructors Standings & Roster
    const teamMap = new Map();
    for (const cRow of constructorStandings) {
      const meta = global.F1Meta.resolveTeamMeta(cRow.Constructor);
      teamMap.set(meta.id, {
        ...meta,
        position: Number(cRow.position) || 99,
        points: Number(cRow.points) || 0,
        wins: Number(cRow.wins) || 0,
        podiums: 0,
        avgFinish: null,
        drivers: []
      });
    }

    for (const baseMeta of global.F1Meta.getUniqueTeams()) {
      if (!teamMap.has(baseMeta.id)) {
        teamMap.set(baseMeta.id, {
          ...baseMeta,
          position: teamMap.size + 1,
          points: 0,
          wins: 0,
          podiums: 0,
          avgFinish: null,
          drivers: []
        });
      }
    }

    for (const d of drivers) {
      if (teamMap.has(d.teamId)) {
        teamMap.get(d.teamId).drivers.push(d);
      }
    }

    const constructors = Array.from(teamMap.values()).map((team) => {
      const teamDrivers = team.drivers.sort((a, b) => a.position - b.position);
      const podiums = teamDrivers.reduce((sum, d) => sum + (d.podiums || 0), 0);
      const allFinishes = teamDrivers.flatMap((d) =>
        (d.raceHistory || []).filter((r) => !r.isDNF && r.finishPosition).map((r) => r.finishPosition)
      );
      const avgFinish = allFinishes.length
        ? allFinishes.reduce((s, p) => s + p, 0) / allFinishes.length
        : null;
      const poles = teamDrivers.every((d) => d.poles === null)
        ? null
        : teamDrivers.reduce((sum, d) => sum + (d.poles || 0), 0);

      // If constructorStandings was unavailable, sum driver points/wins
      const fallbackPts = teamDrivers.reduce((s, d) => s + (d.points || 0), 0);
      const fallbackWins = teamDrivers.reduce((s, d) => s + (d.wins || 0), 0);

      return {
        ...team,
        points: constructorStandings.length ? team.points : fallbackPts,
        wins: constructorStandings.length ? team.wins : fallbackWins,
        podiums,
        poles,
        avgFinish,
        drivers: teamDrivers
      };
    }).sort((a, b) => a.position - b.position || b.points - a.points);

    const completedRounds = Number(standingsList?.round) || roundSummaries.length || 22;
    const totalRounds = scheduleRaces.length || Math.max(completedRounds, 23);
    const latestRace = roundSummaries[roundSummaries.length - 1];
    const nextScheduleRace = scheduleRaces.find((r) => Number(r.round) === completedRounds + 1);
    const nextRaceName = nextScheduleRace
      ? `${nextScheduleRace.raceName} (R${nextScheduleRace.round})`
      : (completedRounds < totalRounds ? 'Abu Dhabi Grand Prix' : null);

    return {
      season: '2026',
      completedRounds,
      totalRounds,
      latestRaceName: latestRace ? `${latestRace.raceName} (R${latestRace.round})` : `Round ${completedRounds}`,
      nextRaceName,
      source: 'live',
      sourceLabel: 'Jolpica F1 API (即時)',
      fetchedAt: new Date().toISOString(),
      races: roundSummaries,
      drivers,
      constructors
    };
  }

  async function loadSeasonData(options = {}) {
    const { forceRefresh = false } = options;

    try {
      OLD_CACHE_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch (_) {
      // Ignore storage cleanup errors
    }

    if (!forceRefresh) {
      try {
        const rawCache = localStorage.getItem(CACHE_KEY);
        if (rawCache) {
          const parsed = JSON.parse(rawCache);
          if (parsed && Date.now() - parsed.cachedAt < CACHE_TTL_MS && parsed.data?.drivers?.length) {
            return { ...parsed.data, fromCache: true };
          }
        }
      } catch (_) {
        // Ignore storage read errors
      }
    }

    try {
      const [standingsPayload, constructorStandingsPayload, driversPayload, schedulePayload] = await Promise.all([
        fetchJsonWithTimeout(`${JOLPICA_BASE}/driverstandings.json`),
        fetchJsonWithTimeout(`${JOLPICA_BASE}/constructorstandings.json`).catch(() => null),
        fetchJsonWithTimeout(`${JOLPICA_BASE}/drivers.json?limit=100`),
        fetchJsonWithTimeout(`${JOLPICA_BASE}.json`).catch(() => null)
      ]);

      await sleep(260);
      const resultRaces = await fetchPaginatedRaceTable('results.json');

      await sleep(260);
      const qualifyingRaces = await fetchPaginatedRaceTable('qualifying.json').catch(() => []);

      const normalized = normalizeJolpicaDataset(
        standingsPayload,
        constructorStandingsPayload,
        driversPayload,
        schedulePayload,
        resultRaces,
        qualifyingRaces
      );

      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({
          cachedAt: Date.now(),
          data: normalized
        }));
      } catch (_) {
        // Ignore storage quota errors
      }

      return normalized;
    } catch (err) {
      console.warn('[F1Api] Falling back to verified 2026 Qatar GP snapshot:', err.message || err);
      const fallback = global.F1Fallback.buildFallbackDataset();
      fallback.fallbackReason = err.message || '無法連線至 Jolpica F1 API';
      return fallback;
    }
  }

  global.F1Api = {
    loadSeasonData
  };
})(window);
