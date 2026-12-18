# RunCast — Lead 最终验收记录（ACCEPTANCE）

- **验收时间**：2026-12-18 14:53 ~ 14:56（Lead 首次验收）；2026-12-18 15:25 ~ 15:39（原架构师复审 + T-009 完整收尾复验）
- **验收人**：`RunCast Lead / DSH` & `Original Architect (Antigravity / Gemini)`
- **最终代码基线**：`main`（T-009 完整收尾提交；在 `6fde5db` 基础上关闭全部 13 条 P2）
- **结论**：**PASS（完整收尾版）** — T-007 的 1 条 P1 已由 T-008 关闭；T-007 的 7 条 P2 与原架构师复审的 6 条 P2 已在 T-009 全部关闭；0 P0 / 0 P1 / 0 遗留 P2。

---

## 1. 工程门禁（main，最终代码）

| 命令 | 结果 |
| :--- | :--- |
| `npm run typecheck`（`tsc -b --noEmit`） | **PASS**，0 errors，退出码 0 |
| `npm run test`（`vitest run`） | **PASS**，**18 files / 528 tests passed**（T-008 后 517 + T-009 新增 11，含真实 services 端到端接缝测试） |
| `npm run build`（`tsc -b && vite build`） | **PASS**，2276 modules；`dist/index.html` 0.90 kB、`dist/assets/index-DrvnRDby.css` 28.97 kB、`dist/assets/index-Mhvifa8e.js` 260.13 kB |

> 三条命令在 T-008 worktree 与合并后的 main 上均由 lead 实际复跑；`.collab/` 与文档后续提交不改代码。最终验收文档提交后再复跑一次，结果记入 HANDOFF_LOG。

## 2. 独立审查结论处置

| 项 | 状态 | 说明 |
| :--- | :--- | :--- |
| T-007 独立审查（`claude-sonnet-5.5`，只读） | 已完成并入 main（`3002165`） | 结论 `CHANGES_REQUESTED`：P0=0、P1=1、P2=7；完整 `.collab/REVIEW_REPORT.md` |
| P1-1 PRD F6 每日摘要缺「最大 UV、日出日落」 | **已修复** | T-008（`8f9f4f4` + `17aca21`，merge `6fde5db`）：`DailyForecast` 每行新增最大 UV（数值 + 低/中等/高/极高文字）与日出–日落（`07:30–16:51`，en dash）；桌面/移动均可见；Props/类型/engine/services 未改；新增 12 条断言，517 tests 全绿 |
| P2 ×7（T-007）+ P2 ×6（原架构师复审） | **已全部修复（T-009）** | 见 ADR-014、`.collab/ARCHITECT_REVIEW.md` 与 `HANDOFF_LOG.md` T-009：内联 SVG favicon（0 404）、选中小时按 `{cityId,time}` 防回弹、连续 2 小时候选与高纬度日出边界、风向角度、触屏可见因子详情与 AQI 101–150 统一「轻度敏感」、穿衣提示恢复「出门微凉」、UV 统一 4 档、弹窗焦点陷阱 + 44px 触控 + `aria-live="polite"`、缓存时钟回拨保护与 >24h 清理、端到端接缝测试 |

> 文档对齐：ADR-013 已补，`docs/DESIGN.md` §3 第四屏与 `docs/SPEC.md` §6 边界归属已同步（Props 不变，但明确要求展示每日最大 UV 与日出–日落）。

## 3. 真实浏览器验收

**环境**：Windows + Google Chrome **159.0.8154.110**（Puppeteer headless 真实 Chrome 与 Chrome DevTools MCP 真实会话）；`npm run dev -- --host 127.0.0.1 --port 5197 --strictPort`；真实 Open-Meteo 接口（无需 Key），页面 HTTP 200。

### 3.1 AC-01 ~ AC-09 汇总

| AC | 结论 | 证据 |
| :--- | :--- | :--- |
| AC-01 开箱即用 | **PASS** | 首次打开有骨架屏；真实联网首屏 dashboard 实测 **2215 ms**（≤3 秒目标）；无需 Key；Dashboard/最佳窗口/建议/逐时/7 日全部渲染 |
| AC-02 评分准确可解释 | **PASS** | engine 单测含 G1–G4 字面断言；集成测试覆盖极端雷暴/AQI/体感熔断与安全横幅原文；真实页面展示评分 38（较差）与因子 |
| AC-03 最佳开跑窗口 | **PASS** | 真实页面展示 3 个窗口（最推荐徽章、光线标签、摘要）；单测覆盖 allWindowsPoor 文案、空窗口、光照边界 |
| AC-04 穿衣与补水 | **PASS** | 单元/集成测试覆盖严寒/微凉/舒适/炎热/降雨，真实页面展示穿搭、补水、防晒 |
| AC-05 高温高湿配速折损 | **PASS** | 单测覆盖热负荷阈值与换算；真实页面点击 4:30 后 `aria-pressed` 切到 4:30；逐时详情热负荷亦渲染 |
| AC-06 AQI 与降级 | **PASS** | 真实页面 AQI 146 + PM2.5/PM10/O3 + 等级/提示；单测覆盖 available=false 横幅、卡片「空气质量数据暂缺」及部分 null |
| AC-07 多城市与持久化 | **PASS** | 真实搜索「青岛」→ 候选「青岛 山东 · 中国 36.49°N · 120.99°E」→ 切换后 header 显示青岛、selectedIndex 重置 0、真实加载；真实定位（Puppeteer 授权 CDP，上海坐标）→「当前位置」dashboard；拒绝提示实测「定位权限被拒绝，请在浏览器设置中允许定位后重试」；收藏/刷新持久化有集成测试 + T-005 冒烟 |
| AC-08 响应式体验 | **PASS** | 真实 Chrome 375 / 768 / 1024 / 1280px：`scrollWidth === clientWidth`、无页面横向溢出、无越界元素、daily 区无文字裁切；T-008 新增 UV/日照列在四档宽度可见 |
| AC-09 工程门禁 | **PASS** | 见 §1，三条命令 0 报错通过 |

