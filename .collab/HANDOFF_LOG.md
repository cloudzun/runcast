# 跨 Agent 交接日志（HANDOFF_LOG）

> **严格追加（Append-Only）**：每次 Agent 结束会话前，必须按 `.collab/PROTOCOL.md` 第 3 节模板在文件最末尾追加一条记录。禁止删除或改写前序记录。

---

### [2026-12-18 13:25] Phase 0 · DONE
- **Agent / Model**: `Antigravity / Gemini 4 Neon (Architect)`
- **完成内容**:
  - 创建项目根目录 `d:\github\runcast` 与完整跨 Agent 文件协作骨架
  - 编写双入口规则文件 `CLAUDE.md`（Claude Code 自动读取）与 `AGENTS.md`（通用 Coding Agent 入口）
  - 编写 `docs/PRD.md`（跑者核心需求与 AC-01 ~ AC-09 验收标准）、`docs/DESIGN.md`（视觉色板与响应式布局规范）、`docs/SPEC.md`（强契约 TypeScript 接口、Open-Meteo API 契约、精确跑步算法公式与组件 Props 契约）
  - 建立 `.collab/` 状态中枢：`PROTOCOL.md`、`PROJECT_STATE.md`、`TASK_BOARD.md`、`DECISIONS.md`、`HANDOFF_LOG.md` 与 `prompts/KICKOFF_PROMPTS.md`
  - 设计 Wave 0 → Wave 1（3 路完全零文件重叠并行）→ Wave 2 → Wave 3 任务 DAG，并将共享格式化工具下沉至 `T-001` 消除并行依赖环（见 ADR-004）
- **变更文件**:
  - `CLAUDE.md`、`AGENTS.md`、`README.md`、`.gitignore`（新建）
  - `docs/PRD.md`、`docs/SPEC.md`、`docs/DESIGN.md`（新建）
  - `.collab/PROTOCOL.md`、`.collab/PROJECT_STATE.md`、`.collab/TASK_BOARD.md`、`.collab/DECISIONS.md`、`.collab/HANDOFF_LOG.md`、`.collab/prompts/KICKOFF_PROMPTS.md`（新建）
- **验证结果**:
  - `npm run typecheck`: N/A（脚手架尚未创建）
  - `npm run test`: N/A
  - `npm run build`: N/A
- **契约偏差 / 新增 ADR**: 新增 ADR-001 ~ ADR-005
- **留给下一棒的注意事项**:
  - 下一棒应优先认领 **`T-001`**（工程基座与公共契约），严格按 `docs/SPEC.md` 第 1、3、7 节创建 `package.json`、`src/types/*`、`src/constants/*`、`src/utils/format.ts` 并确认 `npm run typecheck` / `npm run test` / `npm run build` 全部通过。
  - `T-001` 完成后记得在 `.collab/TASK_BOARD.md` 中把 `T-002`、`T-003`、`T-004` 从 `BLOCKED` 改为 `READY`，即可开启多模型并行开发！

---

### [2026-12-18 13:36] Phase 0.5 · 契约加固与执行准备 · DONE
- **Agent / Model**: `RunCast Lead / DSH`
- **分支 / 提交**: `main @ 3415490（Phase 0 基线）+ 本次契约提交（hash 见 git log）`
- **完成内容**:
  - 建立 Git 基线 `chore: phase 0 prd, spec, and multi-agent collab protocol`（3415490）；本地配置 `core.autocrlf=false`，lead 提交身份 `RunCast Lead / DSH`。
  - 按评审结论落盘 ADR-006~011：每日评分映射/窗口聚合/黄金用例、数据层 null 与缓存/定位语义、UI 边界与 format 精确口径、基座版本锁定与 typecheck 门禁修正、worktree 并行合闸规则、PRD 口径对齐。
  - 修订 `SPEC.md`（4.5 / 5.2–5.7 / 5.9 / 6 / 8 / scripts）、`PRD.md`（AC-01/AC-07、光线标签、悬停）、`DESIGN.md`（第二屏布局、逐时详情归属）、`TASK_BOARD.md`（T-001 增补、T-002~005 边界、T-006 AC 范围、T-007 只读且依赖 T-006）、`PROTOCOL.md`（§7 worktree 模式 + handoff 模板分支/提交行）、`KICKOFF_PROMPTS.md`。
  - 新增 `DISPATCH_LOG.md`（lead 维护的派发/合闸台账）；`.gitignore` 增 `.worktrees/`。
  - 实测 Open-Meteo Forecast / Air Quality / Geocoding 均 200（约 1–2 s），确认 current 13:15 与 AQ current 13:00 的差异。
  - 门禁探针（临时目录，TS 5.9.3）：solution-style references 下 `tsc --noEmit` 对故意类型错误退出 0；`tsc -b --noEmit` 退出 1 并报 TS2322 → 已把 `typecheck` 脚本定为 `tsc -b --noEmit`。
