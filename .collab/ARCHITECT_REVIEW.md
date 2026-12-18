# RunCast 原架构师独立复审报告

> **审查结论：`通过`**（MVP 交付忠于原始产品意图与修订后契约；无 P0、无未关闭 P1；发现 6 条新 P2 级优化/一致性建议，与 T-007 遗留的 7 条 P2 一并归入非阻塞 backlog，建议后续迭代吸收。）

---

## 审查元数据

| 字段 | 内容 |
|---|---|
| 审查角色 | RunCast 原始架构作者（Phase 0 `PRD.md` / `SPEC.md` / `DESIGN.md` 作者） |
| 审查模式 | 只读独立复审（仅新建本报告，未修改任何源码、测试、docs 或既有 `.collab` 文件，未提交 git） |
| 审查基线 | `main @ 60be651`（最终功能代码基线 `6fde5db`；Phase 0 原始基线 `3415490`） |
| 审查日期 | 2026-12-18 |
| 实跑门禁结果 | `npm run typecheck` 通过（0 errors）；`npm run test` 通过（17 文件 / 517 用例，7.91s）；`npm run build` 通过（`dist/assets/index-CME06Ilc.js` 258.30 kB / CSS 28.77 kB，2.87s） |

---

## 核心结论速答

| 关键问题 | 明确结论 |
|---|---|
| **总体结论** | **`通过`**（P0 = 0，开放 P1 = 0，新发现 P2 = 6；原产品定位、跑步科学模型、交互边界与真实浏览器交付质量均达标） |
| **ADR-006 ~ ADR-013 处置** | **全部 8 条均接受**（无一条削弱核心产品意图或验收基线）；其中 **ADR-006** 与 **ADR-007** 各有 1–2 处细微规格边角/措辞冲突，建议作为非阻塞契约修订备忘后续微调，不影响当前通过结论 |
| **T-007 P1-1 是否确认关闭** | **确认完全关闭**（`DailyForecast.tsx`、`SPEC §6`、`DESIGN §3`、+12 条单元/集成测试、真实浏览器 `browser-metrics.json` 与桌面/移动双截图均交叉证实） |
| **T-007 的 7 条 P2 是否有应升级为 P1 的** | **没有**（最接近边界的是 P2-4 风向角度展示与 P2-5 触屏查看 `detail`，但在 MVP 下均不阻断核心跑者决策与 AC-01~AC-09 闭环，维持 P2 合理） |
| **T-009（P2 backlog）是否需要在验收前完成** | **不需要**。当前状态满足 MVP 验收；建议将本报告新发现的 **AR-P2-1（穿衣文案语义反转）** 与 **AR-P2-2（UV 4 档/5 档口径不一致）** 并入 `T-009` 一并收敛 |
| **对原 PRD / SPEC 是否还有必须补的契约** | **无阻断验收的“必须补”项**；有 **4 项非阻塞契约增补建议**（见文末第 7 节，仅记录建议，未改源文件） |

---

## 1. 契约修订审计（ADR-006 ~ ADR-013）

通过 `git diff 3415490..HEAD -- docs/PRD.md docs/SPEC.md docs/DESIGN.md` 与 `.collab/DECISIONS.md` 逐条比对 Phase 0 原貌与最终契约：

| ADR | 主题 | 必要性 | 是否忠于原意图 | 是否削弱验收 | 审查意见 |
|---|---|---|---|---|---|
| **ADR-006** | 评分确定性、每日评分映射、窗口聚合与黄金用例 G1–G4 | **高**（Phase 0 的 `SPEC 5.7` 与 `5.3` 存在未定边界） | **是**（完整保留 6 维扣分模型与 5 项安全熔断上限） | **否**（反向增强了可测试性） | **接受（含 2 条非阻塞 SPEC 细化建议）** |
| **ADR-007** | 数据映射、空值/异常响应语义、缓存不回写、定位无逆地理编码 | **高**（实测 Open-Meteo 13:15 vs 13:00 对齐与无逆地理解析均属真实接口约束） | **是**（保护了零 Key 免费 API 与离线容错体验） | **否** | **接受（含 1 处 SPEC 4.4.2 vs 4.5.2 措辞对齐建议）** |
| **ADR-008** | UI 边界、选中小时详情归属 `App`、`format.ts` 精确规则 | **高**（消除了 Phase 0 `DESIGN` 与 `SPEC §6` 的架构不一致） | **是**（严格保持 `components/` 纯渲染、不依赖 `engine/`） | **否** | **接受** |
| **ADR-009** | 依赖主版本锁定与 `tsc -b --noEmit` 探针 | **高**（发现 solution-style `tsconfig.json` 下裸 `tsc --noEmit` 空跑的真实隐患） | **是** | **否**（反向加固了类型门禁） | **接受** |
| **ADR-010** | Git 基线、每任务独立 worktree、lead 串行合闸、只读 T-007 与派发日志 | **高**（将 Phase 0 协作协议落地为可审计工程流程） | **是** | **否** | **接受** |
| **ADR-011** | PRD / DESIGN / SPEC 措辞与验收口径对齐 | **中-高**（统一光线标签、`gradeLabel`、点击交互与测试分层） | **是** | **否**（见下方专项说明） | **接受** |
| **ADR-012** | 将 worktree 移出仓库目录至 `D:\github\runcast-wt\t-00x` | **高**（修复 Vitest 递归扫描 worktree 导致重复跑测试的问题） | **是** | **否** | **接受** |
| **ADR-013** | 恢复 PRD F6 每日最大 UV 与日出日落时间，并同步 DESIGN §3 / SPEC §6 | **高**（独立审查 T-007 捕获了早先设计缩水，lead 选择忠于原 PRD 而非降标） | **是**（高度尊重原 PRD 契约） | **否**（修复了削弱） | **接受** |

