# 新会话启动提示词（交付后 · 2026-12-18）

> 新开会话或换 Agent 时，在 `D:\github\runcast` 打开并直接复制下面的 Prompt。

```text
请先按 CLAUDE.md / AGENTS.md 的强制顺序读取 .collab/PROJECT_STATE.md、.collab/TASK_BOARD.md、.collab/HANDOFF_LOG.md、docs/SPEC.md；并阅读 .collab/ACCEPTANCE.md、.collab/REVIEW_REPORT.md、.collab/DECISIONS.md（ADR-006~013）与 .collab/PROTOCOL.md。

当前状态：T-001 ~ T-008 已全部 DONE 并合入 main，npm run typecheck / npm run test（17 files · 517 tests）/ npm run build 全绿；T-007 独立审查的 P1-1 已由 T-008 修复，lead 最终验收 PASS（2026-12-18）。T-009 是可选 P2 打包（7 条 P2，非阻塞，目前保持 READY、未派发）。

除非我明确要求继续 T-009，否则先不要改任何文件：简要汇报当前状态并停手等我下一步。若我要求继续 T-009：先读 TASK_BOARD T-009 与 REVIEW_REPORT 的 P2-1 ~ P2-7，列出拟采纳项、改动范围、涉及文件与验收方式，经我确认后再按 ADR-010（独立 worktree task/t-009、先认领后改、跑齐 typecheck/test/build、更新看板/交接并提交）执行；不要使用 gstack 或任何 skill，不要直接改 main。
```
