(function (global) {
  'use strict';

  /**
   * 2026 F1 賽季卡達站後（第 22 站結束，共 23 站）基準快照資料
   * 當 Jolpica F1 API 無法連線、離線開啟或遭遇速率限制時作為自動備援資料。
   * 註：僅收錄已查證之 2026 積分榜與卡達站正賽成績；完整逐站歷程與排位賽數據會在連線 Jolpica API 時自動載入。
   */
  const CALENDAR_2026 = [
    { round: 1, raceName: 'Australian Grand Prix', circuit: 'Albert Park', shortName: 'AUS' },
    { round: 2, raceName: 'Chinese Grand Prix', circuit: 'Shanghai', shortName: 'CHN' },
    { round: 3, raceName: 'Japanese Grand Prix', circuit: 'Suzuka', shortName: 'JPN' },
    { round: 4, raceName: 'Bahrain Grand Prix', circuit: 'Sakhir', shortName: 'BHR' },
    { round: 5, raceName: 'Miami Grand Prix', circuit: 'Miami', shortName: 'MIA' },
    { round: 6, raceName: 'Canadian Grand Prix', circuit: 'Montreal', shortName: 'CAN' },
    { round: 7, raceName: 'Monaco Grand Prix', circuit: 'Monte Carlo', shortName: 'MON' },
    { round: 8, raceName: 'Spanish Grand Prix', circuit: 'Barcelona', shortName: 'ESP' },
    { round: 9, raceName: 'Austrian Grand Prix', circuit: 'Spielberg', shortName: 'AUT' },
    { round: 10, raceName: 'British Grand Prix', circuit: 'Silverstone', shortName: 'GBR' },
    { round: 11, raceName: 'Belgian Grand Prix', circuit: 'Spa-Francorchamps', shortName: 'BEL' },
    { round: 12, raceName: 'Hungarian Grand Prix', circuit: 'Hungaroring', shortName: 'HUN' },
    { round: 13, raceName: 'Dutch Grand Prix', circuit: 'Zandvoort', shortName: 'NED' },
    { round: 14, raceName: 'Italian Grand Prix', circuit: 'Monza', shortName: 'ITA' },
    { round: 15, raceName: 'Madrid Grand Prix', circuit: 'Madrid IFEMA', shortName: 'MAD' },
    { round: 16, raceName: 'Azerbaijan Grand Prix', circuit: 'Baku', shortName: 'AZE' },
    { round: 17, raceName: 'Singapore Grand Prix', circuit: 'Marina Bay', shortName: 'SIN' },
    { round: 18, raceName: 'United States Grand Prix', circuit: 'Austin', shortName: 'USA' },
    { round: 19, raceName: 'Mexico City Grand Prix', circuit: 'Mexico City', shortName: 'MEX' },
    { round: 20, raceName: 'São Paulo Grand Prix', circuit: 'Interlagos', shortName: 'BRA' },
    { round: 21, raceName: 'Las Vegas Grand Prix', circuit: 'Las Vegas', shortName: 'LVG' },
    { round: 22, raceName: 'Qatar Grand Prix', circuit: 'Lusail', shortName: 'QAT' },
    { round: 23, raceName: 'Abu Dhabi Grand Prix', circuit: 'Yas Marina', shortName: 'ABU' }
  ];

  // 卡達站（R22）正賽名次與積分
  const QATAR_GP_RESULTS = {
    antonelli: { pos: 1, points: 25, status: 'Finished', grid: 2 },
    russell: { pos: 2, points: 18, status: 'Finished', grid: 1 },
    piastri: { pos: 3, points: 15, status: 'Finished', grid: 3 },
    max_verstappen: { pos: 4, points: 12, status: 'Finished', grid: 4 },
    norris: { pos: 5, points: 10, status: 'Finished', grid: 5 },
    hamilton: { pos: 6, points: 8, status: 'Finished', grid: 6 },
    leclerc: { pos: 7, points: 6, status: 'Finished', grid: 7 },
    hadjar: { pos: 8, points: 4, status: 'Finished', grid: 8 },
    lawson: { pos: 9, points: 2, status: 'Finished', grid: 9 },
    bortoleto: { pos: 10, points: 1, status: 'Finished', grid: 10 },
    bearman: { pos: 11, points: 0, status: '+1 Lap', grid: 11 },
    hulkenberg: { pos: 12, points: 0, status: '+1 Lap', grid: 12 },
    colapinto: { pos: 13, points: 0, status: '+1 Lap', grid: 13 },
    gasly: { pos: 14, points: 0, status: '+1 Lap', grid: 14 },
    sainz: { pos: 15, points: 0, status: '+1 Lap', grid: 15 },
    camara: { pos: 16, points: 0, status: '+1 Lap', grid: 16 },
    albon: { pos: 17, points: 0, status: '+2 Laps', grid: 17 },
    perez: { pos: 18, points: 0, status: '+2 Laps', grid: 18 },
    bottas: { pos: 19, points: 0, status: '+3 Laps', grid: 19 },
    alonso: { pos: null, points: 0, status: 'DNF (Battery)', grid: 20 },
    stroll: { pos: null, points: 0, status: 'DNF', grid: 21 },
    lindblad: { pos: null, points: 0, status: 'DNF (Damage)', grid: 22 }
  };

  const SNAPSHOT_DRIVERS = [
    { driverId: 'antonelli', code: 'ANT', number: '12', name: 'Kimi Antonelli', nationality: 'Italian', constructorId: 'mercedes', team: 'Mercedes', pos: 1, points: 427, wins: 10, podiums: 17, poles: 7, fastestLaps: null },
    { driverId: 'max_verstappen', code: 'VER', number: '3', name: 'Max Verstappen', nationality: 'Dutch', constructorId: 'red_bull', team: 'Red Bull Racing', pos: 2, points: 316, wins: 4, podiums: 13, poles: null, fastestLaps: null },
    { driverId: 'russell', code: 'RUS', number: '63', name: 'George Russell', nationality: 'British', constructorId: 'mercedes', team: 'Mercedes', pos: 3, points: 282, wins: 3, podiums: 9, poles: null, fastestLaps: null },
    { driverId: 'hamilton', code: 'HAM', number: '44', name: 'Lewis Hamilton', nationality: 'British', constructorId: 'ferrari', team: 'Ferrari', pos: 4, points: 275, wins: 1, podiums: 7, poles: 1, fastestLaps: null },
    { driverId: 'norris', code: 'NOR', number: '1', name: 'Lando Norris', nationality: 'British', constructorId: 'mclaren', team: 'McLaren', pos: 5, points: 274, wins: 3, podiums: 7, poles: null, fastestLaps: null },
    { driverId: 'leclerc', code: 'LEC', number: '16', name: 'Charles Leclerc', nationality: 'Monegasque', constructorId: 'ferrari', team: 'Ferrari', pos: 6, points: 256, wins: 1, podiums: 6, poles: null, fastestLaps: null },
    { driverId: 'piastri', code: 'PIA', number: '81', name: 'Oscar Piastri', nationality: 'Australian', constructorId: 'mclaren', team: 'McLaren', pos: 7, points: 182, wins: 0, podiums: 4, poles: null, fastestLaps: null },
    { driverId: 'hadjar', code: 'HAD', number: '6', name: 'Isack Hadjar', nationality: 'French', constructorId: 'red_bull', team: 'Red Bull Racing', pos: 8, points: 126, wins: 0, podiums: null, poles: null, fastestLaps: null },
    { driverId: 'lawson', code: 'LAW', number: '30', name: 'Liam Lawson', nationality: 'New Zealander', constructorId: 'racing_bulls', team: 'Racing Bulls', pos: 9, points: 91, wins: 0, podiums: null, poles: null, fastestLaps: null },
    { driverId: 'gasly', code: 'GAS', number: '10', name: 'Pierre Gasly', nationality: 'French', constructorId: 'alpine', team: 'Alpine', pos: 10, points: 52, wins: 0, podiums: null, poles: null, fastestLaps: null },
    { driverId: 'lindblad', code: 'LIN', number: '41', name: 'Arvid Lindblad', nationality: 'British', constructorId: 'racing_bulls', team: 'Racing Bulls', pos: 11, points: 38, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'colapinto', code: 'COL', number: '43', name: 'Franco Colapinto', nationality: 'Argentine', constructorId: 'alpine', team: 'Alpine', pos: 12, points: 35, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'bearman', code: 'BEA', number: '87', name: 'Oliver Bearman', nationality: 'British', constructorId: 'haas', team: 'Haas F1 Team', pos: 13, points: 23, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'bortoleto', code: 'BOR', number: '5', name: 'Gabriel Bortoleto', nationality: 'Brazilian', constructorId: 'audi', team: 'Audi', pos: 14, points: 15, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'hulkenberg', code: 'HUL', number: '27', name: 'Nico Hülkenberg', nationality: 'German', constructorId: 'audi', team: 'Audi', pos: 15, points: 14, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'sainz', code: 'SAI', number: '55', name: 'Carlos Sainz', nationality: 'Spanish', constructorId: 'williams', team: 'Williams', pos: 16, points: 11, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'ocon', code: 'OCO', number: '31', name: 'Esteban Ocon', nationality: 'French', constructorId: 'haas', team: 'Haas F1 Team', pos: 17, points: 7, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'alonso', code: 'ALO', number: '14', name: 'Fernando Alonso', nationality: 'Spanish', constructorId: 'aston_martin', team: 'Aston Martin', pos: 18, points: 7, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'albon', code: 'ALB', number: '23', name: 'Alexander Albon', nationality: 'Thai', constructorId: 'williams', team: 'Williams', pos: 19, points: 5, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'tsunoda', code: 'TSU', number: '22', name: 'Yuki Tsunoda', nationality: 'Japanese', constructorId: 'racing_bulls', team: 'Racing Bulls', pos: 20, points: 1, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'hirakawa', code: 'HIR', number: '50', name: 'Ryo Hirakawa', nationality: 'Japanese', constructorId: 'haas', team: 'Haas F1 Team', pos: 21, points: 1, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'stroll', code: 'STR', number: '18', name: 'Lance Stroll', nationality: 'Canadian', constructorId: 'aston_martin', team: 'Aston Martin', pos: 22, points: 0, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'bottas', code: 'BOT', number: '77', name: 'Valtteri Bottas', nationality: 'Finnish', constructorId: 'cadillac', team: 'Cadillac', pos: 23, points: 0, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'perez', code: 'PER', number: '11', name: 'Sergio Pérez', nationality: 'Mexican', constructorId: 'cadillac', team: 'Cadillac', pos: 24, points: 0, wins: 0, podiums: 0, poles: 0, fastestLaps: null },
    { driverId: 'camara', code: 'CAM', number: '51', name: 'Rafael Câmara', nationality: 'Brazilian', constructorId: 'haas', team: 'Haas F1 Team', pos: 25, points: 0, wins: 0, podiums: 0, poles: 0, fastestLaps: null }
  ];

  const SNAPSHOT_CONSTRUCTORS = [
    { constructorId: 'mercedes', name: 'Mercedes', pos: 1, points: 709, wins: 13 },
    { constructorId: 'ferrari', name: 'Ferrari', pos: 2, points: 531, wins: 2 },
    { constructorId: 'red_bull', name: 'Red Bull Racing', pos: 3, points: 456, wins: 4 },
    { constructorId: 'mclaren', name: 'McLaren', pos: 4, points: 456, wins: 3 },
    { constructorId: 'racing_bulls', name: 'Racing Bulls', pos: 5, points: 116, wins: 0 },
    { constructorId: 'alpine', name: 'Alpine', pos: 6, points: 87, wins: 0 },
    { constructorId: 'haas', name: 'Haas F1 Team', pos: 7, points: 31, wins: 0 },
    { constructorId: 'audi', name: 'Audi', pos: 8, points: 29, wins: 0 },
    { constructorId: 'williams', name: 'Williams', pos: 9, points: 16, wins: 0 },
    { constructorId: 'aston_martin', name: 'Aston Martin', pos: 10, points: 7, wins: 0 },
    { constructorId: 'cadillac', name: 'Cadillac', pos: 11, points: 0, wins: 0 }
  ];

  function buildFallbackDataset() {
    const drivers = SNAPSHOT_DRIVERS.map((d) => {
      const teamMeta = global.F1Meta.resolveTeamMeta({ constructorId: d.constructorId, name: d.team });
      const qat = QATAR_GP_RESULTS[d.driverId];
      const raceHistory = [];

      if (qat) {
        raceHistory.push({
          round: 22,
          raceName: 'Qatar Grand Prix',
          shortName: 'QAT',
          date: '2026-11-29',
          finishPosition: qat.pos,
          finishText: qat.pos ? `P${qat.pos}` : 'DNF',
          points: qat.points,
          cumulativePoints: d.points,
          qualifyingPosition: qat.grid,
          status: qat.status,
          isDNF: qat.pos === null,
          fastestLap: false
        });
      }

      const avgFinish = qat && qat.pos ? qat.pos : null;
      const dnfCount = qat && qat.pos === null ? 1 : 0;

      return {
        driverId: d.driverId,
        code: d.code,
        number: d.number,
        name: d.name,
        nationality: d.nationality,
        flag: global.F1Meta.getFlag(d.nationality),
        team: teamMeta.name,
        teamId: teamMeta.id,
        teamColor: teamMeta.color,

        // Layer B: Season Stats
        position: d.pos,
        points: d.points,
        wins: d.wins,
        podiums: d.podiums,
        poles: d.poles,
        fastestLaps: d.fastestLaps,

        // Layer C: Race Performance
        raceHistory,
        dnfCount,
        avgFinish,
        avgQualifying: qat ? qat.grid : null,
        bestFinish: qat && qat.pos ? qat.pos : null,
        racesEntered: raceHistory.length,
        hasFullTelemetry: false
      };
    });

    const constructors = SNAPSHOT_CONSTRUCTORS.map((c) => {
      const meta = global.F1Meta.resolveTeamMeta({ constructorId: c.constructorId, name: c.name });
      const teamDrivers = drivers.filter((d) => d.teamId === meta.id);
      const podiumList = teamDrivers.map((d) => d.podiums).filter((v) => v !== null && v !== undefined);
      const podiums = podiumList.length ? podiumList.reduce((a, b) => a + b, 0) : null;
      return {
        ...meta,
        position: c.pos,
        points: c.points,
        wins: c.wins,
        podiums,
        avgFinish: null,
        drivers: teamDrivers
      };
    });

    return {
      season: '2026',
      completedRounds: 22,
      totalRounds: 23,
      latestRaceName: 'Qatar Grand Prix (R22)',
      nextRaceName: 'Abu Dhabi Grand Prix (R23)',
      source: 'snapshot',
      sourceLabel: '離線快照 (卡達站後)',
      fetchedAt: '2026-11-29T22:00:00Z',
      races: CALENDAR_2026.slice(0, 22),
      drivers,
      constructors
    };
  }

  global.F1Fallback = {
    CALENDAR_2026,
    buildFallbackDataset
  };
})(window);