### 重点 ADR 深度点评

1. **ADR-006（评分与窗口契约）**
   - **亮点**：把每日代表值明确为 `(apparentTempMax + apparentTempMin) / 2`、降水代码 + 降水量映射、风速最大阵风/风速映射、忽略湿度/AQI/UV；把窗口聚合规则（`min` 评分、`max` 降水概率与 AQI、均值温度/体感/风速）、固定 5 档光线标签及去重规则、G1–G4 黄金用例全部写成确定性公式，彻底消除了跨模型并行开发时最容易出现的“各算各的”分歧。
   - **发现的规格边角（非阻塞）**：
     - `SPEC 5.3` 按相邻数组下标 `(i, i+1)` 组合成 2 小时窗口；当 ADR-007 丢弃中间缺失小时（如缺失 `04:00`、`05:00`）时，相邻下标会拼出 `03:00–07:00` 的跨 4 小时“伪 2 小时窗口”（与 T-007 P2-3 一致）。
     - `SPEC 5.3` 写死 `09:30` 为 `morning` / `daytime` 分界；在高纬度冬季（`sunrise >= 10:00`）时，`morningStart = sunrise - 30min >= 09:30`，`morning` 区间消失且 `09:30` 日出前会被归类为 `daytime`（见 AR-P2-4）。
2. **ADR-007（数据与容错契约）**
   - **亮点**：`13:15` 截断到 `13:00` 匹配空气质量、空气质量失败不阻塞主视图、stale 缓存回退且**不回写 `fetchedAt`**（防止把陈旧数据“洗白”成新鲜缓存）、`geolocation` 缺失逆地理编码时明确用「当前位置 (lat, lon)」，均非常务实且正确。
   - **发现的 SPEC 内部措辞冲突（非阻塞）**：`docs/SPEC.md` 第 4.4.2 节规定找不到当前整点时“按顺序回退到第一个 `>= currentHour` 或 `hourly[0]`”，而 ADR-007 新增的第 4.5.2 节却写“找不到可对齐的当前小时，则视为 Forecast 响应无效”。实际实现（`src/services/openMeteo.ts:314-319`）采用了 4.4.2 的 `hourly[0]` 兜底，导致第 319 行成为不可达死代码。建议后续将 4.5.2 措辞与 4.4.2 对齐（见 AR-P2-3）。
3. **ADR-008（UI 边界与 `format.ts`）**
   - **亮点**：Phase 0 原文里 `DESIGN.md` 把 `AdvicePanel` 写成左右两卡并把选中小时详情放在 `HourlyTimeline` 内，而 `SPEC §6` 定义为单 `AdvicePanel` + 轻 props `HourlyTimeline`。ADR-008 在不破坏 `components/` 零业务逻辑耦合的前提下，将 `SelectedHourDetail` 上移到 `App.tsx`，统一了组件接口，属于高质量的架构收敛。
4. **ADR-011（验收口径澄清是否构成“削弱验收”？）**
   - 经逐项核查：**不构成削弱**。
     - `AC-01` 将“3 秒内”界定为真实网络人工/浏览器实测目标、自动化测试改测结构与加载态是工程上正确的做法；且最终验收在真实 Chrome + 真实 Open-Meteo 网络下实测 `timeToDashboardMs = 2215 ms`（严格 ≤ 3000 ms）。
     - `AC-07` 自动化用 mock geolocation 测完整权限分支 + 真实 Chrome 用 CDP `grantPermissions` 与 `--deny-permission-prompts` 双向实测，证据扎实。
     - 点击替代 hover 展开详情对移动端与键盘可访问性反而更友好。
5. **ADR-013（PRD F6 每日 UV + 日出日落恢复）**
   - 在 T-007 检出“PRD F6 要求每日 UV 与日出日落，但 DESIGN §3 / SPEC §6 漏列导致未渲染”时，项目团队没有通过修改 PRD 来降标，而是通过 ADR-013 补齐 DESIGN / SPEC 并派发 T-008 修复实现，完全符合原架构治理原则。

