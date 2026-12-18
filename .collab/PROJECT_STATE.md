# 项目实时状态快照（PROJECT_STATE）

> **所有 Agent 每次会话开始必读第一份文件，结束前必须更新。**

- **项目名称**：RunCast（跑者专属天气预报）
- **当前阶段**：`DONE — 原架构师独立复审通过 + T-009 完整收尾完成（2026-12-18 15:39）；T-001 ~ T-009 全部 DONE，0 P0 / 0 P1 / 0 遗留 P2`
- **最后更新时间**：`2026-12-18 15:39`
- **最后更新者**：`Original Architect (Antigravity / Gemini)`

---

## 1. 整体进度总览

| 阶段 | 包含任务 | 状态 | 说明 |
| :--- | :--- | :--- | :--- |
| Phase 0 · 架构与规范 | PRD / SPEC / DESIGN / `.collab/` | **DONE** | 契约已落盘（基线提交 `3415490`） |
| Phase 0.5 · 契约加固 | Lead / ADR-006~012 + git 基线 | **DONE** | 补齐评分/数据层/UI 边界/基座版本/并行执行/PRD 口径/worktree 路径；见 `DECISIONS.md` |
| Wave 0 · 工程基座 | `T-001` | **DONE** | 交付提交 `6f872d9` + `48d4ca3`（`task/t-001`）；lead 复核三条门禁通过并合入 `main`（merge `e41a05e`）；Vite 5 + React 18 + TS 5.9 strict + Tailwind 3 + Vitest 3 + RTL + jest-dom 6 |
| Wave 1 · 核心模块（可并行，独立 worktree） | `T-002` / `T-003` / `T-004` | **DONE** | T-002 `task/t-002 @ 3e04686`（merge `b459731`）；T-003 `task/t-003 @ 00d4d6a`（merge `ba3e990`）；T-004 `task/t-004 @ 100c947`（+ `a6213c9`，merge `3a34e69`）；三路均 lead 复核三条门禁通过；main 合并后累计 13 files / 446 tests |
| Wave 2 · 应用集成 | `T-005` | **DONE** | Owner `deepseek-flash`；`src/hooks/**` + `src/App.tsx`；交付 `e581d36` + `86c00b0`；lead 复核三条门禁通过后合入 main（merge `ae19fbe`，无冲突）；main 合并后 15 files / 470 tests 全绿 |
| Wave 3 · 验收与审查（顺序） | `T-006` → `T-007` | **DONE（结论 CHANGES_REQUESTED）** | T-006 `task/t-006 @ 0779cc1`（merge `c410294`）；T-007 `task/t-007 @ b322224`（merge `3002165`）只读审查，P0=0 / P1=1 / P2=7，报告 `.collab/REVIEW_REPORT.md` |
| Wave 4 · 审查返修与收尾 | `T-008`（P1-1）/ `T-009`（P2 打包） | **全部 DONE** | T-008（merge `6fde5db`）关闭 P1-1；原架构师复审（`.collab/ARCHITECT_REVIEW.md`）结论 `通过`；随后完成 `T-009`（ADR-014），关闭 T-007 7 条 P2 + 复审 6 条 P2，main **18 files / 528 tests passed**、0 浏览器控制台报错 |

---

## 2. 最新工程验证状态

> 以下为 T-001 ~ T-005 各自在独立 worktree 与 main 合并后的实际运行结果。

