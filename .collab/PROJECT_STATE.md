# 项目实时状态快照（PROJECT_STATE）

> **所有 Agent 每次会话开始必读第一份文件，结束前必须更新。**

- **项目名称**：RunCast（跑者专属天气预报）
- **当前阶段**：`Wave 2 — T-005 应用总装 IN_PROGRESS（worktree D:\github\runcast-wt\t-005，分支 task/t-005）`
- **最后更新时间**：`2026-12-18 14:05`
- **最后更新者**：`RunCast Lead / DSH`

---

## 1. 整体进度总览

| 阶段 | 包含任务 | 状态 | 说明 |
| :--- | :--- | :--- | :--- |
| Phase 0 · 架构与规范 | PRD / SPEC / DESIGN / `.collab/` | **DONE** | 契约已落盘（基线提交 `3415490`） |
| Phase 0.5 · 契约加固 | Lead / ADR-006~011 + git 基线 | **DONE** | 补齐评分/数据层/UI 边界/基座版本/并行执行/PRD 口径；见 `DECISIONS.md` |
| Wave 0 · 工程基座 | `T-001` | **DONE** | 交付提交 `6f872d9` + `48d4ca3`（`task/t-001`）；lead 复核三条门禁通过并合入 `main`（merge `e41a05e`）；Vite 5 + React 18 + TS 5.9 strict + Tailwind 3 + Vitest 3 + RTL + jest-dom 6 |
| Wave 1 · 核心模块（可并行，独立 worktree） | `T-002` / `T-003` / `T-004` | **DONE** | T-002 `task/t-002 @ 3e04686`（merge `b459731`）；T-003 `task/t-003 @ 00d4d6a`（merge `ba3e990`）；T-004 `task/t-004 @ 100c947`（+ `a6213c9`，merge `3a34e69`）；三路均 lead 复核三条门禁通过；main 合并后累计 13 files / 446 tests |
| Wave 2 · 应用集成 | `T-005` | **IN_PROGRESS** | Owner：`DSH subagent / deepseek-official/deepseek-flash`；worktree `D:\github\runcast-wt\t-005`（分支 `task/t-005`，自 main `d3af245` 的 claim 提交创建）；Hooks + `App.tsx` 组装 + 选中小时详情条 |
| Wave 3 · 验收与审查（顺序） | `T-006` → `T-007` | **BLOCKED (等 T-005)** | 集成测试打磨 → 只读独立审查（P0/P1 另开返修项） |

---

## 2. 最新工程验证状态

> 以下为 T-001 在 worktree `D:\github\runcast-wt\t-001`（分支 `task/t-001`，提交 `6f872d9`；按 ADR-012 已从仓内 `.worktrees` 迁出）与 main 合并后的实际运行结果。

- `npm run typecheck`：**PASS** — `tsc -b --noEmit`，0 errors（退出码 0）
- `npm run test`：**PASS** — `vitest run`：`Test Files 1 passed (1)`、`Tests 14 passed (14)`（`src/utils/__tests__/format.test.ts`）
- `npm run build`：**PASS** — `tsc -b && vite build`，`✓ 2247 modules transformed`，`✓ built in 2.26s`，产出 `dist/index.html`、`dist/assets/index-*.css`（5.85 kB）、`dist/assets/index-*.js`（146.60 kB）
- **typecheck 探针（ADR-009）**：临时写入 `src/__typecheck_probe__.ts`（`export const probe: number = 'this is intentionally not a number';`）→ `npm run typecheck` 退出码 **2**，报错 `src/__typecheck_probe__.ts(2,14): error TS2322: Type 'string' is not assignable to type 'number'.`；删除探针后复跑退出码 **0**。
- **RTL / jest-dom / 别名正向探针（临时，已删除）**：临时组件测试 `render(<App />)` + `toBeInTheDocument()` 类型检查通过，`npm run test` 曾为 17 passed（14 正式 + 3 探针）；证明 jsdom + globals + jest-dom 类型增强 + `@` 别名可用。探针文件未提交。
- **实际安装版本（`npm ls ... --depth=0`）**：react 18.3.1、react-dom 18.3.1、vite 5.4.21、@vitejs/plugin-react 4.7.0、tailwindcss 3.4.19、typescript 5.9.3、vitest 3.2.7、@testing-library/react 16.3.3、@testing-library/jest-dom 6.10.0、@testing-library/dom 10.4.2、jsdom 26.1.0、lucide-react 1.94.0；`package-lock.json` 已提交，未安装 React 19 / Tailwind 4 / Vitest 5。
- **环境**：Node v22.20.0、npm 10.9.3。
- **lead 合闸复核（2026-12-18 13:44）**：worktree 内 lead 复跑 typecheck 0 / test 14 passed / build PASS；`git merge --no-ff task/t-001` 生成 `e41a05e`；main 安装依赖后复跑三条门禁均为 0（test：1 file / 14 passed）。注：合闸初测时 Vitest 把仓内 `.worktrees/t-001` 副本也扫进来（2 files / 28 tests），按 ADR-012 移出后已恢复正确计数。
- **T-002 复核（2026-12-18 13:54）**：`task/t-002`（`3e04686` + `e20d099`）仅改 `src/services/**` 与 `.collab`；lead 在 worktree 复跑 typecheck 0 / test **138 passed（4 files，format 14 + services 124）** / build PASS；合并 `main` 后复跑同结果。API 导出提示见下方风险区的 T-002 条与 HANDOFF_LOG。
- **T-003 复核（2026-12-18 13:58）**：`task/t-003`（`00d4d6a` + `b898d4e`）仅改 `src/engine/**` 与 `.collab`；lead 在 worktree 复跑 typecheck 0 / test **289 passed（7 files，format 14 + engine 275）** / build PASS；已合入 main。G1–G4 黄金用例已写入单测并锁定；接口约定见 HANDOFF_LOG T-003。
- **T-004 复核（2026-12-18 14:03）**：`task/t-004`（`100c947` + `a6213c9`）仅改 `src/components/**` 与 `.collab`；lead 在 worktree 复跑 typecheck 0 / test **47 passed（4 files，format 14 + components 33）** / build PASS；合并后 main 复跑 typecheck 0 / test **446 passed（13 files）** / build PASS。已合入 main（merge `3a34e69`）。