---

## 2. 实现符合度审计（代码抽查 + 手算验真 + 门禁实跑）

### 2.1 本地工程门禁实跑结果（`main @ 60be651`）

| 命令 | 退出码 | 实测输出摘要 | 结论 |
|---|---|---|---|
| `npm run typecheck` (`tsc -b --noEmit`) | `0` | 0 errors | **PASS** |
| `npm run test` (`vitest run`) | `0` | **17 passed (17)**，**517 passed (517)**，耗时 `7.91s` | **PASS** |
| `npm run build` (`tsc -b && vite build`) | `0` | `2276 modules transformed`，`dist/index.html` 0.53 kB，`dist/assets/index-CXk-SJAq.css` 28.77 kB，`dist/assets/index-CME06Ilc.js` 258.30 kB，耗时 `2.87s` | **PASS** |

### 2.2 黄金用例 G1–G4 独立手算 vs 实现对照

抽查 `src/engine/runningScore.ts`（第 38–495 行）与 `src/engine/__tests__/runningScore.test.ts`（第 69–202 行）：

| 用例 | 关键输入 | 架构师手算推导 | 代码 / 测试实测 | 结论 |
|---|---|---|---|---|
| **G1（理想条件）** | 体感 14°C、露点 10°C、降水 0/0%、风 8/阵风 12、AQI 35、UV 2、白天 | 6 维扣分均为 0；无安全熔断 → `score = 100`，`excellent` / `极佳`，`safetyCap = null` | `score = 100`，`excellent`，`safetyCap = null`，全 0 扣分 | **完全一致** |
| **G2（湿热 + 阵雨 + 轻度污染）** | 体感 26°C、露点 16°C、降水 0/45%、风 20/阵风 24、AQI 80、UV 7、白天 | `thermal(26) = 9 + round(4×3) = 21`；`humidity(16) = round(3×1.6) = 5`；`precip(prob=45) = 8`；`wind(max(20, 24×0.75=18)=20) = 6`；`aqi(80) = 8`；`uv(7,day) = 5`；总扣 `53` → `score = 47`，`poor` / `较差` | `score = 47`，`poor`，各维度扣分逐一匹配（21/5/8/6/8/5） | **完全一致** |
| **G3（严寒熔断）** | 体感 -19°C、露点 -22°C、降水 0/0%、风 10/阵风 14、AQI 25、UV 1、白天 | `thermal(-19) = 32 + min(28, round(14×3.5)) = 60`；其余扣 0；原分 `40`；触发 `extremeCold (<= -18°C)` 上限 `28` → `score = 28`，`danger` / `不宜户外` | `score = 28`，`danger`，`safetyCap.code = 'extremeCold'`，`capScore = 28` | **完全一致** |
| **G4（每日小雨预报）** | `apparentMax=30 / apparentMin=18`，WMO `61`，降水 `4.2 mm`，风 `20 km/h` | 代表体感 `(30+18)/2 = 24` → `thermal = 9 + round(2×3) = 15`；降水 `code=61` 且 `4.2 >= 1.5` → `28`；风 `20` → `6`；无湿度/AQI/UV；总扣 `49` → `score = 51`，`poor` / `较差` | `score = 51`，`poor`，`gradeLabel = '较差'` | **完全一致** |

### 2.3 分层架构与关键模块已验证项

- **`src/engine/`（纯计算引擎）**：
  - 全部 6 个模块（`runningScore.ts`、`bestWindows.ts`、`gearAdvisor.ts`、`hydration.ts`、`paceImpact.ts`、`index.ts`）保持 100% 纯函数，无 `fetch`、`localStorage`、`new Date()` 副作用。
  - 5 项安全熔断上限（雷暴 `20` / 严重污染 `22` / 极端高温 `25` / 大风 `25` / 极端严寒 `28`）数值、触发阈值与中文警示文案与 `SPEC 5.2.3` 逐字一致。
  - `bestWindows.ts` 手写了含闰年规则的 `addOneHourIso` 字符串运算，完全规避了浏览器本地时区偏移陷阱；窗口重叠去重与 `allWindowsPoor` 判定逻辑正确。
  - `paceImpact.ts`（基准配速区间与热/风/露点影响）、`hydration.ts`（含紫外线与湿热补水提示）公式准确。
  - **检出 1 处文案语义反转**：`src/engine/gearAdvisor.ts:67` 将原 PRD「开跑 10 分钟后身体升温，出门前 5 分钟微凉属正常（少穿/按升温后穿）」误写成了「出门时可比体感温度**多穿一层**」（详见 **AR-P2-1**）。
