# RunCast — Claude Code 协作指南

> 本项目是 **跨模型、跨 Coding Agent 协同编程** 的标准工作区。所有项目规划、接口契约、任务进度与上下文均通过仓库内的文件持久化。

## 每次会话启动必读（强制顺序）

在修改任何代码之前，请依次阅读以下文件以恢复完整上下文：
1. `.collab/PROJECT_STATE.md` — 了解项目当前阶段、已完成内容与已知阻塞点
2. `.collab/TASK_BOARD.md` — 查看可认领任务、依赖关系与**独占文件边界**
3. `.collab/HANDOFF_LOG.md` — 阅读最近 2~3 条交接记录，避免踩前序 Agent 的坑
4. `docs/SPEC.md` — **强契约文档**（类型定义、API 协议、算法公式与代码规范，必须严格遵守）
5. 按需阅读 `docs/PRD.md`（产品需求与验收标准）和 `docs/DESIGN.md`（视觉与交互规范）
6. 如需了解锁规则、冲突处理与质量门禁，查阅 `.collab/PROTOCOL.md`

## 核心协作红线

- **先认领，再动代码**：开始任务前，先在 `.collab/TASK_BOARD.md` 将对应任务状态改为 `IN_PROGRESS`，填上你的 Agent 标识与模型名称（例如 `Claude Code / Claude Sonnet`）。
- **严守文件所有权**：只修改你认领任务所列「独占文件范围」内的文件，以及 `.collab/*` 状态文件。严禁擅自修改其他并行任务的目录或未经记录地改动 `src/types/*` 公共契约。
- **契约变更走 ADR**：如果实施中发现 `docs/SPEC.md` 存在缺陷或必须调整公共类型，先在 `.collab/DECISIONS.md` 追加一条 ADR 记录并同步更新 `docs/SPEC.md`，再改代码。
- **不跳过验证门禁**：完成任务前必须运行对应验证命令（`npm run typecheck`、`npm run test`、`npm run build`，视当前脚手架完成度而定），并在交接日志中如实贴出结果摘要。
- **离场必须写交接**：会话结束前（无论任务完成、部分完成还是阻塞），**必须**：
  1. 更新 `.collab/TASK_BOARD.md` 中任务状态；
  2. 更新 `.collab/PROJECT_STATE.md` 中的进度摘要与最新验证状态；
  3. 在 `.collab/HANDOFF_LOG.md` 末尾按模板追加一条交接日志。

## 技术栈速查

- **框架**：React 18 + TypeScript (strict) + Vite + Tailwind CSS v3 + Lucide React
- **测试**：Vitest + React Testing Library + jsdom
- **数据源**：Open-Meteo Forecast API / Air Quality API / Geocoding API（均免 API Key，原生支持 CORS）
- **语言**：界面文案简体中文；代码、类型、注释与提交信息可英文或中英清晰表达
