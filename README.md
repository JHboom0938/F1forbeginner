# 2026 F1 車手數據分析平台 (2026 F1 Driver Analytics Platform)

以 2026 Formula 1 賽季為核心的車手數據分析平台，支援瀏覽全部車手、查看個人表現趨勢、任選兩位車手進行多維度對比，並預留第二階段 AI Analyst 數據分析介面。

## 專案結構

```text
f1-2026-driver-analytics/
├── index.html               # 應用程式主入口與導覽列
├── styles/
│   └── main.css             # 賽道遙測深色主題與響應式樣式
├── js/
│   ├── team-meta.js         # 2026 車隊配色、國旗與工具函式
│   ├── fallback-data.js     # 2026 卡達站後（R23）基準離線快照資料
│   ├── api.js               # Jolpica F1 API 資料抓取、分頁與三層指標計算
│   ├── charts.js            # Chart.js 折線圖、長條圖與雷達圖管理器
│   ├── app.js               # 路由切換、狀態管理與初始化控制器
│   └── views/
│       ├── home.js          # Home：賽季概況、積分榜、熱門車手
│       ├── teams.js         # Teams：11 支車隊介紹、車隊積分榜與動力單元篩選
│       ├── drivers.js       # Drivers：全部車手資料庫、搜尋與篩選
│       ├── profile.js       # Driver Profile：個人詳細數據與表現趨勢
│       ├── compare.js       # Compare：雙車手數據比較與雷達圖
│       └── ai-analyst.js    # AI Analyst（第二階段）：多輪對話與 Gemini API 串接
├── worker/
│   └── gemini-proxy.js      # Cloudflare Worker 安全代理範例（免將 Key 放前端）
└── README.md
```

## 核心頁面功能

1. **Home（賽季概況與積分榜）**：顯示 2026 冠軍領先者、P3 積分激戰差距、熱門焦點車手卡片、完整車手積分榜與 Top 10 長條圖。
2. **Drivers（全部車手資料庫）**：支援關鍵字搜尋（姓名、車號、代碼、國籍、車隊）、依車隊篩選、僅看有積分車手，以及多種排序方式。
3. **Driver Profile（車手個人數據）**：涵蓋 A. 基本資料、B. 賽季統計（名次、積分、勝場、頒獎台、桿位、最快單圈）與 C. 比賽表現（逐站排位／完賽折線圖、每站積分、DNF 次數、平均完賽名次）。
4. **Compare（雙車手比較）**：支援快速熱門組合與任意兩位車手對比，提供核心數據對照、六維戰力雷達圖、累積積分追逐折線圖及每站得分長條圖。
5. **AI Analyst（免 Key 智慧數據問答 ＋ 選填 Gemini API）**：
   - 內建 2026 賽季數據解析引擎，不需填寫任何 API Key 即可針對車手表現、得分分站、排位／正賽名次轉換、DNF 穩定度、近期走勢、車隊貢獻與雙車手交手比分即時問答。
   - 亦於折疊「進階設定」保留選填 Gemini API（直連 BYOK 或透過 [worker/gemini-proxy.js](worker/gemini-proxy.js) 代理模式）。

## 資料來源與更新方式

- **即時 API**：使用 [Jolpica F1 API](https://api.jolpi.ca/docs/)（`https://api.jolpi.ca/ergast/f1/2026/`）抓取 `/driverstandings.json`、`/drivers.json`、`/results.json`（含自動分頁）與 `/qualifying.json`。
- **離線快照備援**：若在離線或 API 暫時無法連線的環境下開啟，系統會自動切換至卡達站（R23）後驗證快照，確保頁面可正常瀏覽。
- **阿布達比站結束後更新**：點擊右上角「更新資料」按鈕即可清除快取並重新從 Jolpica API 抓取最新最終賽季數據。

## 本機開啟方式

- **方式一（最簡單）**：直接用瀏覽器雙擊開啟 `index.html`。
- **方式二（建議）**：在專案資料夾執行靜態伺服器，例如：
  ```bash
  python -m http.server 8080
  ```
  接著打開 `http://localhost:8080`。