- **变更文件**:
  - `.collab/DECISIONS.md`、`.collab/TASK_BOARD.md`、`.collab/PROTOCOL.md`、`.collab/PROJECT_STATE.md`、`.collab/HANDOFF_LOG.md`、`.collab/prompts/KICKOFF_PROMPTS.md`（修改）
  - `.collab/DISPATCH_LOG.md`（新建）；`.gitignore`（修改）
  - `docs/SPEC.md`、`docs/PRD.md`、`docs/DESIGN.md`（修改）
- **验证结果**:
  - `npm run typecheck`: N/A（T-001 尚未创建脚手架）
  - `npm run test`: N/A
  - `npm run build`: N/A
  - 接口与门禁探针结果见上；本提交仅文档，无源码变更。
- **契约偏差 / 新增 ADR**: ADR-006、ADR-007、ADR-008、ADR-009、ADR-010、ADR-011
- **留给下一棒的注意事项**:
  - 所有任务按 ADR-010：lead 先在 `main` 预登记 `IN_PROGRESS`/Owner；Agent 在各自 `.worktrees/t-00x` 内开工前核对认领、只改 Owned Files + `.collab`，跑齐三条门禁并按模板追加交接、commit 到 `task/t-00x`。不得直接改 `main`。
  - T-001 必须锁主版本（ADR-009）、配好 jsdom/globals/jest-dom、用 `tsc -b --noEmit` 并做 typecheck 探针；格式函数口径按 SPEC 5.6（含 en dash）。
  - T-003 必须实现 SPEC 5.9 黄金用例 G1–G4（含 factors penalty 与 safetyAlert 原文）。
  - T-007 只读审查；P0/P1 只能新增 `T-008` 返修项，不得直接改源码。

---

### [2026-12-18 13:47] T-001 · DONE
- **Agent / Model**: `DSH subagent / deepseek-official/deepseek-flash`
- **分支 / 提交**: `task/t-001 @ 6f872d9`（代码与配置提交；本条交接与 `.collab` 状态同步紧随其后在同一分支提交）
- **完成内容**:
  - 初始化 Vite 5.4.21 + React 18.3.1 + TypeScript 5.9.3（strict + noUnusedLocals + noUnusedParameters）+ Tailwind CSS 3.4.19 + lucide-react 1.94.0 + Vitest 3.2.7 + React Testing Library 16.3.3 + @testing-library/jest-dom 6.10.0 + jsdom 26.1.0；按 ADR-009 锁主版本并提交 `package-lock.json`（未安装 React 19 / Tailwind 4 / Vitest 5）。
  - `package.json` scripts 按 SPEC 第 1 节：`typecheck = "tsc -b --noEmit"`、`build = "tsc -b && vite build"`、`test = "vitest run"`、`dev`、`preview`、`test:watch`；`@/* -> src/*` 在 `tsconfig.app.json`、`vite.config.ts`、`vitest.config.ts` 三处一致。
  - Vitest：`environment: 'jsdom'`、`globals: true`、`setupFiles: ['./src/test/setup.ts']`；setup 导入 `@testing-library/jest-dom/vitest`；`tsconfig.app.json` 的 `types` 配 `vite/client`、`vitest/globals`、`@testing-library/jest-dom/vitest`（已用临时组件测试验证 `toBeInTheDocument()` 类型检查通过）。
  - 按 SPEC 第 3 节完整落盘 `src/types/{city,weather,running,index}.ts`；按 SPEC 7.2 建 `src/constants/cities.ts`（8 座预设城市、`DEFAULT_CITY` 为北京）；`src/constants/wmoCodes.ts` 收录完整 28 个 WMO 天气码（中文描述 + `WeatherIconKind` + `isPrecipitation` / `isSevere`），并提供 `getWeatherInfo(code)` 未知码兜底。
  - 按 SPEC 5.6 / ADR-008 实现 `src/utils/format.ts`（`formatPace`、`adjustPaceRange` 的 en dash `–` U+2013、`formatWindDirection` 八方位边界、`extractHHmm`）及 14 个单测。
  - 最小占位入口 `index.html`、`src/main.tsx`、`src/App.tsx`、`src/index.css`（Tailwind 三指令；占位页面仅显示标题与默认城市，待 T-005 接管）。
