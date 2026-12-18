# RunCast — Lead 最终验收记录（ACCEPTANCE）

- **验收时间**：2026-12-18 14:53 ~ 14:56（Asia/Shanghai）
- **验收人**：`RunCast Lead / DSH`
- **最终代码基线**：`main @ 6fde5db`（T-008 合并；之后仅文档/验收记录提交）
- **结论**：**PASS（可交付 MVP）** — T-007 的 1 条 P1 已由 T-008 修复并经 lead 复核；0 条 P0；7 条 P2 不阻塞，已记录并由 T-009（可选，暂缓）跟踪。

---

## 1. 工程门禁（main，最终代码）

| 命令 | 结果 |
| :--- | :--- |
| `npm run typecheck`（`tsc -b --noEmit`） | **PASS**，0 errors，退出码 0 |
| `npm run test`（`vitest run`） | **PASS**，**17 files / 517 tests passed**（T-008 后：505 + daily 12） |
| `npm run build`（`tsc -b && vite build`） | **PASS**，2276 modules；`dist/index.html` 0.53 kB、`dist/assets/index-CXk-SJAq.css` 28.77 kB、`dist/assets/index-CME06Ilc.js` 258.30 kB |

> 三条命令在 T-008 worktree 与合并后的 main 上均由 lead 实际复跑；`.collab/` 与文档后续提交不改代码。最终验收文档提交后再复跑一次，结果记入 HANDOFF_LOG。

## 2. 独立审查结论处置

| 项 | 状态 | 说明 |
| :--- | :--- | :--- |
| T-007 独立审查（`claude-sonnet-5.5`，只读） | 已完成并入 main（`3002165`） | 结论 `CHANGES_REQUESTED`：P0=0、P1=1、P2=7；完整 `.collab/REVIEW_REPORT.md` |
| P1-1 PRD F6 每日摘要缺「最大 UV、日出日落」 | **已修复** | T-008（`8f9f4f4` + `17aca21`，merge `6fde5db`）：`DailyForecast` 每行新增最大 UV（数值 + 低/中等/高/极高文字）与日出–日落（`07:30–16:51`，en dash）；桌面/移动均可见；Props/类型/engine/services 未改；新增 12 条断言，517 tests 全绿 |
| P2 ×7（favicon 404、选中小时索引语义、空洞窗口、风向角度、因子触屏详情/AQI 命名、a11y/缓存健壮性、测试局限） | **未处置（非阻塞）** | 详见 `.collab/REVIEW_REPORT.md` P2-1 ~ P2-7；lead 决定本次不派发 `T-009` 可选 P2 打包（保持 `READY` 作为 backlog） |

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

## 4. 未纳入本次交付 / 已知非阻塞

1. T-009 可选 P2 打包未派发（7 条 P2 见 REVIEW_REPORT）：favicon 404、选中小时按时间保存、丢弃中间小时窗口空洞、风向角度展示、因子详情触屏可见与 AQI 命名统一、弹窗焦点陷阱/触控面积/缓存时钟回拨等、端到端接缝测试。全部非阻塞。
2. README 状态与最终 HANDOFF 已由 lead 收尾更新（见同提交）。
3. 真实屏幕阅读器实际播报未人工验证；aria 属性经 T-007 代码审阅与集成断言。

**最终验收签署**：`RunCast Lead / DSH` — 2026-12-18