- `npm run typecheck`：**PASS** — `tsc -b --noEmit`，0 errors（退出码 0）
- `npm run test`：**PASS** — `vitest run`：`Test Files 1 passed (1)`、`Tests 14 passed (14)`（`src/utils/__tests__/format.test.ts`，T-001 基线）
- `npm run build`：**PASS** — `tsc -b && vite build`，`✓ 2247 modules transformed`，`✓ built in 2.26s`，产出 `dist/index.html`、`dist/assets/index-*.css`（5.85 kB）、`dist/assets/index-*.js`（146.60 kB）（T-001 基线）
- **typecheck 探针（ADR-009）**：临时写入 `src/__typecheck_probe__.ts`（`export const probe: number = 'this is intentionally not a number';`）→ `npm run typecheck` 退出码 **2**，报错 `src/__typecheck_probe__.ts(2,14): error TS2322: Type 'string' is not assignable to type 'number'.`；删除探针后复跑退出码 **0**。
- **RTL / jest-dom / 别名正向探针（临时，已删除）**：临时组件测试 `render(<App />)` + `toBeInTheDocument()` 类型检查通过，`npm run test` 曾为 17 passed（14 正式 + 3 探针）；证明 jsdom + globals + jest-dom 类型增强 + `@` 别名可用。探针文件未提交。
- **实际安装版本（`npm ls ... --depth=0`）**：react 18.3.1、react-dom 18.3.1、vite 5.4.21、@vitejs/plugin-react 4.7.0、tailwindcss 3.4.19、typescript 5.9.3、vitest 3.2.7、@testing-library/react 16.3.3、@testing-library/jest-dom 6.10.0、@testing-library/dom 10.4.2、jsdom 26.1.0、lucide-react 1.94.0；`package-lock.json` 已提交，未安装 React 19 / Tailwind 4 / Vitest 5。
- **环境**：Node v22.20.0、npm 10.9.3。
- **lead 合闸复核（2026-12-18 13:44）**：worktree 内 lead 复跑 typecheck 0 / test 14 passed / build PASS；`git merge --no-ff task/t-001` 生成 `e41a05e`；main 安装依赖后复跑三条门禁均为 0（test：1 file / 14 passed）。注：合闸初测时 Vitest 把仓内 `.worktrees/t-001` 副本也扫进来（2 files / 28 tests），按 ADR-012 移出后已恢复正确计数。
- **T-002 复核（2026-12-18 13:54）**：`task/t-002`（`3e04686` + `e20d099`）仅改 `src/services/**` 与 `.collab`；lead 在 worktree 复跑 typecheck 0 / test **138 passed（4 files，format 14 + services 124）** / build PASS；合并 `main` 后复跑同结果。API 导出提示见下方风险区的 T-002 条与 HANDOFF_LOG。
- **T-003 复核（2026-12-18 13:58）**：`task/t-003`（`00d4d6a` + `b898d4e`）仅改 `src/engine/**` 与 `.collab`；lead 在 worktree 复跑 typecheck 0 / test **289 passed（7 files，format 14 + engine 275）** / build PASS；已合入 main。G1–G4 黄金用例已写入单测并锁定；接口约定见 HANDOFF_LOG T-003。
- **T-004 复核（2026-12-18 14:03）**：`task/t-004`（`100c947` + `a6213c9`）仅改 `src/components/**` 与 `.collab`；lead 在 worktree 复跑 typecheck 0 / test **47 passed（4 files，format 14 + components 33）** / build PASS；合并后 main 复跑 typecheck 0 / test **446 passed（13 files）** / build PASS。已合入 main（merge `3a34e69`）。
- **T-005 自测（2026-12-18 14:15，worktree `D:\github\runcast-wt\t-005`，`task/t-005 @ e581d36`）**：
  - `npm run typecheck`：**PASS** — `tsc -b --noEmit`，0 errors，退出码 0
  - `npm run test`：**PASS** — `Test Files 15 passed (15)`、`Tests 470 passed (470)`（既有 446 + 新增 `src/hooks/__tests__/useCities.test.ts` 13 条 + `useWeatherData.test.ts` 11 条），退出码 0
  - `npm run build`：**PASS** — `✓ 2276 modules transformed`、`✓ built in 3.96s`；`dist/index.html`（0.53 kB）、`dist/assets/index-BghcfgDI.css`（28.50 kB）、`dist/assets/index-8-rexUKt.js`（256.64 kB），退出码 0
  - **真实浏览器冒烟（临时，未提交）**：`npm run dev -- --port 5195 --strictPort --host 127.0.0.1` 启动成功（`VITE v5.4.21 ready in 255 ms`）；Chrome 打开后真实拉取 Open-Meteo，北京实况 / 评分 / 最佳窗口 / 建议 / AQI / 逐时 / 选中小时详情条 / 7 日全部渲染；切到 375px 视口 `documentElement.scrollWidth === clientWidth === 375` 无横向溢出；点击逐时卡（15:00）→ 选中小时详情条同步（`data-selected-time="2026-12-18T15:00"`，`aria-pressed` 更新）；搜索「青岛」→ 选中 geo 城市 → 切换并自动加载，`selectedIndex` 重置为 0；收藏、刷新（按钮 `aria-busy` / `disabled` 生效、Open-Meteo 重新请求、时间戳更新）、刷新页面后 last city 与收藏均保持。唯一控制台报错为浏览器默认请求 `/favicon.ico` 的 404（`index.html` 未声明 favicon，不属 T-005 Owned Files，不影响功能，已记入风险区）；dev server 已停止（端口 5195 不再监听，无残留 node 进程）。
  - **临时 App 冒烟测试（6 条，未提交，已删除）**：mock `@/services` 渲染完整 `<App />`，覆盖 skeleton→dashboard→选中小时→切城重置、首载失败 + 重试、定位失败 banner + 关闭、安全/缓存/AQI 横幅与刷新失败保留旧数据、收藏 + 搜索失败展示、空 `next24Hours` 空态；6/6 通过且 `console.error` 未被调用（无 React key / act 警告）。未在 `src/__tests__/**` 写入任何文件（T-006 专属）。