- **变更文件**:
  - 新建：`package.json`、`package-lock.json`、`index.html`、`tsconfig.json`、`tsconfig.app.json`、`tsconfig.node.json`、`src/vite-env.d.ts`、`vite.config.ts`、`vitest.config.ts`、`tailwind.config.js`、`postcss.config.js`、`src/test/setup.ts`、`src/types/city.ts`、`src/types/weather.ts`、`src/types/running.ts`、`src/types/index.ts`、`src/constants/cities.ts`、`src/constants/wmoCodes.ts`、`src/constants/index.ts`、`src/utils/format.ts`、`src/utils/__tests__/format.test.ts`、`src/main.tsx`、`src/App.tsx`、`src/index.css`
  - 修改：`.collab/TASK_BOARD.md`、`.collab/PROJECT_STATE.md`、`.collab/HANDOFF_LOG.md`（本条目追加）
- **验证结果**:
  - `npm run typecheck`: PASS — `tsc -b --noEmit`，0 errors，退出码 0
  - `npm run test`: PASS — `Test Files 1 passed (1)`、`Tests 14 passed (14)`（`src/utils/__tests__/format.test.ts`），退出码 0
  - `npm run build`: PASS — `✓ 2247 modules transformed`、`✓ built in 2.26s`，产出 `dist/index.html` + `dist/assets/index-M2FPepbp.css`（5.85 kB）+ `dist/assets/index-_sEmyIwA.js`（146.60 kB），退出码 0
  - typecheck 探针（ADR-009）：临时 `src/__typecheck_probe__.ts` 写 `export const probe: number = 'this is intentionally not a number';` → `npm run typecheck` 退出码 **2**，输出 `src/__typecheck_probe__.ts(2,14): error TS2322: Type 'string' is not assignable to type 'number'.`；删除探针后复跑退出码 **0**、0 errors。
  - 临时正向探针（未提交，已删除）：`render(<App />)` + `toBeInTheDocument()` 通过类型检查与测试，证明 RTL + jest-dom 6.10.0 + jsdom + vitest globals + `@` 别名可用（当时 17 passed，其中 3 个为探针）。
  - 实际安装版本（`npm ls react react-dom vite tailwindcss typescript vitest ... --depth=0`）：react 18.3.1、react-dom 18.3.1、vite 5.4.21、tailwindcss 3.4.19、typescript 5.9.3、vitest 3.2.7；另：@vitejs/plugin-react 4.7.0、@testing-library/react 16.3.3、@testing-library/jest-dom 6.10.0、@testing-library/dom 10.4.2、jsdom 26.1.0、lucide-react 1.94.0。环境 Node v22.20.0 / npm 10.9.3。
- **契约偏差 / 新增 ADR**: 无（未修改 `docs/` 或 `DECISIONS.md`；实现严格按 SPEC + ADR-006~011）
- **留给下一棒的注意事项**:
  - 公共导出约定：`@/types` 聚合 city/weather/running 全部类型（`export type *`）；`@/constants` 导出 `PRESET_CITIES`（`City[]`，8 座）、`DEFAULT_CITY`（北京）、`WMO_WEATHER_CODES`（`Readonly<Record<number, WmoWeatherInfo>>`，28 码）、`UNKNOWN_WEATHER_INFO`、`getWeatherInfo(code)`（未知码返回 `label: '未知天气'`、`icon: 'cloudy'` 的兜底并保留原 code）。T-001 未在 SPEC 之外新增任何公共类型字段。
  - WMO 标记语义：`isPrecipitation` 对毛毛雨/冻雨/雨/雪/雪粒/阵雨/阵雪/雷暴为 true（晴/多云/阴/雾/雾凇为 false）；`isSevere` 对 56/57/65/66/67/75/82/86/95/96/99 为 true。评分与安全熔断仍以 SPEC 5.2 的原始天气码分组为准，不要用这两个标记替代。
  - T-003 的 `src/engine/paceImpact.ts` 需 re-export `src/utils/format.ts` 的 `adjustPaceRange` 与 `formatPace`；`AdvicePanel`（T-004）直接 import `@/utils/format` 的 `adjustPaceRange`。
  - `src/App.tsx`、`src/main.tsx`、`src/index.css` 目前是 T-001 的最小占位（App 仅展示标题与默认城市），按 TASK_BOARD 归 T-005 接管完善；T-002/003/004 请勿改动这些文件，也不要改 `src/types/*` / `src/constants/*` / `src/utils/format.ts`（如需变更先走 ADR）。
  - tsconfig 未启用 `verbatimModuleSyntax`，普通 `import { Type }` 可用；仍建议下游用 `import type`。`jsx: react-jsx`，测试文件可直接写 TSX；测试文件放在 `src/test/setup.ts` 之外的任意 `*.test.ts(x)` 即可自动被 `vitest run` 发现。
  - `TASK_BOARD.md` 中 `T-002` / `T-003` / `T-004` 已由 BLOCKED 改为 READY（Owner 保持 `-`），等待 lead 按 ADR-010 建各自 worktree 并于分支预登记 Owner 后派发；本 worktree 仅提交到 `task/t-001`，未 push、未合并 main、未删除 worktree。

