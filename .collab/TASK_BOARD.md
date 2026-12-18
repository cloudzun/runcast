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
                      ├──► [T-006 集成测试与边界打磨]  (Wave 3 QA)
                      └──► [T-007 跨模型规范审查]      (Wave 3 Review)
```

---

## 状态总表

| ID | 任务名 | Wave | 状态 | 依赖 | Owner (`Agent / Model`) | Updated |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T-001` | 工程脚手架、公共类型与常量工具 | Wave 0 | `READY` | 无 | `-` | `2026-12-18 13:25` |
| `T-002` | Open-Meteo 服务层、缓存与本地存储 | Wave 1 | `BLOCKED` | `T-001` | `-` | `2026-12-18 13:25` |
| `T-003` | 跑步智能算法引擎与全量单测 | Wave 1 | `BLOCKED` | `T-001` | `-` | `2026-12-18 13:25` |
| `T-004` | 跑者天气 UI 组件库（纯展示） | Wave 1 | `BLOCKED` | `T-001` | `-` | `2026-12-18 13:25` |
| `T-005` | Hooks 编排与主应用总装 | Wave 2 | `BLOCKED` | `T-002, T-003, T-004` | `-` | `2026-12-18 13:25` |
| `T-006` | 集成测试、响应式与边界场景打磨 | Wave 3 | `BLOCKED` | `T-005` | `-` | `2026-12-18 13:25` |
| `T-007` | 独立模型 Code Review & Spec 合规审计 | Wave 3 | `BLOCKED` | `T-005` | `-` | `2026-12-18 13:25` |

> 状态枚举：`READY`（前置满足可认领）｜`IN_PROGRESS`（已锁定开发中）｜`DONE`（已完成并通过门禁）｜`BLOCKED`（前置未完或遇阻塞）

---

## 任务详细说明与独占文件边界

### `T-001`：工程脚手架、公共类型与常量工具
- **Depends On**：无
- **Owned Files（独占文件范围）**：
  - `package.json`, `package-lock.json`, `index.html`, `tsconfig.json`, `tsconfig.node.json`
  - `vite.config.ts`, `vitest.config.ts`, `tailwind.config.js`, `postcss.config.js`
  - `src/test/setup.ts`
  - `src/types/city.ts`, `src/types/weather.ts`, `src/types/running.ts`, `src/types/index.ts`
  - `src/constants/cities.ts`, `src/constants/wmoCodes.ts`, `src/constants/index.ts`
  - `src/utils/format.ts`, `src/utils/__tests__/format.test.ts`
  - 最小可构建占位入口：`src/main.tsx`, `src/App.tsx`, `src/index.css`（后续由 `T-005` 接管完善）
- **核心任务**：
  1. 初始化 Vite + React 18 + TypeScript (`strict: true`) + Tailwind CSS v3 + `lucide-react` + Vitest + React Testing Library + jsdom，并完成 `npm install`。
  2. 在 `tsconfig.json`、`vite.config.ts`、`vitest.config.ts` 配置 `@/* -> src/*`。
  3. 严格按 `docs/SPEC.md` 第 3、7 节实现 `src/types/*`、`src/constants/*`（含 8 座预设城市与完整 WMO 天气码表）和 `src/utils/format.ts`（含 `formatPace`、`adjustPaceRange`、`formatWindDirection`、`extractHHmm` 及单元测试）。
- **Definition of Done (DoD)**：
  - `npm run typecheck` 0 errors
  - `npm run test` 通过（`format.test.ts` 全绿）
  - `npm run build` 成功产出 `dist/`
  - 完成后将 `T-002`、`T-003`、`T-004` 状态改为 `READY`

---

### `T-002`：Open-Meteo 服务层、缓存与本地存储
- **Depends On**：`T-001`
- **Owned Files（独占文件范围）**：
  - `src/services/**`
- **核心任务**：
  1. 实现 `src/services/storage.ts`：收藏城市（上限 8）、上次选中城市、天气缓存（TTL 10 分钟）的安全 `localStorage` 读写与异常兜底。
  2. 实现 `src/services/openMeteo.ts`：`fetchWeatherBundle(city, { forceRefresh })`，严格按 `docs/SPEC.md` 第 4 节并发调用 Forecast + Air Quality，处理 `current.time` 小时对齐、AQI 独立容错降级、10 秒超时、过期缓存降级回退。
  3. 实现 `src/services/geocoding.ts`：`searchCities(query)`（长度 <2 不请求）与 `getCurrentPositionCity()`（封装 `navigator.geolocation` 返回坐标城市）。
  4. 编写完整单元测试（Mock `fetch` 与 `localStorage`）。
