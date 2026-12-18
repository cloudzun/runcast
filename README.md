# RunCast · 跑者专属天气预报

一个面向跑步爱好者的纯前端天气 Web 应用，同时也是 **跨模型、跨 Coding Agent 协同编程** 的实战测试项目。

- **架构规划与文档**：由架构规划 Agent 完成（PRD、技术 Spec、设计规范、任务看板与协作协议）
- **编码实现与验收**：由不同模型 / 不同 Coding Agent（如 Claude Code、Codex、Cursor、Antigravity 等）基于同一项目文件夹，通过 `.collab/` 文件接力或并行完成

---

## 当前状态（2026-12-18）

- **已交付**：T-001 ~ T-009 全部 DONE 并合入 `main`；T-001 基座 → Wave 1 三路并行（T-002/T-003/T-004）→ T-005 总装 → T-006 集成测试 → T-007 独立只读审查（Claude Sonnet 5.5）→ T-008 修复 P1-1 → 原架构师独立复审（[.collab/ARCHITECT_REVIEW.md](./.collab/ARCHITECT_REVIEW.md)）→ T-009 关闭全部 13 条 P2（ADR-014）。
- **门禁**：`npm run typecheck` PASS / `npm run test` **18 files · 528 tests passed** / `npm run build` PASS。
- **验收**：真实浏览器 + 真实 Open-Meteo 全量验收 **PASS**（375/768/1024/1280 无横向溢出，0 控制台/页面报错，首屏 ≤3s，收藏刷新持久化实测通过）；详见 [.collab/ACCEPTANCE.md](./.collab/ACCEPTANCE.md) 与 [docs/acceptance/](./docs/acceptance/)。
- **遗留项**：0 P0 / 0 P1 / 0 遗留 P2。

---

## 核心特性（跑者视角）

- **实时跑步适宜度评分（0–100）**：综合体感温度、露点/闷热指数、降水、风速、空气质量（US AQI / PM2.5）与紫外线计算
- **未来 24 小时最佳开跑时段推荐**：自动识别 Top 3 黄金跑步窗口，并标出晨跑/夜跑日出日落边界
- **智能穿衣与补水建议**：基于体感温度 + 风寒/降雨给出分层穿搭方案，结合温度与湿度估算每小时补水量与电解质提醒
- **高温高湿配速折损提醒**：基于温度 + 露点之和（Dew Point Heat Stress）提示预计配速衰减幅度与降速建议
- **常规天气与 7 日预报 + 空气质量详情**：温湿度、体感、露点、风向风速/阵风、UV、降水概率、PM2.5/PM10/臭氧
- **多城市搜索与收藏**：支持城市搜索（Open-Meteo Geocoding）、浏览器定位、内置常用城市与本地收藏持久化

---

## 项目文档导航

| 目录 / 文件 | 用途 | 面向角色 |
| :--- | :--- | :--- |
| [CLAUDE.md](./CLAUDE.md) | Claude Code 自动加载的入口规则 | Claude Code |
| [AGENTS.md](./AGENTS.md) | Codex / OpenCode / 通用 Agent 入口规则 | 所有 Coding Agent |
| [docs/PRD.md](./docs/PRD.md) | 产品需求、跑者场景、功能列表与验收标准 | 所有人 / Agent |
| [docs/SPEC.md](./docs/SPEC.md) | 技术架构、Open-Meteo 契约、TypeScript 类型、核心算法精确公式 | 开发 / Review Agent |
| [docs/DESIGN.md](./docs/DESIGN.md) | 配色、布局、组件层级与状态展示规范 | UI / 集成 Agent |
| [.collab/PROTOCOL.md](./.collab/PROTOCOL.md) | 跨 Agent 认领、文件锁边界、交接与门禁规范 | 所有 Agent |
| [.collab/PROJECT_STATE.md](./.collab/PROJECT_STATE.md) | 项目全局实时状态快照 | 所有人 / Agent |
| [.collab/TASK_BOARD.md](./.collab/TASK_BOARD.md) | 任务看板与并行依赖 DAG（`T-001` ~ `T-009`） | 所有人 / Agent |
| [.collab/DECISIONS.md](./.collab/DECISIONS.md) | 架构决策记录（ADR） | 所有 Agent |
| [.collab/HANDOFF_LOG.md](./.collab/HANDOFF_LOG.md) | 追加式跨 Agent 交接日志 | 所有 Agent |
| [.collab/DISPATCH_LOG.md](./.collab/DISPATCH_LOG.md) | lead 维护的跨模型派发、分支对应与合闸门禁台账（ADR-010） | 所有 Agent |
| [.collab/REVIEW_REPORT.md](./.collab/REVIEW_REPORT.md) | T-007 独立模型只读审查报告（P1-1 与 7 条 P2 均已关闭） | 所有人 / Agent |
| [.collab/ARCHITECT_REVIEW.md](./.collab/ARCHITECT_REVIEW.md) | 原架构师独立复审报告（结论：通过；6 条 P2 已随 T-009 关闭） | 所有人 / Agent |
| [.collab/ACCEPTANCE.md](./.collab/ACCEPTANCE.md) | lead 最终验收记录（门禁、AC 对照、真实浏览器证据、P2 处置） | 所有人 / Agent |
| [.collab/prompts/NEXT_SESSION.md](./.collab/prompts/NEXT_SESSION.md) | 交付后的新会话启动提示词（可直接复制） | 项目指挥者 / 新 Agent |
| [.collab/prompts/KICKOFF_PROMPTS.md](./.collab/prompts/KICKOFF_PROMPTS.md) | 可直接复制发给其他 Agent 的开工 Prompt 模板 | 项目指挥者（你） |

---

## 快速开始跨 Agent 协作

1. **先跑 `T-001`（基座脚手架 + 共享类型契约）**：在 Claude Code 或其他 Agent 中打开本目录，粘贴 `.collab/prompts/KICKOFF_PROMPTS.md` 中的 `T-001` Prompt。
2. **并行开发 `T-002` / `T-003` / `T-004`**：`T-001` 完成后，可同时开 2~3 个不同模型/Agent 分别认领数据层、跑步算法引擎、UI 组件库（三者文件完全零重叠），也可按顺序串行接力。
3. **集成与跨模型 Review**：依次执行 `T-005`（应用集成）→ `T-006`（集成测试与边界打磨）→ `T-007`（换一个独立模型做规范审查与 Code Review）。

---

## 本地运行

```bash
npm install
npm run dev        # 启动本地开发服务器
npm run typecheck  # TypeScript 类型检查
npm run test       # 运行 Vitest 单元测试与集成测试
npm run build      # 生产构建检查
```

---

## 新会话启动提示词

新开会话或换 Agent 时，可直接复制 [.collab/prompts/NEXT_SESSION.md](./.collab/prompts/NEXT_SESSION.md) 中的 Prompt（先读状态文档，不擅自改文件；如需继续 T-009 先向 lead 报范围）。

## 验收截图

- ![桌面 1280 顶部](./docs/acceptance/desktop-1280-top.png)
- ![桌面 1280 未来 7 日（新增紫外线 / 日照）](./docs/acceptance/desktop-1280-daily.png)
- ![手机 375 顶部](./docs/acceptance/mobile-375-top.png)
- ![手机 375 未来 7 日](./docs/acceptance/mobile-375-daily.png)