- **`src/services/`（外部服务与存储）**：
  - `openMeteo.ts` 精确匹配 Forecast + Air Quality 请求参数，`Promise.allSettled` 并行请求，单请求独立 10 秒 `AbortController` 超时，AQI 缺失平滑降级不阻塞主界面，Forecast 失败时回退过期缓存且不写回 `fetchedAt`。
  - `geocoding.ts` 防抖/参数规范、空查询返回空数组、`getCurrentLocation` 4 种错误中文提示与 `SPEC 4.2` 完全一致。
  - `storage.ts` 安全包装 `localStorage` 读写、配额/JSON 异常容错、城市数量上限与缓存 TTL 判定均清晰可靠。
- **`src/hooks/` 与 `src/App.tsx`（编排边界）**：
  - 架构依赖方向严格：`src/components/*` 零导入 `src/services/*` 与 `src/engine/*`；`SelectedHourDetail` 归属 `App.tsx`（符合 ADR-008）。
  - `useWeatherData.ts` 用递增请求序号 `requestSeqRef` 防止快速切换城市时的竞态覆盖；横幅优先级（离线陈旧数据 / AQI 缺失 / 定位提示）清晰。
  - 检出 1 处代码意图清晰度隐患：`useWeatherData.ts:137` 在 `useEffect` 内调用 `request(true)`，依赖第 105 行 `hasCurrentData && forceRefresh` 隐式不穿透缓存（详见 **AR-P2-5**）。
- **`src/components/` 与 `src/utils/format.ts`（展示与无障碍）**：
  - `ScoreGauge` SVG 语义化、`BestWindowCard` en dash `–` 与日出日落胶囊、`HourlyTimeline` 横向不劫持纵向滚动（`scroller.scrollLeft`）、`AdvicePanel` 单卡三栏 + 跑者基准配速切换、`AirQualityCard` US AQI 6 档与污染物细项、`DailyForecast` 桌面 7 列 + 移动卡片双布局均实现工整，语义标签（`aria-label`、`aria-pressed`、`role="status"`、`sr-only`）到位。
  - **检出 1 处跨组件口径不一致**：`WeatherMetricsGrid.tsx:27-34` 使用 5 档 UV 级别（含「很高」），与 `SPEC 5.5`、`hydration.ts`、`DailyForecast.tsx` 的 4 档（低/中等/高/极高）不一致（详见 **AR-P2-2**）。

---

## 3. T-007 独立审查与 T-008 返修评估

### 3.1 P1-1 是否确认关闭？

**结论：确认彻底关闭。** 交叉验证证据如下：
1. **契约层**：`docs/DECISIONS.md` 新增 **ADR-013**；`docs/DESIGN.md` 第 3 节与 `docs/SPEC.md` 第 6 节均已同步补齐「每日最大紫外线指数（数值 + 等级标签）」与「日出–日落时间（`HH:mm–HH:mm`，en dash）」。
2. **代码层**：`src/components/DailyForecast.tsx`（第 21–51、125–136、163–168、206–236 行）在**不改动 `DailyForecastProps`** 的前提下，通过 `formatDailyUv`（按 `SPEC 5.5` 4 档口径：`>=8 极高 / >=6 高 / >=3 中等 / <3 低`）和 `formatSunWindow`（使用 en dash `–` U+2013，非法/缺失值安全回退为 `—`）实现桌面端 7 列（新增 `紫外线 / 日照` 列，表头与行严格同步）与移动端卡片双端渲染。
3. **测试层**：`src/components/__tests__/timeline-daily.test.tsx:218-330` 新增 11 条用例（含 8 组 `it.each` UV 边界断言与日出日落缺失/非法回退用例）；`src/__tests__/App.integration.test.tsx` 新增 1 条集成断言；总测试数从 505 增至 **517** 全绿。
4. **实机视觉层**：`docs/acceptance/browser-metrics.json` 在 4 个视口均记录 `dailyHasUv: true`、`dailyHasSunriseSunset: true`、`dailyClippedCount: 0`；人工审阅 `desktop-1280-daily.png` 与 `mobile-375-daily.png`，7 天每行/每卡均清晰展示 `UV 2.4 · 低` / `UV 1.9 · 低` 及 `07:30–16:51` .. `07:33–16:54`，无折行拥挤、无裁切溢出。

### 3.2 T-007 的 7 条 P2 是否需要升级为 P1？

逐条复核 `.collab/REVIEW_REPORT.md` 中的 7 条 P2：