- **Definition of Done (DoD)**：
  - 严格满足 `docs/SPEC.md` 第 4、7、8 节契约
  - `npm run typecheck`、`npm run test`、`npm run build` 全绿

---

### `T-003`：跑步智能算法引擎与全量单测
- **Depends On**：`T-001`
- **Owned Files（独占文件范围）**：
  - `src/engine/**`
- **核心任务**：
  1. 实现 `runningScore.ts`（`calculateRunScore`, `evaluateDailyRunScore`, `scoreToGrade`），严格落实 `docs/SPEC.md` 第 5.1/5.2/5.7 节扣分项与 5 类安全硬熔断。
  2. 实现 `bestWindows.ts`（`findBestRunWindows`, `getDaylightPhase`），计算 2 小时滑动窗口并贪心选出最多 3 个不重叠最佳时段。
  3. 实现 `gearAdvisor.ts`（`recommendGear`）、`hydration.ts`（`recommendHydration`）、`paceImpact.ts`（`calculatePaceImpact` 并 re-export `adjustPaceRange` / `formatPace`）。
  4. 实现 `src/engine/index.ts`（`evaluateRunOverview(bundle)` 聚合入口）及高覆盖 Vitest 单测。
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
  2. 实现 `ui/Skeleton.tsx`、`ui/GradeBadge.tsx`、`ScoreGauge.tsx`（含 SVG 评分环与因子标签）、`BestWindowCard.tsx`、`AdvicePanel.tsx`（含穿衣 + 补水防晒 + 交互式参考配速换算器）、`AirQualityCard.tsx`（含缺失降级态）、`WeatherMetricsGrid.tsx`、`HourlyTimeline.tsx`（含点击选中某小时展开详情）、`DailyForecast.tsx`、`CityManager.tsx`（含顶部导航、收藏芯片栏、搜索弹窗、定位/刷新按钮）。
  3. 仅依赖 `src/types/*`、`src/constants/*`、`src/utils/format.ts` 与 `lucide-react`，严禁直接调用 `services` 或 `engine`。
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
  3. 组装 `src/App.tsx`：严格按 `docs/DESIGN.md` 布局拼装所有组件，接入安全警示横幅、缓存/AQI 降级横幅、骨架屏、错误重试态与逐时选中交互。
- **Definition of Done (DoD)**：
  - 真实运行 `npm run dev` 可完整拉取 Open-Meteo 实时数据并正常交互
  - `npm run typecheck`、`npm run test`、`npm run build` 全绿
  - 完成后将 `T-006`、`T-007` 状态改为 `READY`

---

### `T-006`：集成测试、响应式与边界场景打磨
- **Depends On**：`T-005`
- **Owned Files（独占文件范围）**：
  - `src/__tests__/**`（如发现真实 Bug，可在无冲突时微调对应模块并在交接日志记录）
- **核心任务**：
  1. 编写 `src/__tests__/App.integration.test.tsx`，逐条覆盖 `docs/PRD.md` 的 `AC-01` ~ `AC-08`（首次加载、极端熔断警示、最佳窗口、配速换算交互、AQI 缺失降级、城市搜索/切换/收藏持久化、网络失败重试）。
  2. 检查控制台无 React key 警告、无未捕获 Promise rejection、无无障碍标签缺失。
- **Definition of Done (DoD)**：
  - 所有 AC 均有自动化测试或明确验证证据
  - `npm run typecheck`、`npm run test`、`npm run build` 全绿

---

### `T-007`：独立模型 Code Review & Spec 合规审计
- **Depends On**：`T-005`（推荐在 `T-006` 之后或并行进行，优先使用**不同于主要编码模型的另一模型**）
- **Owned Files（独占文件范围）**：
  - `.collab/REVIEW_REPORT.md`（只读审查为主；若发现 P0/P1 缺陷可直接修复或开出 `T-008` 返修单）
- **核心任务**：
  1. 对照 `docs/PRD.md`、`docs/SPEC.md`、`docs/DESIGN.md` 逐项审计代码实现。
  2. 检查：算法公式偏差、时区/ISO 字符串隐患、并行模块接口一致性、边界错误处理、安全与性能隐患、无障碍与中文文案细节。
  3. 产出 `.collab/REVIEW_REPORT.md`（按 P0 / P1 / P2 分级）并给出验收结论（PASS / CHANGES_REQUESTED）。
- **Definition of Done (DoD)**：
  - 输出结构化 `.collab/REVIEW_REPORT.md`
  - 更新 `.collab/PROJECT_STATE.md` 与 `.collab/HANDOFF_LOG.md`