---

## 3. 当前阻塞项 / 已知风险

- 无阻塞项；T-001 ~ T-004 均已由 lead 复核并合入 `main`，Wave 1 完整；下一步派发 T-005。
- 执行模式：自 ADR-010 起每个任务独立 `task/t-00x` 分支 + 仓库外 worktree `D:\github\runcast-wt\t-00x`（ADR-012），lead 在 `main` 预登记认领、合并并复跑三条门禁；Agent 只在 worktree 内提交，不直接改 `main`。
- 便宜模型路由现状（2026-12-18 13:55）：`opencode-go/glm-5.3` → 429 QUOTA；`magpie/rohaus/copilot/gemini-4-carbon` / `gemini-4-neon` → 400 INVALID_REQUEST；`magpie/opencode-go/deepseek-v4.1-flash` 探针 → 429 QUOTA；唯一稳定可用的是 `deepseek-official/deepseek-flash`，故 Wave 1 三路当前都派给该模型（跨 Agent、同模型；不再用高端模型写码）。后续若其他便宜路由恢复可再用。
- Wave 1 三路须在各自 worktree 内跑全量门禁；三路全部合入后由 lead 在 `main` 统一复跑。若某路失败且无有效改动，lead 记录后换可用便宜模型重试；有部分改动时先评估再清理/接手。
- T-001 接口提示（供 Wave 1/2）：`src/types/index.ts` 与 `src/constants/index.ts` 已聚合 re-export；WMO 常量导出 `WMO_WEATHER_CODES`（28 码 `Record<number, WmoWeatherInfo>`）、`UNKNOWN_WEATHER_INFO`、`getWeatherInfo(code)`（未知码返回中文「未知天气」兜底）；`PRESET_CITIES` 为 `City[]`，`DEFAULT_CITY` 即北京；format 函数严格按 SPEC 5.6（en dash `–` U+2013）。
- T-002 接口提示（供 T-005）：`@/services` 导出 `fetchWeatherBundle(city, { forceRefresh })`、`WeatherFetchError`、`searchCities`、`getCurrentPositionCity`、`loadFavorites`/`saveFavorites`（上限 8）、`loadLastCity`/`saveLastCity`、`readWeatherCache`/`writeWeatherCache`/`isWeatherCacheFresh`、`MAX_FAVORITES`/`WEATHER_CACHE_TTL_MS`/`STORAGE_KEYS`。storage 读取失败返回空值（`[]`/`null`），写入失败返回 `false` 不抛出；`CurrentWeather.time` 为截断后的整点字符串；缓存/降级状态看 `fromStaleCache` / `airQualityAvailable`。详见 HANDOFF_LOG T-002。
- T-003 接口提示（供 T-005）：`@/engine` 导出 `evaluateRunOverview`、`calculateRunScore`、`evaluateDailyRunScore`、`scoreToGrade`、`findBestRunWindows`、`getDaylightPhase`、`recommendGear`、`recommendHydration`、`calculatePaceImpact`、`adjustPaceRange`、`formatPace`（含其他常量/辅助）。`scoreToGrade(score)` 返回 `{ grade, gradeLabel }`；`recommendGear`/`recommendHydration` 接受 `CurrentWeather | HourlyWeather`；`getDaylightPhase(isoLocalTime, daily)`。详见 HANDOFF_LOG T-003。
- T-004 接口提示（供 T-005）：`@/components` 统一导出 `ScoreGauge`、`BestWindowCard`、`AdvicePanel`、`AirQualityCard`、`WeatherMetricsGrid`、`HourlyTimeline`、`DailyForecast`、`CityManager`、`Skeleton`、`GradeBadge`、`WeatherIcon` 及 Props 类型；Props 与 SPEC 第 6 节一致。CityManager 内含 300ms 防抖；onSearchCities 直通 `searchCities`；lastUpdatedAt 传毫秒时间戳；AdvicePanel 为单一复合卡片；选中小时详情条由 App 层渲染（可调用 engine 纯函数）。详见 HANDOFF_LOG T-004。
- `T-007` 只读；P0/P1 由 lead 另开 `T-008` 返修项。

---

## 4. 下一步推荐动作

- T-005 已派发给 `deepseek-official/deepseek-flash`（worktree `D:\github\runcast-wt\t-005`，分支 `task/t-005`）。等待其完成后由 lead 复核 diff / 三条门禁 → `--no-ff` 合入 main → main 复跑三道门禁 → 解锁 T-006。
- T-005 必须接通真实数据链路（services + engine + components + hooks + App），并按 SPEC 第 6 节 / ADR-008 渲染选中小时详情条；只改 `src/hooks/**`、`src/App.tsx`、`src/main.tsx`、`src/index.css` 与 `.collab` 状态文件。