| 编号 | T-007 问题摘要 | 架构师分级判断 | 理由 |
|---|---|---|---|
| **P2-1** | `index.html` 缺 favicon，控制台 1 条 404 | **维持 P2** | 纯静态资源缺失，不影响任何功能与跑者决策 |
| **P2-2** | 城市 A→B→A 切回（B 未完成时）`selectedHourIndex` 可能被旧请求或 effect 复位 | **维持 P2** | 极端快速连点竞态边角，正常交互不触发；数据本身受 `requestSeqRef` 保护不会串城 |
| **P2-3** | `bestWindows` 按相邻下标配对，若中间缺失小时会拼出跨度 > 2h 窗口 | **维持 P2** | Open-Meteo 常规响应连续，仅异常丢点场景触发；建议随 SPEC 5.3 增补一并加固 |
| **P2-4** | `WeatherMetricsGrid` 展示风向方位（如「西北风」）未附带角度（如 `315°`） | **维持 P2** | 原 PRD F1 写有「风向（角度+方位）」，虽有细节缺失，但中文方位已满足跑者判断逆风/侧风的主需求，不阻塞 MVP |
| **P2-5** | Hero 因子胶囊 `detail` 仅挂在原生 `title` 属性，触屏端难以查看 | **维持 P2** | 扣分数值与维度名称已直接可见，展开文案属增强体验 |
| **P2-6** | 城市管理弹窗缺完整焦点陷阱、顶栏图标按钮 `36×36px` 略小于 44px、系统时钟回拨边界 | **维持 P2** | 已有 Escape 关闭与良好语义化，36px 按钮布局无误触重叠，属体验打磨项 |
| **P2-7** | 收藏上限 10 城在接近上限时的 UI 反馈与去重提示细化 | **维持 P2** | 逻辑层已严格保护上限，仅提示细腻度可提升 |

**结论**：7 条 P2 均无需升级为 P1。

### 3.3 不派发可选 `T-009` 对 MVP 验收是否可接受？

**结论：完全可接受。**
- `T-009` 已清晰建档在 `.collab/TASK_BOARD.md`、`ACCEPTANCE.md` 与 `README.md` 中，状态为 `READY`（非隐藏债务）。
- 当前交付已满足全部 AC-01 ~ AC-09 核心验收标准。
- 若后续执行 `T-009`，建议把本报告新检出的 **AR-P2-1** 与 **AR-P2-2** 优先纳入同一返修批次。

---

## 4. 验收证据审计

全面检查 `.collab/ACCEPTANCE.md`、`docs/acceptance/browser-metrics.json`、`docs/acceptance/browser-interactions.json` 及 4 张实机截图：

### 4.1 已确认充分的证据
- **真实运行环境**：Chrome `159.0.8154.110` 连接真实 Open-Meteo Forecast + Air Quality + Geocoding API，非 mock 冒充。
- **首屏性能（AC-01）**：`timeToDashboardMs = 2215 ms`（≤ 3000 ms 目标），`pageErrors = []`。
- **4 宽度响应式指标（AC-08）**：`1280×900`、`1024×900`、`768×900`、`375×812` 全部满足 `scrollWidth === clientWidth`、`outsideViewportCount === 0`、`dailyClippedCount === 0`、`dailyRows === 7`、`dailyHasUv === true`、`dailyHasSunriseSunset === true`。
- **核心交互实测**：
  - 城市搜索（AC-05）：真实输入「青岛」命中 `青岛`、`青岛市`、`青岛西海岸新区`，点击切换后主视图更新并加载真实气象数据。
  - 地理定位双向实测（AC-07）：CDP `grantPermissions` 成功定位至「当前位置 (31.23, 121.47)」并刷新天气；`--deny-permission-prompts` 下弹出预期中文拒权提示且不阻塞页面。
  - 逐时切换与配速交互（AC-03 / AC-04）：`HourlyTimeline` 点击从 `14:00` 切换至 `15:00` 并同步刷新选中小时详情条；基准配速点击 `4:30` 成功切换 `aria-pressed`。
- **4 张截图视觉人工复核**：
  - `desktop-1280-top.png`：顶栏紧凑不换行；Hero 7:5 分栏（温度 `0°C 局部多云`、体感 `-5°C`、评分环 `38 / 100 分 较差`、4 枚因子胶囊）与右侧 `BestWindowCard`（日出 `07:30` / 日落 `16:51`、amber 全差提示条、3 个推荐窗口）层次清晰，色彩语义克制准确。
  - `desktop-1280-daily.png`：7 列 7 行表格对齐工整，`紫外线 / 日照` 列完整清晰，无裁切与拥挤。
  - `mobile-375-top.png`：375px 单列堆叠自然，顶栏折为两行无溢出，因子胶囊 2×2 排布整齐。
  - `mobile-375-daily.png`：7 张日卡片均清晰展示日期/徽章、天气、降水/风速、`UV 数值 · 等级` + `日照 HH:mm–HH:mm` 与温度条，零裁切。