---

### [2026-12-18 13:48] T-001 · lead 复核 / 合闸 · DONE
- **Agent / Model**: `RunCast Lead / DSH`
- **分支 / 提交**: `main @ e41a05e`（merge `task/t-001`；功能 `6f872d9` + 状态同步 `48d4ca3`）
- **完成内容**:
  - 复核 diff：仅 T-001 Owned Files 与 `.collab/{HANDOFF_LOG,PROJECT_STATE,TASK_BOARD}.md`，无越界；lead 在 worktree 与合并后的 `main` 分别复跑 `typecheck` / `test` / `build` 全绿（test：1 file / 14 passed）。
  - 实测发现：把 worktree 放仓内 `.worktrees/` 会被 main 的 Vitest 重复扫描（2 files / 28 tests）。按 ADR-012 用 `git worktree move` 将 t-001 迁至 `D:\github\runcast-wt\t-001` 后，main 复跑 test 恢复 1 file / 14 passed；后续 worktree 一律放 `D:\github\runcast-wt\t-00x`。
  - 按用户要求：写码使用便宜模型（T-001 = deepseek-official/deepseek-flash）；`opencode-go/glm-5.3` 首次 429 QUOTA 未开工，Opus 尝试已叫停并清理。
- **验证结果**:
  - `npm run typecheck`: PASS（worktree 与 main 均退出 0）
  - `npm run test`: PASS（14 passed；迁移 worktree 后 main 同为 1 file / 14 passed）
  - `npm run build`: PASS（worktree 与 main 均成功）
- **契约偏差 / 新增 ADR**: ADR-012（worktree 路径修订）；其余无
- **留给下一棒的注意事项**:
  - T-002 / T-003 / T-004 已 READY；lead 即将预登记三路 Owner 并创建仓库外独立 worktree（`D:\github\runcast-wt\t-002/003/004`）。
  - 每个新 worktree 需各自 `npm ci`（main 的 node_modules 不共享、不提交）；测试/门禁都在自己 worktree 内跑。
  - 交付截止时只把 T-001 的 main 版本视为权威；worktree 的 `.collab` 草稿须合并后才生效。

---

### [2026-12-18 13:58] T-003 · DONE
- **Agent / Model**: `DSH subagent / deepseek-official/deepseek-flash`
- **分支 / 提交**: `task/t-003 @ 00d4d6a`（`src/engine/**` 源码 + 单测提交；本条交接与 `.collab` 状态同步紧随其后在同一分支再提交一次）
- **完成内容**:
  - `src/engine/runningScore.ts`：`calculateRunScore`（六维扣分、六因子排序、5 类安全硬熔断与封顶 20/22/25/25/28、safetyAlert 原文）、`evaluateDailyRunScore`（SPEC 5.7 固定映射：代表体感 = 体感高低温平均；windSpeedMaxKmh 兼作阵风；不计露点/AQI/UV；保留天气码与体感封顶）、`scoreToGrade(score) → { grade, gradeLabel }`（5.1 边界 85/70/55/35）。
  - `src/engine/bestWindows.ts`：`findBestRunWindows`（空输入 `[]`；n=1 的 1 小时退化窗口；n≥2 仅 2 小时窗口 i=0..n-2；窗口分 `Math.round` 平均、任一小时 `safetyAlert` 非空 → `Math.min(avg, 25)`；avg/max 摘要；分数降序 → maxPrecipProb 升序 → startTime 升序；贪心互不重叠（起始索引差 ≥2）、最多 3 个）、`getDaylightPhase(isoLocalTime, daily)`（按日期匹配 daily，缺日/非法 → night，边界归后段）、`addOneHourIso`（手写挂钟 + 闰年进位，无 Date/时区依赖）、`DAYLIGHT_LABELS` / `getDaylightLabel`。
  - `src/engine/gearAdvisor.ts`：6 个温区上装/下装/配件逐字文案；降水（`precipitationMm > 0 || precipitationProbability >= 50`）、大风（`windSpeedKmh >= 22 && apparentTemperatureC < 18`）、强 UV（`isDay && uvIndex >= 6`）、夜间叠加顺序；tip 含「开跑 10 分钟升温」+ 特殊天气提示。
  - `src/engine/hydration.ts`：4 档补水（en dash U+2013 区间）、needElectrolytes 与说明；4 档 UV 等级标签与防晒提示（`!isDay || uvIndex < 3` → 低）。
  - `src/engine/paceImpact.ts`：`calculatePaceImpact` 热负荷指数 1 位小数、30/38/44/50 边界、5 档 levelLabel / slowdownPctRange / advice 逐字；re-export `adjustPaceRange`、`formatPace`（来自 `@/utils/format`）。
  - `src/engine/index.ts`：`evaluateRunOverview` 聚合 currentScore / next24Hours（对齐 current 所在小时并截取最多 24 条）/ bestWindows / allWindowsPoor（空集或最高分 < 45）/ gear / hydration / paceImpact / dailyAssessments；并 re-export 全部引擎 API。
  - 单测（engine 6 个 suite，新增 275 条）：`runningScore.test.ts` 146 条（含 SPEC 5.9 G1–G4：score、grade、gradeLabel、safetyAlert 原文、六维 penalty 数值与排序）；`bestWindows.test.ts` 53；`hydration.test.ts` 26；`gearAdvisor.test.ts` 24；`paceImpact.test.ts` 16；`overview.test.ts` 10；`fixtures.ts` 为确定性数据工厂。
