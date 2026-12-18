# 开箱即用：跨 Agent 开工 Prompt 模板（KICKOFF_PROMPTS）

> 给项目指挥者（你）的速查手册。打开 Claude Code、Codex、Cursor、Windsurf 或其他 Agent，切换到 `d:\github\runcast` 目录后，直接复制下面对应任务的 Prompt 发送即可。
>
> **执行模式（ADR-010，2026-12-18 起）**：本文件是任务指令母版。由 lead 用 Git worktree 派发时，会在 Prompt 前附加工作区路径、分支、模型名，并按 `PROTOCOL.md` §7 预登记认领；`main` 的 `.collab/` 是唯一权威记录。手动复制给 Agent 时可在主工作目录按原流程执行，但仍须遵守 ADR-006~011 与修订后的 SPEC。

---

## Wave 0：启动工程基座（最先执行，1 个 Agent）

### 发给执行 `T-001` 的 Agent（例如 Claude Code）
```text
请先按 CLAUDE.md / AGENTS.md 的要求阅读 .collab/PROJECT_STATE.md、.collab/TASK_BOARD.md、.collab/HANDOFF_LOG.md、docs/SPEC.md 与 .collab/DECISIONS.md（ADR-006~011）。
然后请你认领任务 T-001（工程脚手架、公共类型与常量工具）：
1. 先在 .collab/TASK_BOARD.md 认领（若 lead 已预登记则核对你的 Agent/模型名与 IN_PROGRESS，缺失则补填）；
2. 按 ADR-009 锁定主版本（React 18.x / Vite 5.x / Tailwind 3.x / TypeScript 5.9.x / Vitest 3.x，提交 package-lock.json），配好 jsdom + globals + jest-dom、`tsc -b --noEmit` 与路径别名，并完成 typecheck 探针；
3. 严格按 docs/SPEC.md 实现脚手架、src/types/*、src/constants/*、src/utils/format.ts 及基础测试（format 口径按 SPEC 5.6 / ADR-008）；
4. 运行 npm run typecheck、npm run test、npm run build 确保全绿；
5. 完成后更新 TASK_BOARD.md（同时解锁 T-002/T-003/T-004 为 READY）、PROJECT_STATE.md，并在 HANDOFF_LOG.md 追加完整交接记录（含分支/提交与实际版本）。
```

---

## Wave 1：三路并行（可同时发给 3 个不同模型 / Agent，也可串行接力）

> ⚠️ 确认 `T-001` 已标记为 `DONE` 后再启动 Wave 1。三个任务的独占文件完全不重叠，可安全并行！

### 发给执行 `T-002` 的 Agent（数据与 Open-Meteo 服务层）
```text
请按 AGENTS.md / CLAUDE.md 读取 .collab/PROJECT_STATE.md、.collab/TASK_BOARD.md、.collab/HANDOFF_LOG.md、docs/SPEC.md 与 .collab/DECISIONS.md（重点 ADR-007）。
请你认领任务 T-002（Open-Meteo 服务层、缓存与本地存储）：
1. 先在 .collab/TASK_BOARD.md 认领 T-002（注明你的 Agent 和模型名）；
2. 仅编辑 src/services/** 范围内的文件，严禁触碰 src/engine/** 和 src/components/**；
3. 严格按 docs/SPEC.md 第 4.4/4.5、7、8 节实现 Forecast + AQI 并发请求、时间对齐、AQI current/hourly 取值与容错、null 映射、10 分钟缓存与失败回退（不回写）、Geocoding/定位（含固定错误文案）和完整 Vitest 单元测试；
4. 运行 npm run typecheck、npm run test、npm run build 全绿后，按 PROTOCOL.md 更新任务看板、项目状态并追加交接日志。
```

### 发给执行 `T-003` 的 Agent（跑步智能算法引擎）
```text
请按 AGENTS.md / CLAUDE.md 读取 .collab/PROJECT_STATE.md、.collab/TASK_BOARD.md、.collab/HANDOFF_LOG.md、docs/SPEC.md 与 .collab/DECISIONS.md（重点 ADR-006）。
请你认领任务 T-003（跑步智能算法引擎与全量单测）：
1. 先在 .collab/TASK_BOARD.md 认领 T-003（注明你的 Agent 和模型名）；
2. 仅编辑 src/engine/** 范围内的文件，严禁触碰 src/services/** 和 src/components/**；
3. 严格按 docs/SPEC.md 第 5 节（含 5.3 窗口细则、5.7 每日映射、5.9 G1–G4 黄金用例）实现全部纯函数及高覆盖 Vitest 单测；
4. 运行 npm run typecheck、npm run test、npm run build 全绿后，按 PROTOCOL.md 更新任务看板、项目状态并追加交接日志。
```

