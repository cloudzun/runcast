# 跨模型 / 跨 Agent 协同开发协议（PROTOCOL）

本协议规定不同模型、不同 Coding Agent 如何在**同一个项目文件夹**中安全、低冲突、不断档地接力与并行开发。

---

## 1. 单一事实来源原则（Single Source of Truth）

任何对话窗口中的临时上下文对其他 Agent 均不可见。**只有写入仓库文件的信息才算数**：

| 信息类型 | 唯一权威文件 | 写入方式 |
| :--- | :--- | :--- |
| 产品需求与验收标准 | `docs/PRD.md` | 仅架构师或经 ADR 批准后更新 |
| 接口契约、类型定义、算法公式 | `docs/SPEC.md` | 仅架构师或经 ADR 批准后更新 |
| 视觉风格与组件规范 | `docs/DESIGN.md` | 仅架构师或经 ADR 批准后更新 |
| 重大技术决策与契约修订 | `.collab/DECISIONS.md` | 追加 ADR 条目 |
| 任务状态、认领人与文件锁 | `.collab/TASK_BOARD.md` | 按规定字段原地更新 |
| 项目当前全局进度与健康度 | `.collab/PROJECT_STATE.md` | 每次任务状态变化时更新 |
| 详细交接上下文与踩坑记录 | `.collab/HANDOFF_LOG.md` | **严格追加（Append-Only）**，禁止删除历史记录 |

---

## 2. 标准作业流程（SOP）

每个 Coding Agent 接入本仓库时，必须严格执行以下 6 步：

### Step 1：上下文冷启动
按顺序读取：
1. `.collab/PROJECT_STATE.md`
2. `.collab/TASK_BOARD.md`
3. `.collab/HANDOFF_LOG.md`（至少读最近 3 条）
4. `docs/SPEC.md`（以及与自己任务相关的 `docs/PRD.md` / `docs/DESIGN.md`）

### Step 2：任务认领与软锁（Claim & Soft-Lock）
- 检查目标任务的前置依赖（`Depends On`）是否全部为 `DONE`。
- 若前置依赖未满足，**不得越级硬写**，应向用户报告当前可认领的就绪任务。
- 开始编码前，第一时间编辑 `.collab/TASK_BOARD.md`：
  - 将目标任务状态改为 `IN_PROGRESS`
  - 填写 `Owner`（格式：`Agent名称 / 模型名称`，例：`Claude Code / Sonnet 4.6`）
  - 填写 `Updated`（格式：`YYYY-MM-DD HH:mm`）

### Step 3：严格遵守独占文件边界
- 每个任务在 `TASK_BOARD.md` 中定义了明确的 `Owned Files`。
- **并行开发铁律**：当多个 Agent 同时处于 `IN_PROGRESS` 时：
  - 严禁修改其他 `IN_PROGRESS` 任务的 `Owned Files`。
  - 严禁修改 `src/types/*`、`package.json`、`vite.config.ts` 等共享基座文件（除非当前没有其他并行 Agent，且已写入 ADR）。
  - 如果发现依赖的共享类型缺失字段，先在 `.collab/HANDOFF_LOG.md` 或 `.collab/DECISIONS.md` 记录提案，不要静默破坏他人编译。

### Step 4：按 Spec 实施与自检
- 严格遵循 `docs/SPEC.md` 中的类型名、函数签名、单位与公式。
- 禁止引入未在 `docs/SPEC.md` 中批准的新第三方重量级依赖（若确有必要，需在 `DECISIONS.md` 记录原因）。

### Step 5：质量门禁（Verification Gate）
在把任务标为 `DONE` 之前，必须实际运行以下适用命令，并确认全部通过：
- `npm run typecheck`（0 errors）
- `npm run test`（针对本模块及已有测试 100% pass）
- `npm run build`（生产构建成功）
- 对照 `TASK_BOARD.md` 中该任务的 DoD（Definition of Done）逐项核对。

### Step 6：规范交接（Handoff）
无论任务是 `DONE`、中途暂停（`IN_PROGRESS`）、还是遇到外部阻塞（`BLOCKED`），离开前必须更新三处：
1. `.collab/TASK_BOARD.md`：更新任务状态与时间。
2. `.collab/PROJECT_STATE.md`：更新当前阶段、已完成列表、最新验证结果与推荐下一任务。
3. `.collab/HANDOFF_LOG.md`：在文件末尾追加一条标准格式记录（见下节模板）。

---

## 3. 交接日志标准模板

每次追加到 `.collab/HANDOFF_LOG.md` 时使用以下固定结构：

```markdown
---

### [YYYY-MM-DD HH:mm] <Task ID> · <状态: DONE | PARTIAL | BLOCKED>
- **Agent / Model**: `<如 Claude Code / Claude Sonnet 4.6>`
- **完成内容**:
  - <列出关键产出与实现要点>
- **变更文件**:
  - `path/to/file1`（新建/修改）
- **验证结果**:
  - `npm run typecheck`: PASS / FAIL / N/A
  - `npm run test`: PASS (X passed) / FAIL / N/A
  - `npm run build`: PASS / FAIL / N/A
- **契约偏差 / 新增 ADR**: 无 / 见 ADR-XXX
- **留给下一棒的注意事项**:
  - <明确提醒下游 Agent 需要注意的细节、边界条件或待办>
```

---

## 4. 冲突与异常处理规范

1. **并行写 `.collab/` 合并冲突**：由于多个并行 Agent 结束时都会更新 `TASK_BOARD.md` 和 `HANDOFF_LOG.md`，建议：
   - 若使用 Git 分支/worktree 并行，在合并时保留所有新增的 `HANDOFF_LOG.md` 条目（追加式无语义冲突）；
   - 若在同一工作目录同时运行多个 Agent，请让它们只在**开始认领**和**结束汇报**这两个瞬间更新 `.collab/`，并在写入前重新读取文件最新版本。
2. **发现前序 Agent 的 Bug**：
   - 若 Bug 在你负责的模块外且阻塞当前任务：在 `HANDOFF_LOG.md` 写明最小复现步骤；若无其他并行 Agent 占用该文件，可直接顺手修复并在日志中注明「跨模块热修 + 原因」，同时补上回归测试。
3. **测试/构建失败不可隐瞒**：绝不允许通过注释测试用例、放宽 TypeScript `strict` 或使用 `@ts-ignore` / `any` 来强行通过门禁。
