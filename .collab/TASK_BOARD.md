# RunCast — 任务看板与依赖 DAG（TASK_BOARD）

> **认领规则**：动代码前将对应任务改为 `IN_PROGRESS` 并填上 `Owner (Agent / Model)` 与 `Updated`；严禁修改其他 `IN_PROGRESS` 任务的独占文件。

---

## 依赖拓扑（Wave DAG）

```text
[T-001 工程基座与公共契约]
       │
       ├──► [T-002 数据与 Open-Meteo 服务层]   (Wave 1 并行 A)
       ├──► [T-003 跑步智能算法引擎]            (Wave 1 并行 B)
       └──► [T-004 纯展示 UI 组件库]            (Wave 1 并行 C)
                      │
                      ▼
            [T-005 应用组装与状态 Hooks]        (Wave 2 集成)
                      │
                      ▼
             [T-006 集成测试与边界打磨]        (Wave 3 QA)
                      │
                      ▼
             [T-007 独立模型规范审查]          (Wave 3 Review，只读)
```

---

## 状态总表

| ID | 任务名 | Wave | 状态 | 依赖 | Owner (`Agent / Model`) | Updated |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T-001` | 工程脚手架、公共类型与常量工具 | Wave 0 | `DONE` | 无 | `DSH subagent / deepseek-official/deepseek-flash` | `2026-12-18 13:47` |
| `T-002` | Open-Meteo 服务层、缓存与本地存储 | Wave 1 | `DONE` | `T-001` | `DSH subagent / deepseek-official/deepseek-flash` | `2026-12-18 13:54` |
| `T-003` | 跑步智能算法引擎与全量单测 | Wave 1 | `DONE` | `T-001` | `DSH subagent / deepseek-official/deepseek-flash` | `2026-12-18 13:58` |
| `T-004` | 跑者天气 UI 组件库（纯展示） | Wave 1 | `DONE` | `T-001` | `DSH subagent / deepseek-official/deepseek-flash` | `2026-12-18 14:03` |
| `T-005` | Hooks 编排与主应用总装 | Wave 2 | `DONE` | `T-002, T-003, T-004` | `DSH subagent / deepseek-official/deepseek-flash` | `2026-12-18 14:15` |
| `T-006` | 集成测试、响应式与边界场景打磨 | Wave 3 | `DONE` | `T-005` | `DSH subagent / deepseek-official/deepseek-flash` | `2026-12-18 14:29` |
| `T-007` | 独立模型 Code Review & Spec 合规审计 | Wave 3 | `DONE` | `T-006` | `DSH subagent / magpie-anthropic/rohaus/loki-bridge/anthropic/claude-sonnet-5.5` | `2026-12-18 14:50` |
| `T-008` | 返修：PRD F6 每日摘要补「最大 UV、日出日落」（P1-1） | Wave 4 | `DONE` | `T-007` | `DSH subagent / deepseek-official/deepseek-flash` | `2026-12-18 14:52` |
| `T-009` | 完整收尾：P2 打包（T-007 7 条 + 原架构师复审 6 条）与契约/日志对齐 | Wave 4 | `DONE` | `T-007, T-008` | `Original Architect (Antigravity / Gemini)` | `2026-12-18 15:39` |

> 状态枚举：`READY`（前置满足可认领）｜`IN_PROGRESS`（已锁定开发中）｜`DONE`（已完成并通过门禁）｜`BLOCKED`（前置未完或遇阻塞）

---

## 任务详细说明与独占文件边界

### `T-001`：工程脚手架、公共类型与常量工具
- **Depends On**：无
- **Owned Files（独占文件范围）**：
  - `package.json`, `package-lock.json`, `index.html`, `tsconfig.json`, `tsconfig.app.json`（若采用 references 结构）, `tsconfig.node.json`, `src/vite-env.d.ts`
  - `vite.config.ts`, `vitest.config.ts`, `tailwind.config.js`, `postcss.config.js`
  - `src/test/setup.ts`
  - `src/types/city.ts`, `src/types/weather.ts`, `src/types/running.ts`, `src/types/index.ts`
  - `src/constants/cities.ts`, `src/constants/wmoCodes.ts`, `src/constants/index.ts`
  - `src/utils/format.ts`, `src/utils/__tests__/format.test.ts`
  - 最小可构建占位入口：`src/main.tsx`, `src/App.tsx`, `src/index.css`（后续由 `T-005` 接管完善）
- **核心任务**：
  1. 初始化 Vite 5.x + React 18.x + TypeScript 5.9.x (`strict: true`) + Tailwind CSS 3.x + `lucide-react` + Vitest 3.x + React Testing Library + jsdom，并完成 `npm install`；主版本按 ADR-009 锁定，提交 `package-lock.json`，不得装 React 19 / Tailwind 4 / Vitest 5。`@testing-library/jest-dom` 锁 `^6.x`（8.x 要求 Vitest >=5，实测会 ERESOLVE）。
  2. 在 `tsconfig.json`、`vite.config.ts`、`vitest.config.ts` 配置 `@/* -> src/*`；`package.json` 的 `typecheck` 用 `tsc -b --noEmit`（见 SPEC 第 1 节 / ADR-009）。
  3. 配置 Vitest：`environment: 'jsdom'`、`globals: true`、`setupFiles: ['./src/test/setup.ts']`；`src/test/setup.ts` 导入 `@testing-library/jest-dom/vitest`；tsconfig 配好 `vitest/globals` 与 jest-dom 类型（ADR-009）。
  4. 严格按 `docs/SPEC.md` 第 3、5.6、5.9、7 节与 ADR-008 实现 `src/types/*`、`src/constants/*`（含 8 座预设城市与完整 WMO 天气码表）和 `src/utils/format.ts`（含 `formatPace`、`adjustPaceRange`、`formatWindDirection`、`extractHHmm` 及单元测试；口径以 SPEC 5.6 为准）。
  5. 做一次 typecheck 探针：临时在 `src/` 写入类型错误，确认 `npm run typecheck` 退出非 0 后撤销，并把结果写入交接（ADR-009）。
- **Definition of Done (DoD)**：
- `npm run typecheck` 0 errors
- `npm run test` 通过（`format.test.ts` 全绿）
- `npm run build` 成功产出 `dist/`
- `npm ls react react-dom vite tailwindcss typescript vitest` 的实际版本已写入交接；typecheck 探针已验证能拦截类型错误
- 完成后将 `T-002`、`T-003`、`T-004` 状态改为 `READY`

---

### `T-002`：Open-Meteo 服务层、缓存与本地存储
- **Depends On**：`T-001`
- **Owned Files（独占文件范围）**：
  - `src/services/**`
- **核心任务**：
  1. 实现 `src/services/storage.ts`：收藏城市（上限 8）、上次选中城市、天气缓存（TTL 10 分钟）的安全 `localStorage` 读写与异常兜底。
  2. 实现 `src/services/openMeteo.ts`：`fetchWeatherBundle(city, { forceRefresh })`，严格按 `docs/SPEC.md` 4.4 / 4.5（含 AQ `current` 优先与按小时 Map 回退、Forecast null 丢弃/置 0 规则、失败回退缓存不回写）并发调用 Forecast + Air Quality，处理 `current.time` 小时对齐、AQI 独立容错降级、10 秒超时、缓存 TTL。
  3. 实现 `src/services/geocoding.ts`：`searchCities(query)`（trim 后长度 <2 不请求；失败 reject 固定中文 Error）与 `getCurrentPositionCity()`（options、坐标 City 的 id/name/country 与四类错误文案严格按 SPEC 4.5.4）。
  4. 编写完整单元测试（Mock `fetch` 与 `localStorage`），覆盖 SPEC 第 8 节列出的数据层补充项：AQ current/hourly 与部分 null、Forecast null 处理、forceRefresh 失败回退且不回写、损坏缓存忽略、定位错误文案与坐标 City 格式。
- **Definition of Done (DoD)**：
  - 严格满足 `docs/SPEC.md` 第 4、7、8 节契约
  - `npm run typecheck`、`npm run test`、`npm run build` 全绿

---

### `T-003`：跑步智能算法引擎与全量单测
- **Depends On**：`T-001`
- **Owned Files（独占文件范围）**：
  - `src/engine/**`
- **核心任务**：
  1. 实现 `runningScore.ts`（`calculateRunScore`, `evaluateDailyRunScore`, `scoreToGrade`），严格落实 `docs/SPEC.md` 第 5.1/5.2/5.7 节扣分项、5 类安全硬熔断与每日固定映射（ADR-006）。
  2. 实现 `bestWindows.ts`（`findBestRunWindows`, `getDaylightPhase`），按 SPEC 5.3（含候选窗口索引、1 小时退化、窗口摘要 max/avg、同分规则、日期匹配 daily、空集）计算并贪心选出最多 3 个不重叠最佳时段。
  3. 实现 `gearAdvisor.ts`（`recommendGear`）、`hydration.ts`（`recommendHydration`）、`paceImpact.ts`（`calculatePaceImpact` 并 re-export `adjustPaceRange` / `formatPace`）；入参类型按 SPEC 5.4/5.5/5.6。
  4. 实现 `src/engine/index.ts`（`evaluateRunOverview(bundle)` 聚合入口，含 `allWindowsPoor` 空集 true）及高覆盖 Vitest 单测；必须把 SPEC 5.9 的 G1–G4 写成断言（含 factors penalty 与 safetyAlert 原文）。
- **Definition of Done (DoD)**：
  - 所有函数 100% 纯函数，不调用 `fetch` / `localStorage` / `new Date()`
  - 边界测试覆盖理想跑况、5 种熔断场景、AQI 为 `null`、全差窗口、严寒/酷暑穿搭与配速折损
  - `npm run typecheck`、`npm run test`、`npm run build` 全绿

---

### `T-004`：跑者天气 UI 组件库（纯展示）
- **Depends On**：`T-001`
- **Owned Files（独占文件范围）**：
  - `src/components/**`
- **核心任务**：
  1. 严格遵循 `docs/DESIGN.md` 的色板、圆角、排版（`tabular-nums`）与无障碍规范，以及 `docs/SPEC.md` 第 6 节 Props 契约。
  2. 实现 `ui/Skeleton.tsx`、`ui/GradeBadge.tsx`、`ScoreGauge.tsx`（含 SVG 评分环与因子标签）、`BestWindowCard.tsx`、`AdvicePanel.tsx`（单一复合组件：穿衣 + 补水防晒 + 交互式参考配速换算器三段）、`AirQualityCard.tsx`（含缺失降级态）、`WeatherMetricsGrid.tsx`、`HourlyTimeline.tsx`（点击选中与基础信息；**不渲染**选中小时详情条）、`DailyForecast.tsx`、`CityManager.tsx`（顶部导航、收藏芯片栏、搜索弹窗、定位/刷新按钮）。
  3. 仅依赖 `src/types/*`、`src/constants/*`、`src/utils/format.ts` 与 `lucide-react`，严禁直接调用 `services` 或 `engine`。
  4. 按 SPEC 第 6 节 / ADR-008 边界：AdvicePanel 不拆卡；HourlyTimeline Props 不变；CityManager 内做 300ms 防抖（trim 后长度 ≥2 才调 `onSearchCities`）、丢弃过期响应、loading / 无结果 / 失败态（展示 `error.message`）、Escape 关闭与输入框自动聚焦。
- **Definition of Done (DoD)**：
  - 所有导出组件名和 Props 与 `docs/SPEC.md` 第 6 节完全一致
  - 手机（375px）与桌面（1280px）响应式布局无溢出
  - 关键组件具备基础渲染单测或通过 `npm run typecheck` & `npm run build`

---

### `T-005`：Hooks 编排与主应用总装
- **Depends On**：`T-002`, `T-003`, `T-004`
- **Owned Files（独占文件范围）**：
  - `src/hooks/**`, `src/App.tsx`, `src/main.tsx`, `src/index.css`
- **核心任务**：
  1. 实现 `src/hooks/useCities.ts`：管理当前城市、收藏列表（最多 8 个 + `localStorage` 持久化）、城市搜索调用与浏览器定位。
  2. 实现 `src/hooks/useWeatherData.ts`：加载/刷新 `WeatherBundle`，通过 `useMemo` 调用 `evaluateRunOverview(bundle)` 产出 `RunOverview`，管理 loading / error / stale 缓存态与竞态取消。
  3. 组装 `src/App.tsx`：严格按 `docs/DESIGN.md` 布局拼装所有组件（AdvicePanel 单栅格项，右列 AQ + 气象详情），接入安全警示横幅、缓存/AQI 降级横幅、骨架屏、错误重试态与逐时选中交互；在 `HourlyTimeline` 下方自行渲染选中小时详情条（体感、露点、UV、AQI、用 engine 纯函数计算的穿衣/补水/热负荷速览）。
  4. `useCities` 的城市搜索直接透传 `searchCities`（不重复防抖），`onSearchCities` reject 时由 CityManager 展示错误信息；定位失败展示 SPEC 4.5.4 的中文 message。
- **Definition of Done (DoD)**：
  - 真实运行 `npm run dev` 可完整拉取 Open-Meteo 实时数据并正常交互
  - `npm run typecheck`、`npm run test`、`npm run build` 全绿
   - 完成后将 `T-006` 状态改为 `READY`（`T-007` 依赖 `T-006`，保持 `BLOCKED`，由 `T-006` 负责解锁）

---

### `T-006`：集成测试、响应式与边界场景打磨
- **Depends On**：`T-005`
- **Owned Files（独占文件范围）**：
  - `src/__tests__/**`（如发现真实 Bug，可在无冲突时微调对应模块并在交接日志记录）
- **核心任务**：
  1. 编写 `src/__tests__/App.integration.test.tsx`，逐条覆盖 `docs/PRD.md` 的 `AC-01` ~ `AC-09`（首次加载、极端熔断警示、最佳窗口、配速换算交互、AQI 缺失降级、城市搜索/切换/收藏持久化、网络失败重试、响应式结构、工程门禁）。
  2. 检查控制台无 React key 警告、无未捕获 Promise rejection、无无障碍标签缺失。
- **Definition of Done (DoD)**：
  - 所有 AC 均有自动化测试或明确验证证据
  - `npm run typecheck`、`npm run test`、`npm run build` 全绿

---

### `T-007`：独立模型 Code Review & Spec 合规审计（只读）
- **Depends On**：`T-006`（Wave 3 顺序执行；使用**不同于主要编码模型的另一模型**）
- **Owned Files（独占文件范围）**：
  - `.collab/REVIEW_REPORT.md`（只读审查；不得修改任何源码或测试文件）
- **核心任务**：
  1. 对照 `docs/PRD.md`、`docs/SPEC.md`、`docs/DESIGN.md`、`.collab/DECISIONS.md` 逐项审计代码实现。
  2. 检查：算法公式偏差、时区/ISO 字符串隐患、并行模块接口一致性、边界错误处理、安全与性能隐患、无障碍与中文文案细节。
  3. 产出 `.collab/REVIEW_REPORT.md`（按 P0 / P1 / P2 分级，逐条给出文件:行号、证据与期望行为）并给出验收结论（PASS / CHANGES_REQUESTED）。
  4. 发现 P0/P1 时在 `TASK_BOARD.md` 末尾新增 `T-008` 返修项（复现 / 期望 / 涉及文件 / 验收），由 lead 另行派发修复；不在本任务内直接改源码。
- **Definition of Done (DoD)**：
  - 输出结构化 `.collab/REVIEW_REPORT.md`；所有 P0/P1 已关联 T-008 返修项或明确证据
  - 更新 `.collab/PROJECT_STATE.md` 与 `.collab/HANDOFF_LOG.md`（含结论）

---

### `T-008`：返修 P1-1 — 每日预报补「最大 UV、日出日落」（PRD F6）
- **来源**：`.collab/REVIEW_REPORT.md` P1-1。**Depends On**：`T-007`（已 DONE，结论 `CHANGES_REQUESTED`）。
- **复现**：`npm run dev` 打开页面，第四屏「未来 7 日跑步预报」每行只有日期/天气/跑况/降水/风速/温度条；没有该日最大 UV（`DailyWeather.uvIndexMax`）与日出–日落（`sunrise`/`sunset`）。`grep uvIndexMax src --include=*.tsx` 无命中。
- **期望**：
  1. 每行新增「最大 UV」（1 位小数 + 等级文字，沿用 SPEC §5.5 的 低/中等/高/极高 分档，不得只靠颜色）与「日出–日落」（`extractHHmm(sunrise)–extractHHmm(sunset)`，缺失用 `--:--`）。
  2. 桌面（`md:`）保持表格行，新增列后 1024px 不溢出；手机卡片行用 `flex-wrap` 追加一行；`aria-hidden` 表头同步更新；`tabular-nums`；文字最小 `text-xs`。
  3. **Props 不变**（`{ days: DailyRunAssessment[] }`），数据来自既有 `assessment.day`；不改 `src/types/*`、engine、services。
  4. 文档同步（由 lead 负责，不在 Agent 范围）：追加 ADR-013，修订 `docs/DESIGN.md` §3 第四屏列清单（补 UV 与日出日落），消除 PRD F6 与 DESIGN 的口径冲突。
- **涉及文件（Owned Files）**：`src/components/DailyForecast.tsx`、`src/components/__tests__/timeline-daily.test.tsx`（及必要时 `src/components/__tests__/fixtures.ts`）、`src/__tests__/App.integration.test.tsx`（仅增补 daily 区断言）。
- **验收**：
  - `timeline-daily.test.tsx` 新增：`uvIndexMax=9`、`sunrise='2026-12-18T07:32'`、`sunset='2026-12-18T16:52'` 渲染出 `07:32–16:52`、`9` 与「极高」；`uvIndexMax=0`/日出日落缺失的兜底；
  - `App.integration.test.tsx` 的 daily 区断言 7 行都含 UV 与日照文案；
  - 三条门禁全绿（预期 test 文件数不变、用例数增加）；
  - lead 浏览器复测 375px / 768px / 1024px / 1280px `documentElement.scrollWidth === clientWidth`，无文字截断错乱。

### `T-009`：可选 — P2 打包（lead 可延后或拒绝；非阻塞）
- **来源**：`.collab/REVIEW_REPORT.md` P2-1 / P2-2 / P2-3 / P2-4 / P2-5 / P2-6。**Depends On**：`T-007`；建议在 `T-008` 合入后再派，避免同时改 `components/**` 冲突。
- **候选项（lead 逐条取舍）**：
  1. P2-1：`index.html` 加内联 SVG `<link rel="icon">` 消除 `/favicon.ico` 404（`index.html` 原归 T-001，需 lead 授权）。
  2. P2-2：`src/App.tsx` 选中小时改存 `selectedTime`（`hour.time`）+ cityId，未命中回退 0；补 A→B→A 与“刷新后起点前进”测试。
  3. P2-3：`src/engine/bestWindows.ts` 跳过非连续小时的 2 小时候选（`h[i+1].time !== addOneHourIso(h[i].time)`）+ 单测。
  4. P2-4：`WeatherMetricsGrid` 风向补角度（如 `北风 · 352°`）+ 断言。
  5. P2-5：Hero 因子区可见化前 1–2 项 `detail`；统一 AQI 101–150 命名（轻度敏感）。
  6. P2-6：CityManager 焦点陷阱 / `isWeatherCacheFresh` 增 `age >= 0` / 触控面积 44px / 详情条 `aria-live` 等。
- **验收**：对被采纳的每一项补单测/断言；三条门禁全绿；不得改 `package*.json`、不新增依赖。

> **原架构师完整收尾（2026-12-18 15:39，ADR-014）**：经用户确认，已完成 `T-009`（T-007 全部 7 条 P2 + `.collab/ARCHITECT_REVIEW.md` 新发现的 6 条 P2，共 13 条全部关闭），`npm run typecheck` / `npm run test`（**18 files / 528 tests passed**）/ `npm run build` 全绿，真实浏览器四视口复验 0 报错且收藏刷新持久化实测通过。`T-001 ~ T-009` 全部 `DONE`。