### 4.2 证据小缺口（非阻塞，记为 AR-P2-6）
1. **收藏持久化未在最终基线 `6fde5db` 的真实浏览器脚本中复录**：`browser-interactions.json` 覆盖了搜索与定位，`browser-metrics.json` 覆盖了逐时与配速，但“收藏切换 + 刷新页面验证 `localStorage` 持久化（AC-06）”在 `6fde5db` 轮次仅依赖 `T-005` 历史 smoke 与 `T-006` jsdom 集成测试，未写入 `browser-interactions.json`。
2. **截图视口与中段覆盖有限**：4 张截图覆盖 `1280` 与 `375` 的顶部与 7 日区，未留存 `768`/`1024` 截图，也未截取中段 `HourlyTimeline` + `SelectedHourDetail` + 完整 `AdvicePanel` 的实机视觉图（仅由 metrics JSON 与单测兜底）。

---

## 5. 协作记录充分性与自洽性审计

核对 `.collab/HANDOFF_LOG.md`、`.collab/DISPATCH_LOG.md`、`.collab/TASK_BOARD.md`、`.collab/PROJECT_STATE.md`、`.collab/PROTOCOL.md` 与 `git log --format="%h | %an <%ae> | %ai | %s" 3415490..HEAD`（42 条提交）：

### 5.1 已验证自洽项
- **条目数量核对**：`HANDOFF_LOG.md` 确为 **19** 条 `### [` 记录（Phase 0、Phase 0.5、T-001~T-008 各 2 条 [执行 + lead 合闸]、Final Acceptance）；`DISPATCH_LOG.md` 确有 **8** 条任务派发与合闸主记录（T-001~T-008）及 E-001~E-006 失败回退记录。
- **Git 归属与隔离清晰**：全部 42 条提交的作者署名严格遵循 ADR-010（`T-00x / <model>` 与 `RunCast Lead / DSH`），且与 `DISPATCH_LOG.md` 的模型归属完全吻合（T-001~T-006、T-008 均为 `deepseek-official/deepseek-flash`，T-007 独立审查为 `claude-sonnet-5.5`）。所有外部路由/额度故障（E-001~E-006）均如实记录，没有伪装“多模型编码”。
- **单向门禁清晰**：`TASK_BOARD.md`、`PROJECT_STATE.md`、`ACCEPTANCE.md` 对 `T-001~T-008 DONE`、`T-009 READY` 的状态描述一致。

### 5.2 检出的记录一致性瑕疵（非阻塞，记为 AR-P2-6）
1. **日志时间戳与真实 Git 提交时间存在倒挂/漂移**：
   - `DISPATCH_LOG.md:14,28`：`T-001` 派发时间写 `13:46`，合闸时间却写 `13:44`（实际 `git log` 显示 `T-001` 派发于 `13:38:31`、合并 `e41a05e` 于 `13:44:12`）；`HANDOFF_LOG.md:58,89` 又把 T-001 写为 `13:47` / `13:48`。
   - `HANDOFF_LOG.md:363,387` 与 `405,431`：`T-007` DONE 与 lead 合闸分别标为 `14:50` / `14:55`，晚于其后的 `T-008`（`14:52` / `14:52`），形成时间倒挂；而真实 `git log` 中 `T-007` 提交 `b322224` 在 `14:42:14`、合并 `3002165` 在 `14:42:42`，`T-008` 提交在 `14:50:33`–`14:51:56`，Git 历史本身严格单调。
   - `DISPATCH_LOG.md:21,35`：`T-008` 派发时间写 `14:55`，合并时间却写 `14:52`（实际 `eb0f6f4` 认领 T-008 为 `14:43:41`）。
   - **成因判断**：子 Agent / lead 在写 Markdown 标题时间时使用了估算时间而非统一读取系统时间。
2. **`HANDOFF_LOG.md:365` 残留 commit 占位符**：T-007 条目写了 `task/t-007 @ <本条提交 hash 见 git log>`（虽然随后第 389 行 lead 合闸记录补齐了 `b322224`）。
3. **`PROTOCOL.md` 章节编号跳跃**：从 `## 4. 冲突与异常处理规范` 直接跳到 `## 7. 并行执行模式`，缺少第 5、6 节编号。

---

## 6. 本次独立复审发现清单（按 P0 / P1 / P2 分级）

> **P0：0 条** | **P1：0 条** | **新发现 P2：6 条**（独立于 T-007 既有的 7 条 P2）

### P0（阻断验收）
- 无。

### P1（必须返修后验收）
- 无（T-007 遗留的 P1-1 已确认关闭）。

### P2（建议优化，不阻断 MVP 验收）

#### AR-P2-1：穿衣通用提示文案与原 PRD 跑步科学语义相反
- **位置**：`src/engine/gearAdvisor.ts:67`（对照 `docs/PRD.md:55`、`src/components/AdvicePanel.tsx:99`）
- **证据**：
  - `src/engine/gearAdvisor.ts:67` 输出：`"开跑约 10 分钟后身体会明显升温，出门时可比体感温度多穿一层，热身后及时减衣或拉开拉链。"`
  - 原 `docs/PRD.md:55` 要求：`"按「开跑 10 分钟后身体升温」后的体感推荐，而非静止穿衣；出门前 5 分钟微凉属正常"`
  - `src/components/AdvicePanel.tsx:99` 的空态兜底文案写的是正确的：`"穿衣按开跑 10 分钟后身体升温的体感推荐，出门前 5 分钟略凉属正常。"`
