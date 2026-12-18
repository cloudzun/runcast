# 项目实时状态快照（PROJECT_STATE）

> **所有 Agent 每次会话开始必读第一份文件，结束前必须更新。**

- **项目名称**：RunCast（跑者专属天气预报）
- **当前阶段**：`Wave 1 — T-003 DONE（task/t-003 已交付，待 lead 复核合入）；T-002 / T-004 仍 IN_PROGRESS`
- **最后更新时间**：`2026-12-18 13:58`
- **最后更新者**：`DSH subagent / deepseek-official/deepseek-flash（T-003）`

---

## 1. 整体进度总览

| 阶段 | 包含任务 | 状态 | 说明 |
| :--- | :--- | :--- | :--- |
| Phase 0 · 架构与规范 | PRD / SPEC / DESIGN / `.collab/` | **DONE** | 契约已落盘（基线提交 `3415490`） |
| Phase 0.5 · 契约加固 | Lead / ADR-006~011 + git 基线 | **DONE** | 补齐评分/数据层/UI 边界/基座版本/并行执行/PRD 口径；见 `DECISIONS.md` |
| Wave 0 · 工程基座 | `T-001` | **DONE** | 交付提交 `6f872d9` + `48d4ca3`（`task/t-001`）；lead 复核三条门禁通过并合入 `main`（merge `e41a05e`）；Vite 5 + React 18 + TS 5.9 strict + Tailwind 3 + Vitest 3 + RTL + jest-dom 6 |
| Wave 1 · 核心模块（可并行，独立 worktree） | `T-002` / `T-003` / `T-004` | **T-003 DONE；T-002 / T-004 IN_PROGRESS** | T-003 已交付 `task/t-003 @ 00d4d6a`（`src/engine/**` 6 个源码模块 + 6 个 engine 测试 suite / 275 条单测，三条门禁全绿；待 lead 复核后合入 main）。T-002 / T-004 仍在各自 worktree 进行，Owner 均为 `deepseek-official/deepseek-flash`（原 magpie Gemini 路由 400 已改派，见 DISPATCH_LOG E-004/E-005） |
| Wave 2 · 应用集成 | `T-005` | **BLOCKED (等 Wave 1)** | Hooks + `App.tsx` 组装 + 选中小时详情条 |
| Wave 3 · 验收与审查（顺序） | `T-006` → `T-007` | **BLOCKED (等 T-005)** | 集成测试打磨 → 只读独立审查（P0/P1 另开返修项） |

---

## 2. 最新工程验证状态

> 以下为 T-003 在 worktree `D:\github\runcast-wt\t-003`（分支 `task/t-003`，提交 `00d4d6a`；本条 `.collab` 状态同步为紧随其后的提交）的实际运行结果。T-001 基线与三条门禁此前已在 `main` 验证通过（见 HANDOFF_LOG `[2026-12-18 13:48] T-001 · lead 复核` 条）。

- `npm run typecheck`：**PASS** — `tsc -b --noEmit`，0 errors（退出码 0）
- `npm run test`：**PASS** — `vitest run`：`Test Files 7 passed (7)`、`Tests 289 passed (289)`（新增 engine 6 个 suite / 275 条 + T-001 format 14 条；`runningScore.test.ts` 146、`bestWindows.test.ts` 53、`hydration.test.ts` 26、`gearAdvisor.test.ts` 24、`paceImpact.test.ts` 16、`overview.test.ts` 10）
- `npm run build`：**PASS** — `tsc -b && vite build`，`✓ 2247 modules transformed`，`✓ built in 2.39s`，产出 `dist/index.html`（0.53 kB）、`dist/assets/index-BGpzioR5.css`（6.03 kB）、`dist/assets/index-dA1n8JFO.js`（146.60 kB）
- **算法覆盖证据**：`src/engine/__tests__/runningScore.test.ts` 含 SPEC 5.9 G1–G4 黄金用例（score / grade / gradeLabel、safetyAlert 原文、六维 penalty 数值与排序、每日固定映射）；另覆盖六维扣分边界、5 类安全熔断与原文警示、AQI null / 臭氧附加、空输入 / 1 小时退化 / 同分 / 全差窗口、全温区穿搭与叠加配件、补水电解质、热负荷 5 档配速、每日评级边界。
- **环境**：Node v22.20.0、npm 10.9.3；未新增依赖，未改 `package.json` / `package-lock.json`。
- **T-003 交付状态**：`DONE`（worktree 三条门禁全绿，代码与单测提交 `00d4d6a`）；lead 复核 diff 并在 main 复跑门禁后合入。