- **变更文件**:
  - 新建：`src/engine/runningScore.ts`、`src/engine/bestWindows.ts`、`src/engine/gearAdvisor.ts`、`src/engine/hydration.ts`、`src/engine/paceImpact.ts`、`src/engine/index.ts`
  - 新建：`src/engine/__tests__/fixtures.ts`、`src/engine/__tests__/runningScore.test.ts`、`src/engine/__tests__/bestWindows.test.ts`、`src/engine/__tests__/gearAdvisor.test.ts`、`src/engine/__tests__/hydration.test.ts`、`src/engine/__tests__/paceImpact.test.ts`、`src/engine/__tests__/overview.test.ts`
  - 修改：`.collab/TASK_BOARD.md`（仅 T-003 行：`IN_PROGRESS` → `DONE`）、`.collab/PROJECT_STATE.md`、`.collab/HANDOFF_LOG.md`（本条追加）
- **验证结果**:
  - `npm run typecheck`: PASS — `tsc -b --noEmit`，0 errors，退出码 0
  - `npm run test`: PASS — `vitest run`：`Test Files 7 passed (7)`、`Tests 289 passed (289)`（engine 275 + T-001 format 14），退出码 0
  - `npm run build`: PASS — `✓ 2247 modules transformed`、`✓ built in 2.39s`，产出 `dist/index.html`（0.53 kB）、`dist/assets/index-BGpzioR5.css`（6.03 kB）、`dist/assets/index-dA1n8JFO.js`（146.60 kB），退出码 0
- **契约偏差 / 新增 ADR**: 无（未改 `docs/`、`DECISIONS.md`、`PROTOCOL.md`、`DISPATCH_LOG.md`、`package*.json` 或 `src` 其他目录；未新增依赖）
- **留给下一棒的注意事项**:
  - SPEC 未定签名处的接口约定（供 T-005 / T-006 / 审查对齐）：`scoreToGrade(score: number): { grade; gradeLabel }`；`getDaylightPhase(isoLocalTime: string, daily: DailyWeather[]): DaylightPhase`；`addOneHourIso(isoLocalTime: string)` 亦从 `src/engine/index.ts` 导出；`engine/index.ts` 还 re-export `adjustPaceRange`、`formatPace`、`DAYLIGHT_LABELS`、`getDaylightLabel`。
  - 已在单测锁定的解释口径（如后续要求不同请开 ADR / 返修）：① 多个安全条件同时命中时取 SPEC §5.2 列举顺序第一条（顺序即封顶 20→22→25→25→28 从紧到松，等价于取最小 cap），safetyAlert 为单条原文；② 降水为单一扣分项：有实况降水（天气码命中或 mm 阈值）时取最高档，仅「无实况降水且天气码未命中」时用降水概率档，不叠加；③ gear 大风条件的 `<18°C` 用主温度 `apparentTemperatureC`；④ 窗口 avg* 字段为未取整算术平均，仅窗口 score 做 Math.round；⑤ `next24Hours` 找不到 current 小时时按 SPEC §4.4 回退（首个 ≥ 当前小时前缀，否则索引 0）。
  - 未 push、未合并 main、未删除 worktree；lead 复核 diff（仅 `src/engine/**` + `.collab` 三个状态文件）并复跑三条门禁后按 ADR-010 合入 `main`。