- **影响**：给跑者传递了与“穿少一点、前 5 分钟微凉”相反的穿衣心智，容易导致热身后过热闷汗或中途无处收纳脱下的外套。
- **期望行为 / 修复建议**：将 `gearAdvisor.ts:67` 改回与 PRD F4 一致的表述，例如：`"穿衣建议按开跑约 10 分钟身体升温后的体感给出，出门前 5 分钟感到微凉属正常，避免穿得过厚导致热身后闷汗。"`，并同步更新 `gearAdvisor.test.ts` 中对应断言（建议并入 `T-009` 优先修复）。

#### AR-P2-2：`WeatherMetricsGrid` 与 `SPEC 5.5` / `DailyForecast` / `hydration.ts` 的紫外线等级分档不一致
- **位置**：`src/components/WeatherMetricsGrid.tsx:27-34`（对照 `docs/SPEC.md` 5.5 节、`src/engine/hydration.ts:37-49`、`src/components/DailyForecast.tsx:27-32`）
- **证据**：
  - `WeatherMetricsGrid.tsx:27-34` 使用 5 档：`<3 低`、`<6 中等`、`<8 高`、`<11 很高`、`>=11 极高`。
  - `SPEC 5.5`、`hydration.ts` 与 T-008 新增的 `DailyForecast.tsx` 均使用 4 档：`<3 低`、`<6 中等`、`<8 高`、`>=8 极高`。
- **影响**：当 `uvIndex` 处于 `8.0 ~ 10.9` 时，同一页面内“核心指标网格”显示「很高」，而“7 日预报”和“防晒/补水建议”显示「极高」，造成同一概念双口径。
- **期望行为 / 修复建议**：将 `WeatherMetricsGrid.tsx` 统一为 `SPEC 5.5` 的 4 档（或经 ADR 统一全项目为 WHO 5 档并同步 `SPEC`、`hydration.ts`、`DailyForecast.tsx`），并在 `src/utils/format.ts` 抽成单一公共函数消除重复定义。

#### AR-P2-3：`SPEC 4.4.2` 与 `SPEC 4.5.2`（ADR-007）对“当前小时缺失”语义冲突，导致 `openMeteo.ts` 存在不可达分支
- **位置**：`docs/SPEC.md` 4.4.2 节 vs 4.5.2 节；`src/services/openMeteo.ts:314-319`
- **证据**：`openMeteo.ts:314` 用 `findCurrentHourIndex`（找不到时已兜底返回 `0`），使第 315 行的 `hourly[currentHourIndex] ?? hourly[0]` 在 `hourly.length > 0` 时必然非空，第 319 行 `if (alignedHour === undefined)` 永远不会触发；与 `SPEC 4.5.2`“找不到可对齐的当前小时则视为响应无效”的字面表述不一致。
- **影响**：运行时行为实际上是更稳健的 4.4.2 兜底语义，但规格文本与死代码存在微弱错位。
- **期望行为 / 修复建议**：建议后续修订 `SPEC 4.5.2` 措辞为“若过滤后 `hourly` 为空或 `daily` 为空，视为 Forecast 响应无效；当前小时按 4.4.2 规则对齐与兜底”，并清理 `openMeteo.ts:319` 不可达分支。

#### AR-P2-4：高纬度冬季日出晚于 `10:00` 时，`bestWindows.ts` 的 `morning` 时段边界会反转
- **位置**：`src/engine/bestWindows.ts:61-69`（源于 `docs/SPEC.md` 5.3 节）
- **证据**：`morningStart = sunriseMinutes - 30`，`dayStart = 9 * 60 + 30`。当某城市（如高纬度冬季的赫尔辛基、雷克雅未克）日出为 `10:15` 时，`morningStart = 09:45 > dayStart = 09:30`，导致 `windowMid >= morningStart && windowMid < dayStart` 恒为 `false`，且 `09:30`（日出前 45 分钟，实为黑夜）落入 `daytime` 分支。
- **影响**：中国与中低纬度城市不受影响；仅影响高纬度冬季极短日照城市的光线标签准确性。
- **期望行为 / 修复建议**：建议后续在 `SPEC 5.3` 补充 `dayStart = Math.max(9 * 60 + 30, sunriseMinutes + 60)`（或仅当 `windowMid >= sunriseMinutes - 30` 才可进入白天/晨跑，早于 `sunrise - 30` 统一归入夜跑），并在 `bestWindows.ts` 中同步实现与补充单测。