---

## 3. 当前阻塞项 / 已知风险

- 无阻塞项；T-001 已由 lead 复核并合入 `main`（`e41a05e`）；T-003 已交付 `task/t-003 @ 00d4d6a`，等待 lead 复核合入（未 push）。
- 执行模式：自 ADR-010 起每个任务独立 `task/t-00x` 分支 + 仓库外 worktree `D:\github\runcast-wt\t-00x`（ADR-012），lead 在 `main` 预登记认领、合并并复跑三条门禁；Agent 只在 worktree 内提交，不直接改 `main`。
- 便宜模型路由现状（2026-12-18 13:55）：`opencode-go/glm-5.3` → 429 QUOTA；`magpie/rohaus/copilot/gemini-4-carbon` / `gemini-4-neon` → 400 INVALID_REQUEST；`magpie/opencode-go/deepseek-v4.1-flash` 探针 → 429 QUOTA；唯一稳定可用的是 `deepseek-official/deepseek-flash`，故 Wave 1 三路当前都派给该模型（跨 Agent、同模型；不再用高端模型写码）。后续若其他便宜路由恢复可再用。
- Wave 1：T-003 已完成（`task/t-003 @ 00d4d6a`）；T-002 / T-004 仍在各自 worktree 进行，lead 需分别复核后合入；三路全部合入后由 lead 在 `main` 统一复跑。若某路失败且无有效改动，lead 记录后换可用便宜模型重试；有部分改动时先评估再清理/接手。
- T-001 接口提示（供 Wave 1/2）：`src/types/index.ts` 与 `src/constants/index.ts` 已聚合 re-export；WMO 常量导出 `WMO_WEATHER_CODES`（28 码 `Record<number, WmoWeatherInfo>`）、`UNKNOWN_WEATHER_INFO`、`getWeatherInfo(code)`（未知码返回中文「未知天气」兜底）；`PRESET_CITIES` 为 `City[]`，`DEFAULT_CITY` 即北京；format 函数严格按 SPEC 5.6（en dash `–` U+2013）。
- T-003 接口约定（供 T-005 / T-006 / 审查）：`evaluateRunOverview(bundle)`、`calculateRunScore`、`evaluateDailyRunScore`、`scoreToGrade(score) → { grade, gradeLabel }`、`findBestRunWindows`、`getDaylightPhase(isoLocalTime, daily)`、`recommendGear`、`recommendHydration`、`calculatePaceImpact` 均可从 `src/engine/index.ts` 导入；`engine/index.ts` 还 re-export `addOneHourIso`、`DAYLIGHT_LABELS`、`getDaylightLabel`、`adjustPaceRange`、`formatPace`。实现口径与边界细节见 HANDOFF_LOG T-003 条。
- `T-007` 只读；P0/P1 由 lead 另开 `T-008` 返修项。

---

## 4. 下一步推荐动作

- lead：`T-003` 已交付（`task/t-003 @ 00d4d6a`），请检查 diff（仅 `src/engine/**` + `.collab` 三个状态文件）并复跑三条门禁，通过后 `--no-ff` 合入 `main` 并在 main 复跑；继续等待 `T-002` / `T-004` 完成。
- Wave 1 Agent：`T-002` 只写 `src/services/**`，`T-004` 只写 `src/components/**`；公共契约如需变更先记录并返回 lead，不要改 `src/types/*`、`docs/` 或 T-001 文件。
