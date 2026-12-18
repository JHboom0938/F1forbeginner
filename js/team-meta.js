(function (global) {
  'use strict';

  const TEAM_META = {
    mercedes: {
      id: 'mercedes',
      name: 'Mercedes',
      fullName: 'Mercedes-AMG Petronas F1 Team',
      color: '#27F4D2',
      base: '英國 Brackley',
      flag: '🇩🇪',
      powerUnit: 'Mercedes',
      summary: '2026 新規動力單元時代的強勢霸主，由新科世界冠軍 Kimi Antonelli 與 George Russell 領銜，提前鎖定車隊總冠軍。'
    },
    ferrari: {
      id: 'ferrari',
      name: 'Ferrari',
      fullName: 'Scuderia Ferrari HP',
      color: '#E80020',
      base: '義大利 Maranello',
      flag: '🇮🇹',
      powerUnit: 'Ferrari',
      summary: 'Lewis Hamilton 與 Charles Leclerc 組成的全明星雙冠級陣容，本季穩定搶分並鎖定車隊榜年度亞軍。'
    },
    red_bull: {
      id: 'red_bull',
      name: 'Red Bull Racing',
      fullName: 'Oracle Red Bull Racing',
      color: '#3671C6',
      base: '英國 Milton Keynes',
      flag: '🇦🇹',
      powerUnit: 'Red Bull Ford',
      summary: '2026 首度啟用自家與 Ford 合作的 Red Bull Powertrains 動力單元，由 Max Verstappen 搭檔新秀 Isack Hadjar 出征。'
    },
    mclaren: {
      id: 'mclaren',
      name: 'McLaren',
      fullName: 'McLaren Formula 1 Team',
      color: '#FF8000',
      base: '英國 Woking',
      flag: '🇬🇧',
      powerUnit: 'Mercedes',
      summary: '衛冕勁旅 McLaren 由 Lando Norris 與 Oscar Piastri 領軍，收官前與 Red Bull Racing 同分並列第三，競爭白熱化。'
    },
    racing_bulls: {
      id: 'racing_bulls',
      name: 'Racing Bulls',
      fullName: 'Visa Cash App Racing Bulls F1 Team',
      color: '#6692FF',
      base: '義大利 Faenza',
      flag: '🇮🇹',
      powerUnit: 'Red Bull Ford',
      summary: '紅牛體系培訓與中游主力車隊，2026 年由 Liam Lawson 與英國新星 Arvid Lindblad 攜手穩居車隊榜前五。'
    },
    alpine: {
      id: 'alpine',
      name: 'Alpine',
      fullName: 'BWT Alpine F1 Team',
      color: '#FF87BC',
      base: '英國 Enstone',
      flag: '🇫🇷',
      powerUnit: 'Mercedes',
      summary: '2026 轉型改用 Mercedes 客戶動力單元後戰力回穩，由 Pierre Gasly 與 Franco Colapinto 擔任主力車手。'
    },
    haas: {
      id: 'haas',
      name: 'Haas F1 Team',
      fullName: 'MoneyGram Haas F1 Team',
      color: '#B6BABD',
      base: '美國 Kannapolis / 英國 Banbury',
      flag: '🇺🇸',
      powerUnit: 'Ferrari',
      summary: '持續深化 Ferrari 技術合作的美系車隊，Oliver Bearman 本季多次殺入積分區領跑車隊得分。'
    },
    audi: {
      id: 'audi',
      name: 'Audi',
      fullName: 'Audi F1 Team',
      color: '#F50537',
      base: '瑞士 Hinwil / 德國 Neuburg',
      flag: '🇩🇪',
      powerUnit: 'Audi',
      summary: '接手 Sauber 後於 2026 正式以原廠車隊與自研動力單元進軍 F1，由老將 Hülkenberg 帶領巴西新秀 Bortoleto 穩步累積積分。'
    },
    williams: {
      id: 'williams',
      name: 'Williams',
      fullName: 'Atlassian Williams Racing',
      color: '#64C4FF',
      base: '英國 Grove',
      flag: '🇬🇧',
      powerUnit: 'Mercedes',
      summary: '老牌英國勁旅搭載 Mercedes 動力單元，由 Carlos Sainz 與 Alexander Albon 組建經驗豐富的雙主將陣容。'
    },
    aston_martin: {
      id: 'aston_martin',
      name: 'Aston Martin',
      fullName: 'Aston Martin Aramco F1 Team',
      color: '#229971',
      base: '英國 Silverstone',
      flag: '🇬🇧',
      powerUnit: 'Honda',
      summary: '2026 轉為 Honda 專屬廠隊合作夥伴，由兩屆世界冠軍 Fernando Alonso 領軍與 Lance Stroll 持續調校新世代賽車。'
    },
    cadillac: {
      id: 'cadillac',
      name: 'Cadillac',
      fullName: 'Cadillac F1 Team',
      color: '#D4AF37',
      base: '美國 Charlotte / 英國 Silverstone',
      flag: '🇺🇸',
      powerUnit: 'Ferrari',
      summary: '2026 年強勢擴編加入的第 11 支全新 F1 車隊，首年採用 Ferrari 動力單元，並由經驗豐富的 Bottas 與 Pérez 雙老將坐鎮打底。'
    }
  };

  // Aliases for Jolpica constructorIds
  TEAM_META.rb = TEAM_META.racing_bulls;
  TEAM_META.sauber = TEAM_META.audi;

  const NATIONALITY_FLAGS = {
    Italian: '🇮🇹',
    Dutch: '🇳🇱',
    British: '🇬🇧',
    Monegasque: '🇲🇨',
    Australian: '🇦🇺',
    French: '🇫🇷',
    'New Zealander': '🇳🇿',
    Argentine: '🇦🇷',
    Brazilian: '🇧🇷',
    German: '🇩🇪',
    Spanish: '🇪🇸',
    Thai: '🇹🇭',
    Japanese: '🇯🇵',
    Canadian: '🇨🇦',
    Mexican: '🇲🇽',
    Finnish: '🇫🇮',
    American: '🇺🇸',
    Swiss: '🇨🇭',
    Austrian: '🇦🇹'
  };

  function resolveTeamMeta(constructorObj) {
    if (!constructorObj) {
      return {
        id: 'unknown',
        name: '未登錄車隊',
        fullName: 'Independent',
        color: '#8A94A6',
        base: '—',
        flag: '🏁',
        powerUnit: '—',
        summary: '暫無車隊介紹資料。'
      };
    }
    const rawId = (constructorObj.constructorId || '').toLowerCase();
    const rawName = (constructorObj.name || '').toLowerCase();

    if (TEAM_META[rawId]) return TEAM_META[rawId];
    if (rawName.includes('mercedes')) return TEAM_META.mercedes;
    if (rawName.includes('red bull') && !rawName.includes('racing')) return TEAM_META.red_bull;
    if (rawName.includes('racing bulls') || rawName === 'rb') return TEAM_META.racing_bulls;
    if (rawName.includes('ferrari')) return TEAM_META.ferrari;
    if (rawName.includes('mclaren')) return TEAM_META.mclaren;
    if (rawName.includes('alpine')) return TEAM_META.alpine;
    if (rawName.includes('haas')) return TEAM_META.haas;
    if (rawName.includes('audi') || rawName.includes('sauber')) return TEAM_META.audi;
    if (rawName.includes('williams')) return TEAM_META.williams;
    if (rawName.includes('aston')) return TEAM_META.aston_martin;
    if (rawName.includes('cadillac')) return TEAM_META.cadillac;

    return {
      id: rawId || 'unknown',
      name: constructorObj.name || 'Unknown Team',
      fullName: constructorObj.name || 'Unknown Team',
      color: '#8A94A6',
      base: constructorObj.nationality || '—',
      flag: getFlag(constructorObj.nationality),
      powerUnit: '—',
      summary: '2026 FIA F1 世界錦標賽參賽車隊。'
    };
  }

  function getUniqueTeams() {
    const seen = new Set();
    const list = [];
    for (const key of Object.keys(TEAM_META)) {
      const t = TEAM_META[key];
      if (!seen.has(t.id)) {
        seen.add(t.id);
        list.push(t);
      }
    }
    return list;
  }

  function getFlag(nationality) {
    return NATIONALITY_FLAGS[nationality] || '🏁';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumber(val, digits) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    return digits !== undefined ? Number(val).toFixed(digits) : String(val);
  }

  global.F1Meta = {
    TEAM_META,
    resolveTeamMeta,
    getUniqueTeams,
    getFlag,
    escapeHtml,
    formatNumber
  };
})(window);
