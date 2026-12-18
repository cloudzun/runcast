# 项目实时状态快照（PROJECT_STATE）

> **所有 Agent 每次会话开始必读第一份文件，结束前必须更新。**

- **项目名称**：RunCast（跑者专属天气预报）
- **当前阶段**：`Phase 0.5 — 契约加固完成（ADR-006~011）、git 基线已建，等待 T-001 基座脚手架`
- **最后更新时间**：`2026-12-18 13:36`
- **最后更新者**：`RunCast Lead / DSH`

---

## 1. 整体进度总览

| 阶段 | 包含任务 | 状态 | 说明 |
| :--- | :--- | :--- | :--- |
| Phase 0 · 架构与规范 | PRD / SPEC / DESIGN / `.collab/` | **DONE** | 契约已落盘（基线提交 `3415490`） |
| Phase 0.5 · 契约加固 | Lead / ADR-006~011 + git 基线 | **DONE** | 补齐评分/数据层/UI 边界/基座版本/并行执行/PRD 口径；见 `DECISIONS.md` |
| Wave 0 · 工程基座 | `T-001` | **READY** | 唯一前置基座，完成后解锁 Wave 1 三路并行 |
| Wave 1 · 核心模块（可并行，独立 worktree） | `T-002` / `T-003` / `T-004` | **BLOCKED (等 T-001)** | 数据层、跑步引擎、UI 组件库，`src/` 目录不重叠 |
| Wave 2 · 应用集成 | `T-005` | **BLOCKED (等 Wave 1)** | Hooks + `App.tsx` 组装 + 选中小时详情条 |
| Wave 3 · 验收与审查（顺序） | `T-006` → `T-007` | **BLOCKED (等 T-005)** | 集成测试打磨 → 只读独立审查（P0/P1 开 T-008 返修） |

---

## 2. 最新工程验证状态

- `npm run typecheck`：`N/A`（尚未初始化 `package.json`，待 `T-001` 完成后激活）
- `npm run test`：`N/A`
- `npm run build`：`N/A`
- **本轮已做的实测**（2026-12-18 13:30 左右）：
  - Open-Meteo Forecast / Air Quality / Geocoding 从本机直连均 200，耗时约 1–2 秒；实测 `forecast.current.time=13:15`、`air-quality.current.time=13:00`、`hourly` 均从整点开始。
  - 门禁探针（临时目录，TypeScript 5.9.3，solution-style tsconfig + references + 故意类型错误）：`tsc --noEmit` 退出 0（空跑）；`tsc -b --noEmit` 退出 1 并报 TS2322；已据此把 `typecheck` 脚本修为后者（ADR-009）。
  - 当前 npm 源最新 Vitest 为 5.x、lucide-react 为 1.94.0（peer 支持 React 18）；主版本已在 ADR-009 锁定，避免漂移。

---

## 3. 当前阻塞项 / 已知风险

- 无阻塞项。
- 执行模式：自 ADR-010 起每个任务独立 `task/t-00x` 分支 + `.worktrees/t-00x`，lead 在 `main` 预登记认领、合并并复跑三条门禁；Agent 只在 worktree 内提交，不直接改 `main`。
- Wave 1 三路各用不同模型，须在各自 worktree 内跑全量门禁；三路全部合入后由 lead 在 `main` 统一复跑。
- `T-007` 只读；P0/P1 开 `T-008` 返修项由 lead 另派。

---

## 4. 下一步推荐动作

- 由 lead 按 `.collab/DISPATCH_LOG.md` 派发 `T-001`（模型 `opencode-go/glm-5.3`）：创建 worktree、预登记认领，Agent 严格按 `docs/SPEC.md`、ADR-006~011 完成脚手架、`src/types/*`、`src/constants/*`、`src/utils/format.ts` 及测试。
- `T-001` 通过 lead 复跑门禁并合入 `main` 后，解锁并并行派发 `T-002` / `T-003` / `T-004`。