- **T-006 自测（2026-12-18 14:29，worktree `D:\github\runcast-wt\t-006`，`task/t-006 @ 0779cc1`）**：
  - `npm run typecheck`：**PASS** — `tsc -b --noEmit`，0 errors，退出码 0
  - `npm run test`：**PASS** — `Test Files 17 passed (17)`、`Tests 505 passed (505)`（既有 15 files / 470 + 新增 `src/__tests__/App.integration.test.tsx` 27 条 + `src/__tests__/App.cities.integration.test.tsx` 8 条；`src/__tests__/fixtures.ts` 为确定性 fixture 工厂、不计入测试文件），退出码 0
  - `npm run build`：**PASS** — `✓ 2276 modules transformed`、`✓ built in 3.15s`；`dist/index.html`（0.53 kB）、`dist/assets/index-BghcfgDI.css`（28.50 kB）、`dist/assets/index-8-rexUKt.js`（256.64 kB），退出码 0
  - 集成测试方式：mock `@/services`（`vi.importActual` 保留真实 storage 逻辑，仅 mock `fetchWeatherBundle` / `searchCities` / `getCurrentPositionCity`），**不 mock `@/engine`**（真实 engine 计算并作为断言基准）；确定性 fixtures；`render(<App />)` 不加 StrictMode；防抖用 fake timers；每个测试 `afterEach` 断言 `console.error` 未被调用、无 `unhandledRejection`。覆盖 AC-01 ~ AC-08（AC-09 见本段三条门禁）及 stale 缓存、刷新失败保留旧数据 + 重试、逐时选中联动、空逐时/空窗口、AQI 部分或全 null、搜索失败/无结果/竞态、切换城市竞态、选中索引夹紧等边界。
  - 首轮新增测试有 2 条断言笔误（`adjustPaceRange(330, [10, 15])` 的浮点取整结果应为 `6:03–6:19` 而非 `6:03–6:20`；`SelectedHourDetail` 只展示 headline + 上/下装、不展示配件），已在测试内修正；**未发现需要修改生产代码的真实 Bug**，`src/App.tsx`、`src/hooks/**`、`src/components/**` 等生产源码未改动。