### 3.2 四档宽度实测（Puppeteer，真实 Chrome）

| 视口 | scrollWidth / clientWidth | 页面横向溢出 | 越界元素 | daily 行数 | 含 UV | 含日出–日落 | daily 裁切 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1280×900 | 1280 / 1280 | 否 | 0 | 7 | 是 | 是 | 0 |
| 1024×768 | 1024 / 1024 | 否 | 0 | 7 | 是 | 是 | 0 |
| 768×1024 | 768 / 768 | 否 | 0 | 7 | 是 | 是 | 0 |
| 375×812（mobile/touch） | 375 / 375 | 否 | 0 | 7 | 是 | 是 | 0 |

> 另用 Chrome DevTools MCP `emulate` 以 375/768/1024/1280 精确 CSS 视口复测：`de.scrollWidth === de.clientWidth`、daily 7 行均含 UV 与日出–日落、无裁切（细节见 `docs/acceptance/browser-metrics.json`）。

### 3.3 交互实测（真实 Chrome，1280×900）

- 逐时点击：点击 15:00 卡片 → `selected-hour-detail` 从 `data-selected-index=0` / `2026-12-18T14:00` 变为 `1` / `2026-12-18T15:00`，详情条文案同步更新。
- 配速档位：点击 `4:30` → `aria-pressed=true`（`pressed: ["4:30"]`）。
- 城市搜索：真实点击 header 城市按钮 → 输入「青岛」→ 真实 Open-Meteo geocoding 返回「青岛 山东 · 中国 36.49°N · 120.99°E」→ 点击 → header「青岛」、dashboard 保留、selectedIndex 0、弹窗关闭。
- 真实定位：授权地理定位（CDP 设置坐标 31.2304, 121.4737）→ 点击定位 → header 城市按钮「选择城市，当前城市：当前位置」、dashboard 加载成功、无错误横幅。
- 定位拒绝：独立 Chrome 实例 `--deny-permission-prompts` → 点击定位 → `locate-error-banner` 文案「定位权限被拒绝，请在浏览器设置中允许定位后重试」，城市保持北京。
- 控制台：`console.error` 1 条（仅 `/favicon.ico` 404，已知 P2-1）；`pageerror` 0；`requestfailed` 0。

### 3.4 截图与数据留档

- `docs/acceptance/desktop-1280-top.png`（1280 顶部：Hero + 最佳窗口 + 建议/AQI 开头）
- `docs/acceptance/desktop-1280-daily.png`（1280 未来 7 日：新增「紫外线 / 日照」列）
- `docs/acceptance/mobile-375-top.png`（375 顶部）
- `docs/acceptance/mobile-375-daily.png`（375 每日预报：UV 与日出–日落可见）
- `docs/acceptance/browser-metrics.json`（四档宽度指标 + 交互 + console 摘要）
- `docs/acceptance/browser-interactions.json`（青岛搜索、真实定位成功/拒绝、console）

## 4. T-009 收尾后真实浏览器补充复验（2026-12-18 15:37）

- **环境**：`npx vite preview --host 127.0.0.1 --port 4173 --strictPort`（生产构建产物 `dist/`）+ 真实 Open-Meteo 接口。
- **实测结果**（详见更新后的 `docs/acceptance/browser-metrics.json` 与 `browser-interactions.json`）：
  1. 首屏 dashboard 耗时 **2557 ms**（≤ 3s 目标）；**`consoleErrors: 0`、`pageErrors: 0`、`failedRequests: 0`**（`/favicon.ico` 404 已彻底消除）。
  2. 顶栏图标按钮（定位/收藏/刷新）均为 **44×44px**；Hero `factor-details` 直接展示主要扣分中文说明（含「轻度敏感」）；穿衣提示显示「出门前 5 分钟感到微凉属正常」；风向显示 `西风 · 278° · 阵风 20 km/h`。
  3. 收藏切换 + `location.reload()` 刷新持久化 + 取消收藏清理闭环实测通过；青岛搜索 3 项结果 + Escape 关闭弹窗通过；逐时点击 `0 -> 1` 与 `aria-live="polite"` 验证通过；`4:30` 配速切换通过。
  4. `1280×900`、`1024×900`、`768×900`、`375×812` 四视口均无横向溢出，7 日预报全部展示 UV 与日出–日落。
- **说明**：真实屏幕阅读器语音播报未人工验证，aria 属性与焦点陷阱已由单元测试 + 集成测试 + DOM 检查覆盖。

**最终验收签署**：`RunCast Lead / DSH` & `Original Architect (Antigravity / Gemini)` — 2026-12-18