#### AR-P2-5：`useWeatherData.ts` 挂载/切换城市时调用 `request(true)` 依赖隐式条件避免击穿缓存
- **位置**：`src/hooks/useWeatherData.ts:105, 137`
- **证据**：`useEffect` 第 137 行调用 `void request(true)`（参数名 `forceRefresh`），实际依赖第 105 行 `forceRefresh: hasCurrentData && forceRefresh` 在首载/切城时因 `hasCurrentData === false` 而抵消 `true`。
- **影响**：当前实现工作正常且测试通过，但调用侧字面含义与实际缓存行为相反，后续重构极易误改为强制绕过 10 分钟缓存。
- **期望行为 / 修复建议**：将 `useWeatherData.ts:137` 改为 `void request(false)`，仅在用户主动点击刷新按钮（`refresh` 回调）时传入 `true`，让缓存穿透意图显式化。

#### AR-P2-6：`.collab` 协作日志时间戳漂移、占位符未替换、`PROTOCOL.md` 编号跳跃及最终实机交互复录小缺口
- **位置**：`.collab/HANDOFF_LOG.md:58,89,153,180,363,365,387,405,431`；`.collab/DISPATCH_LOG.md:14,21,28,34,35`；`.collab/PROTOCOL.md`（§4 跳至 §7）；`docs/acceptance/browser-interactions.json`
- **证据**：详见本文第 4.2 节与第 5.2 节，其中 `HANDOFF_LOG` 与 `DISPATCH_LOG` 出现多处与 `git log` 不一致甚至先后倒挂的时间戳（如 `T-007` 标 `14:55` 晚于 `T-008` 的 `14:52`；`T-001`/`T-008` 派发时间晚于合并时间）；`browser-interactions.json` 未包含最终基线 `6fde5db` 下的收藏+刷新持久化实测。
- **影响**：不影响产品功能正确性（Git 历史本身单调且归属可信），但略微削弱协作账本的审计观感。
- **期望行为 / 修复建议**：后续协作模板规定所有 `HANDOFF_LOG` / `DISPATCH_LOG` 时间戳统一从 shell 实时读取（如 `Get-Date -Format "yyyy-MM-dd HH:mm"`），合闸前校对时间戳与实际 commit hash；后续做 `T-009` 验收时顺带把“收藏 + reload 持久化”与中段视图截图补入 `docs/acceptance/`。

---

## 7. 对原 PRD / SPEC / DESIGN 的非阻塞契约增补建议（仅建议，未修改源文件）

当前无需为 MVP 验收强制修改任何契约文件；若进入下一轮迭代（如执行 `T-009` 或 v1.1），建议按以下 4 点增量完善文档：

1. **`docs/SPEC.md` 4.5.2 节（对应 AR-P2-3）**：将“找不到可对齐的当前小时，则视为 Forecast 响应无效”调整为与 4.4.2 一致——仅当过滤后 `hourly` 为空或 `daily` 为空时判无效，当前小时按 4.4.2 顺序回退对齐。
2. **`docs/SPEC.md` 5.3 节（对应 T-007 P2-3 & AR-P2-4）**：
   - 明确 2 小时窗口配对必须校验 `hours[i+1].time === addOneHourIso(hours[i].time)`，避免跳过缺失小时产生跨 3+ 小时的伪窗口；
   - 补充高纬度日出晚于 `09:30` 时的光线时段边界规则（日出前超过 30 分钟一律归 `night`）。
3. **`docs/SPEC.md` 5.5 节 / 6 节（对应 AR-P2-2）**：明确全应用所有组件（`AdvicePanel`、`WeatherMetricsGrid`、`DailyForecast`）共用同一份 UV 等级映射表与格式化函数，禁止组件内私有分档。
4. **`docs/PRD.md` F1 / `docs/DESIGN.md`（对应 T-007 P2-4 & P2-6）**：确认风向是否需要在卡片中同时显示角度（如 `西北风 315°`）或仅保留方位，并将移动端图标按钮触控目标尺寸（`>= 44×44px` 或 `36×36px` 紧凑态）写入设计规范，避免审阅口径歧义。

---

## 8. 总体评价

这是一次高质量的跨 Agent / Worktree 协同交付实践：
- **架构纪律极佳**：核心分层（`types` → `constants`/`utils` → `engine`/`services` → `hooks` → `components`/`App`）零越界，纯计算引擎 100% 确定性且 517 条测试覆盖充分。
- **契约治理到位**：Phase 0.5 通过 ADR-006~011 提前补平了我方 Phase 0 文档中的未定义边角；T-007 独立审查切实起到了把关作用（捕获 PRD F6 每日 UV 与日出日落缺口）；lead 在 ADR-013 中坚持忠于原 PRD 而非删需求降标，值得肯定。
- **验收务实**：真实 Chrome + 真实 Open-Meteo 四宽度指标与截图清晰可核验。

综上，原架构师复审结论为：**`通过`**。