- **T-008 自测（2026-12-18 14:52，worktree `D:\github\runcast-wt\t-008`，`task/t-008 @ 8f9f4f4`）**：
  - `npm run typecheck`：**PASS** — `tsc -b --noEmit`，0 errors，退出码 0
  - `npm run test`：**PASS** — `Test Files 17 passed (17)`、`Tests 517 passed (517)`（既有 505 + `timeline-daily.test.tsx` 新增 11 条（含 8 条 UV 分档 `it.each`）+ `App.integration.test.tsx` 新增 1 条 daily 7 行 UV/日照断言），退出码 0
  - `npm run build`：**PASS** — `✓ 2276 modules transformed`、`✓ built in 2.12s`；`dist/index.html`（0.53 kB）、`dist/assets/index-CXk-SJAq.css`（28.77 kB）、`dist/assets/index-CME06Ilc.js`（258.30 kB），退出码 0
  - 实现：`DailyForecast` 每行新增「当日最大 UV（数值最多 1 位小数 + 低/中等/高/极高文字，阈值 `<3` / `3–<6` / `6–<8` / `>=8`，不依赖 `isDay`）+ 日出–日落（`extractHHmm`，en dash U+2013，缺失/非法逐项 `--:--`）」；桌面 md+ 新增第 6 列「紫外线 / 日照」（`aria-hidden` 表头同步为 7 列，md/lg 两套 `grid-cols` 收窄列宽），手机端卡片在既有 `flex-wrap` 信息行追加（`md:contents` 拆入桌面网格）；`tabular-nums`、`text-xs`、UV 等级文字复用 DESIGN §2 语义色且不只靠颜色。
  - **真实浏览器布局实测（临时 `npm run dev -- --port 5196 --strictPort --host 127.0.0.1`，Chrome DevTools 视口模拟 + 真实 Open-Meteo 数据渲染 7 行；测后已停 dev server 并关闭标签页）**：375 / 768 / 1024 / 1280px 均 `document.documentElement.scrollWidth === clientWidth`（375: 360=360；768: 753=753；1024: 1009=1009；1280: 1265=1265，差值来自 15px 纵向滚动条）；1024px 列宽 `88px | 247.2px(1fr) | 104px | 80px | 88px | 104px | 144px`，新增 UV 文本 79px / 日照文本 87px 均 < 104px 列宽；768px 列宽 `64px | 95.2px(1fr) | 96px | 76px | 84px | 96px | 88px`，无溢出、无可见截断；375px 手机行 flex-wrap 分三行（降水+风 / UV+日照 / 温度条），新增两组均可见（79px + 12px + 115px）；`sr-only` 文本不占宽。

- **原架构师独立复审与 T-009 完整收尾（2026-12-18 15:25 ~ 15:39，ADR-014）**：
  - `npm run typecheck`：**PASS** — `tsc -b --noEmit`，0 errors，退出码 0
  - `npm run test`：**PASS** — `Test Files 18 passed (18)`、`Tests 528 passed (528)`（既有 517 + 新增 11 条，含 `src/__tests__/App.seam.integration.test.tsx` 真实 services + mock fetch 端到端接缝测试、A→B→A 选时重置、时钟回拨/旧缓存清理、高纬度日出边界、焦点陷阱、风向角度与 4 档 UV 统一断言）
  - `npm run build`：**PASS** — `✓ 2276 modules transformed`、`✓ built in 2.40s`；`dist/index.html`（0.90 kB）、`dist/assets/index-DrvnRDby.css`（28.97 kB）、`dist/assets/index-Mhvifa8e.js`（260.13 kB）
  - 真实浏览器复验（`vite preview` `http://127.0.0.1:4173/` + 真实 Open-Meteo）：首屏 dashboard `2557 ms`，**`consoleErrors: 0` / `pageErrors: 0` / `failedRequests: 0`**（`/favicon.ico` 404 已消除）；顶栏按钮均 `44×44px`；收藏→刷新持久化与取消收藏实测通过；`1280/1024/768/375` 四视口无横向溢出且 7 日 UV/日照完整可见。

---

## 3. 当前阻塞项 / 已知风险