### 发给执行 `T-004` 的 Agent（跑者天气 UI 组件库）
```text
请按 AGENTS.md / CLAUDE.md 读取 .collab/PROJECT_STATE.md、.collab/TASK_BOARD.md、.collab/HANDOFF_LOG.md、docs/DESIGN.md、docs/SPEC.md（重点第 6 节 Props 契约）与 .collab/DECISIONS.md（ADR-008）。
请你认领任务 T-004（跑者天气 UI 组件库）：
1. 先在 .collab/TASK_BOARD.md 认领 T-004（注明你的 Agent 和模型名）；
2. 仅编辑 src/components/** 范围内的文件，严禁触碰 src/services/** 和 src/engine/**；
3. 严格按 docs/SPEC.md 第 6 节的导出组件名、Props 与边界归属（AdvicePanel 单复合组件；HourlyTimeline 不做详情条；CityManager 内做 300ms 防抖/竞态/错误态），以及 docs/DESIGN.md 的户外高对比度运动风格实现所有纯展示组件（仅依赖 src/types、src/constants、src/utils/format）；
4. 运行 npm run typecheck、npm run test、npm run build 全绿后，按 PROTOCOL.md 更新任务看板、项目状态并追加交接日志。
```

---

## Wave 2：应用总装（等 T-002 / T-003 / T-004 全部 DONE 后执行）

### 发给执行 `T-005` 的 Agent（Hooks 编排与主应用组装）
```text
请按 AGENTS.md / CLAUDE.md 读取 .collab/PROJECT_STATE.md、.collab/TASK_BOARD.md、.collab/HANDOFF_LOG.md（尤其注意 T-002/003/004 的交接提示）、docs/DESIGN.md 和 docs/SPEC.md。
请你认领任务 T-005（Hooks 编排与主应用总装）：
1. 先在 .collab/TASK_BOARD.md 认领 T-005；
2. 实现 src/hooks/useCities.ts、src/hooks/useWeatherData.ts，并组装 src/App.tsx、src/main.tsx、src/index.css；
3. 按 SPEC 第 6 节 / ADR-008 布局：AdvicePanel 作为单一栅格项；在 App 层基于选中索引渲染逐时详情条（含该小时穿衣/补水/热负荷速览）；onSearchCities 直通 searchCities 不重复防抖；
4. 确保完整接入安全熔断横幅、缓存/AQI 降级提示、骨架屏、逐时点选联动、城市搜索收藏与刷新；
5. 运行 npm run typecheck、npm run test、npm run build 全绿后，更新状态并解锁 T-006（T-007 依赖 T-006，仍保持 BLOCKED，由 T-006 解锁），同时追加交接日志。
```

---

## Wave 3：QA 与跨模型独立 Review

### 发给执行 `T-006` 的 Agent（集成测试与边界打磨）
```text
请按 AGENTS.md / CLAUDE.md 读取 .collab/ 状态文档与 docs/PRD.md（重点看第 4 节 AC-01 ~ AC-09）。
请你认领任务 T-006（集成测试、响应式与边界场景打磨）：
1. 编写 src/__tests__/App.integration.test.tsx，覆盖所有验收标准和极端天气/网络异常边界；
2. 如发现真实 Bug 请修复并补回归测试，记录到交接日志；
3. 确保 npm run typecheck、npm run test、npm run build 全绿，并更新 .collab/ 状态与交接日志。
```

### 发给执行 `T-007` 的独立模型 Agent（跨模型 Code Review）
```text
请作为独立的代码审查专家接入本项目。先按 AGENTS.md / CLAUDE.md 读取 docs/PRD.md、docs/SPEC.md、docs/DESIGN.md 以及 .collab/ 下的全部上下文文件。
请你认领任务 T-007（独立模型 Code Review & Spec 合规审计）：
1. 全面审查现有代码是否严格符合 PRD 验收标准、SPEC 契约与算法公式、DESIGN 交互与无障碍规范；
2. 重点排查：时区与 ISO 时间解析陷阱、AQI 缺失降级、极端天气熔断、并行模块边界、React 性能与边界错误；
3. 将审计结果按 P0 / P1 / P2 分级写入 .collab/REVIEW_REPORT.md，给出 PASS 或 CHANGES_REQUESTED 结论，并更新 TASK_BOARD.md、PROJECT_STATE.md 与 HANDOFF_LOG.md；
4. 本任务为只读审查，不得修改 src/** 或测试；发现 P0/P1 时在 TASK_BOARD.md 新增 T-008 返修项（复现/期望/涉及文件/验收），由 lead 另行派发修复。
```