- **T-008 lead 复核（2026-12-18 14:52）**：`task/t-008`（`8f9f4f4` + `17aca21`）仅改 `DailyForecast.tsx`、两级测试与 `.collab`；lead 在 worktree 与 main 复跑 typecheck 0 / test **517 passed（17 files）** / build PASS（CSS 28.77 kB / JS 258.30 kB）；`--no-ff` 合入 main（`6fde5db`）。P1-1 已关闭。T-007 的 7 条 P2 未处置（非阻塞）；T-009 可选打包暂缓。项目尚待 lead 真实浏览器最终验收（含 UV/日照新列在 375/768/1024/1280px 的实测）。
- **lead 最终验收（2026-12-18 14:56）**：**PASS**。真实 Chrome 159 + 真实 Open-Meteo：首屏 dashboard 耗时 **2215 ms**（≤3s 目标）；375/768/1024/1280 四档 `scrollWidth === clientWidth`、无越界/裁切、daily 7 行均显示 UV 与日出–日落；逐时点选 14:00→15:00 联动、配速 4:30 `aria-pressed`、真实搜索青岛并切换、真实定位授权成功（当前位置）与拒绝提示均实测通过。console 仅已知 favicon 404（P2-1），pageerror 0。留档 `.collab/ACCEPTANCE.md` 与 `docs/acceptance/*`（4 张截图 + 2 份 JSON）。T-007 的 P1-1 已由 T-008 关闭；7 条 P2 未处置（非阻塞，T-009 可选暂缓）。
- T-001 ~ T-006 均已由 lead 复核并合入 `main`；T-007 只读独立审查已完成（不同模型 Claude Sonnet 5.5，仅写 REVIEW_REPORT.md 与状态文件、不改源码）。
- 执行模式：自 ADR-010 起每个任务独立 `task/t-00x` 分支 + 仓库外 worktree `D:\github\runcast-wt\t-00x`（ADR-012），lead 在 `main` 预登记认领、合并并复跑三条门禁；Agent 只在 worktree 内提交，不直接改 `main`。
- 便宜模型路由现状（2026-12-18 13:55）：`opencode-go/glm-5.3` → 429 QUOTA；`magpie/rohaus/copilot/gemini-4-carbon` / `gemini-4-neon` → 400 INVALID_REQUEST；`magpie/opencode-go/deepseek-v4.1-flash` 探针 → 429 QUOTA；唯一稳定可用的是 `deepseek-official/deepseek-flash`，故 Wave 1 三路与 T-005 均派给该模型（跨 Agent、同模型；不再用高端模型写码）。后续若其他便宜路由恢复可再用。
- Wave 1 三路须在各自 worktree 内跑全量门禁；三路全部合入后由 lead 在 `main` 统一复跑。若某路失败且无有效改动，lead 记录后换可用便宜模型重试；有部分改动时先评估再清理/接手。
- T-001 接口提示（供 Wave 1/2）：`src/types/index.ts` 与 `src/constants/index.ts` 已聚合 re-export；WMO 常量导出 `WMO_WEATHER_CODES`（28 码 `Record<number, WmoWeatherInfo>`）、`UNKNOWN_WEATHER_INFO`、`getWeatherInfo(code)`（未知码返回中文「未知天气」兜底）；`PRESET_CITIES` 为 `City[]`，`DEFAULT_CITY` 即北京；format 函数严格按 SPEC 5.6（en dash `–` U+2013）。
- T-002 接口提示（供 T-005）：`@/services` 导出 `fetchWeatherBundle(city, { forceRefresh })`、`WeatherFetchError`、`searchCities`、`getCurrentPositionCity`、`loadFavorites`/`saveFavorites`（上限 8）、`loadLastCity`/`saveLastCity`、`readWeatherCache`/`writeWeatherCache`/`isWeatherCacheFresh`、`MAX_FAVORITES`/`WEATHER_CACHE_TTL_MS`/`STORAGE_KEYS`。storage 读取失败返回空值（`[]`/`null`），写入失败返回 `false` 不抛出；`CurrentWeather.time` 为截断后的整点字符串；缓存/降级状态看 `fromStaleCache` / `airQualityAvailable`。详见 HANDOFF_LOG T-002。
- T-003 接口提示（供 T-005）：`@/engine` 导出 `evaluateRunOverview`、`calculateRunScore`、`evaluateDailyRunScore`、`scoreToGrade`、`findBestRunWindows`、`getDaylightPhase`、`recommendGear`、`recommendHydration`、`calculatePaceImpact`、`adjustPaceRange`、`formatPace`（含其他常量/辅助）。`scoreToGrade(score)` 返回 `{ grade, gradeLabel }`；`recommendGear`/`recommendHydration` 接受 `CurrentWeather | HourlyWeather`；`getDaylightPhase(isoLocalTime, daily)`。详见 HANDOFF_LOG T-003。
- T-004 接口提示（供 T-005）：`@/components` 统一导出 `ScoreGauge`、`BestWindowCard`、`AdvicePanel`、`AirQualityCard`、`WeatherMetricsGrid`、`HourlyTimeline`、`DailyForecast`、`CityManager`、`Skeleton`、`GradeBadge`、`WeatherIcon` 及 Props 类型；Props 与 SPEC 第 6 节一致。CityManager 内含 300ms 防抖；onSearchCities 直通 `searchCities`；lastUpdatedAt 传毫秒时间戳；AdvicePanel 为单一复合卡片；选中小时详情条由 App 层渲染（可调用 engine 纯函数）。详见 HANDOFF_LOG T-004。
- T-005 接口提示（供 T-006）：
  - `@/hooks`（`src/hooks/index.ts`）导出 `useCities`、`useWeatherData` 及 `UseCitiesResult`/`UseWeatherDataResult` 类型；各常量 `LOCATE_ERROR_FALLBACK`/`FAVORITE_LIMIT_MESSAGE`/`FAVORITE_SAVE_ERROR_MESSAGE`/`WEATHER_ERROR_FALLBACK`/`OVERVIEW_ERROR_MESSAGE` 亦导出。
  - `useCities()` 返回 `{ currentCity, favorites, isFavorite, isLocating, locateError, favoriteError, selectCity, toggleFavorite, locateMe, clearLocateError, clearFavoriteError, searchCities }`。`locateMe(): Promise<void>` 内部捕获错误、永不 reject；`searchCities(query)` 直通 service（reject 原样抛出，无额外防抖）。`favoriteError` 为新增提示（满 8 个 / localStorage 写失败），App 用可关闭 banner 展示。定位进行中手动选城会取消该次定位（迟到结果不覆盖用户选择）。
  - `useWeatherData(city)` 返回 `{ bundle, overview, loading, refreshing, error, isStale, airQualityAvailable, lastUpdatedAt, refresh, retry }`。请求序号丢弃过期响应（切城/重复刷新/卸载）；`refresh()`/`retry()` 在有数据时调用 `fetchWeatherBundle(city, { forceRefresh: true })`，无数据时 `forceRefresh: false`；刷新失败保留旧 `bundle` 并置 `error`；`evaluateRunOverview` 抛错被兜底为 `error='天气数据解析失败，请稍后重试'`；`hourly: []` 时 `overview.next24Hours=[]` 且不崩。
  - **App `data-testid` 清单**：`app-root`、`app-loading`（骨架屏容器）、`app-error`、`app-retry-button`、`status-banners`、`safety-alert-banner`、`stale-cache-banner`、`aqi-degraded-banner`、`locate-error-banner` / `locate-error-dismiss`、`favorite-error-banner` / `favorite-error-dismiss`、`refresh-error-banner` / `refresh-retry-button`、`weather-dashboard`、`hero-section` / `hero-score` / `hero-best-window`、`decision-section` / `decision-advice` / `decision-side`、`hourly-section`、`selected-hour-detail`（含 `data-selected-index`、`data-selected-time`）、`selected-hour-metrics`、`selected-hour-gear`、`selected-hour-hydration`、`selected-hour-heat`、`selected-hour-factors`、`selected-hour-empty`、`daily-section`。
  - **T-006 测试提示**：mock `@/services` 时请完整提供 App 经 hooks 用到的 8 个导出：`fetchWeatherBundle`、`searchCities`、`getCurrentPositionCity`、`loadFavorites`、`saveFavorites`、`loadLastCity`、`saveLastCity`、`MAX_FAVORITES`（或用 `vi.importActual` 展开）；不需要 mock `@/engine`（选中小时详情条直接调用 `recommendGear` / `recommendHydration` / `calculatePaceImpact`，若只 mock 部分 engine 导出会缺函数）。首载失败态只有一个「重试」按钮（`app-retry-button`），刷新失败旧数据态只有一个「重试」按钮（`refresh-retry-button`），不会同时出现。定位失败提示文本在 `locate-error-banner` 内的 `<p>` 中，可 `getByText(message)`；`StaleCacheBanner` 文案以「当前为缓存数据」开头。`main.tsx` 保留 StrictMode；测试用 `render(<App />)` 不带 StrictMode，故初始仅 1 次 fetch。
  - **遗留观察（非阻塞、越界未改）**：真实浏览器默认请求 `http://127.0.0.1:<port>/favicon.ico` 会 404（`index.html` 无 favicon 声明，属 T-001 Owned Files）。如需零控制台报错，请 lead 决定是否给 `index.html` 加 favicon；不影响 jsdom 集成测试与功能。
- **T-006 非阻塞观察（未改生产代码，供 T-007 / lead 评估）**：
  - `favicon.ico` 404 沿用 T-005 记录（`index.html` 归 T-001，T-006 未越界修改）。
  - PRD F6 写每日摘要含「最大 UV、日出日落」，但 `DailyForecast` 按 DESIGN §3 的表格列与 SPEC §6 的 Props 只展示日期/天气/评级/降水/风速/温度条，未展示这两项；T-006 未改组件，交由 T-007 判定是否属于需要返修的 PRD 偏差。
  - AC-08 的真实 375px / 1280px 浏览器测量不在 jsdom 范围（T-006 已用结构与类名断言四屏顺序、12 列响应式网格、`overflow-x-auto` 逐时条、无 ≥375px 固定宽度类），真实布局测量由 lead 最终验收；AC-01「3 秒内」目标与真实 Open-Meteo 联网冒烟亦以 lead/T-005 记录为准。
  - `App.tsx` 的选中小时显示索引按当前 `next24Hours` 夹紧（已测），但内部 `selection.index` 保留原值：若先刷新为更短的小时数组、之后再恢复为更长数组，显示会回到之前的索引。这是当前实现的轻微语义观察，未改生产代码。
- **T-005 复核（2026-12-18 14:18）**：`task/t-005`（`e581d36` + `86c00b0`）仅改 `src/hooks/**`、`src/App.tsx` 与 `.collab`；lead 在 worktree 复跑 typecheck 0 / test **470 passed（15 files）** / build PASS（2276 modules，CSS 28.50 kB / JS 256.64 kB）；`git merge --no-ff` 无冲突合入 main（`ae19fbe`），main 复跑同结果全绿。
- **T-006 复核（2026-12-18 14:32）**：`task/t-006`（`0779cc1` + `42a2c91`）仅新增 `src/__tests__/**` 3 个文件与 `.collab`，生产源码零改动；lead 在 worktree 与 main 均复跑 typecheck 0 / test **505 passed（17 files，470 + integration 35）** / build PASS；`--no-ff` 无冲突合入 main（`c410294`）。T-007 已 READY。
- **T-007 独立审查结果（2026-12-18 14:50，`task/t-007`，基线 `main @ b2a9dee`）**：结论 **CHANGES_REQUESTED**。门禁实测：`npm run typecheck` PASS（0 errors）/ `npm run test` PASS（17 files / 505 tests，连跑 2 次稳定）/ `npm run build` PASS（2276 modules，CSS 28.50 kB / JS 256.64 kB）。**P0=0；P1=1**（P1-1 `src/components/DailyForecast.tsx:16-17,91-193`：PRD F6 最大 UV + 日出日落未展示）；**P2=7**（favicon 404；`selection.index` 旧值回弹且 A→B→A 同样触发；最佳窗口跨丢弃小时的空洞；风向缺角度；因子 `detail` 触屏不可见 + AQI 命名不一致；a11y/缓存时钟回拨等细节；测试局限）。算法（SPEC 5.2/5.3/5.4/5.5/5.6/5.7 与 G1–G4）、数据层（ADR-007）、Hooks/组件边界（ADR-008）全部与规格一致；35 条集成测试无假绿；AC-01~AC-09 自动化部分 PASS，AC-08 真实布局与 AC-01 联网耗时、AC-07 真实定位仍待 lead 浏览器验收。详见 `.collab/REVIEW_REPORT.md`。
- **T-007 lead 复核（2026-12-18 14:42）**：审查分支 `b322224` 仅含 `.collab` 4 文件（REVIEW_REPORT.md + 状态），`--no-ff` 无冲突合入 main（`3002165`）；main 复跑 typecheck 0 / test 505 passed（17 files）/ build PASS。审查期间误写主目录 TASK_BOARD 已自行还原，lead 确认合入前 main clean。

---

## 4. 下一步推荐动作（交付后）

- 项目已完成最终封版收尾：`T-001 ~ T-009` 全部 `DONE`，原架构师复审 `通过`，`0 P0 / 0 P1 / 0 遗留 P2`，**18 files / 528 tests passed**，真实浏览器 0 报错且四视口验证通过。当前无阻塞项与待办项。
- 如后续启动 v1.1 新特性开发，先读 `.collab/ARCHITECT_REVIEW.md`、`.collab/ACCEPTANCE.md` 与 `docs/SPEC.md` 确认最新契约（含 ADR-014）。
