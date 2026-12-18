# RunCast 独立审查报告（REVIEW_REPORT）— T-007

| 项 | 内容 |
| :--- | :--- |
| 审查时间 | 2026-12-18 14:38 ~ 14:50（Asia/Shanghai） |
| 审查模型 | `DSH subagent / magpie-anthropic/rohaus/loki-bridge/anthropic/claude-sonnet-5.5`（不同于编码模型 deepseek-flash；只读审查，未改任何源码/测试/docs） |
| 被审基线 | `main @ b2a9dee`（含 T-001 ~ T-006 合入；`task/t-007` 基于该提交，worktree `D:\github\runcast-wt\t-007`） |
| 门禁实测 | `npm run typecheck`：**PASS**（`tsc -b --noEmit`，退出码 0）｜`npm run test`：**PASS**（**17 files / 505 tests passed**，连跑 2 次均稳定，无 flaky，约 8–9 s）｜`npm run build`：**PASS**（2276 modules，`dist/assets/index-BghcfgDI.css` 28.50 kB / `index-8-rexUKt.js` 256.64 kB，退出码 0） |
| **结论** | **`CHANGES_REQUESTED`**（1 条 P1：PRD F6 每日摘要缺「最大 UV、日出日落」；0 条 P0；7 条 P2 不阻塞） |

> 审查方式：按 CLAUDE.md/AGENTS.md 顺序读完 PROJECT_STATE / TASK_BOARD / HANDOFF_LOG（全部）/ SPEC / PRD / DESIGN / PROTOCOL / DECISIONS（ADR-001~012）/ DISPATCH_LOG；逐文件通读 `src/engine/**`、`src/services/**`、`src/hooks/**`、`src/components/**`、`src/App.tsx`、`index.html`、`main.tsx` 与关键测试；用一次性 `vite-node` 脚本（临时目录、已删除、未写入仓库）验证了 3 个边界假设。未做真实浏览器测量（见 §4 AC-08 与「未覆盖项」）。

---

## 1. 发现清单

### P1（阻塞，必须返修）

#### P1-1　PRD F6 要求的「最大 UV、日出日落」在 7 日预报中完全缺失（文档口径冲突已造成需求漏交付）
- **严重度**：P1
- **位置**：`src/components/DailyForecast.tsx:16-17`（`DESKTOP_ROW_GRID` 6 列）、`:91-101`（表头：日期/天气/跑况/降水/风速/温度范围）、`:129-193`（行内容）；对照 `docs/PRD.md:80-82`（F6）、`docs/DESIGN.md:73`（§3 第四屏）、`docs/SPEC.md:612`（§6 Props）。
- **证据**：
  1. PRD F6（Approved 基线）写明每日摘要含「日期与星期、天气图标与描述、最高/最低温、降水概率、**最大风速、最大 UV、日出日落时间**」，并有「每日综合跑步推荐评级徽章」。
  2. DESIGN §3 第四屏的列清单只有「日期/星期、天气图标+描述、跑况评级徽章、降水概率、风速、温度条」——漏写 UV 与日出日落；T-004 严格按 DESIGN 实现。
  3. SPEC §6 的 Props 是 `{ days: DailyRunAssessment[] }`，而 `DailyRunAssessment.day: DailyWeather` 已包含 `uvIndexMax`、`sunrise`、`sunset`（`src/types/weather.ts`），**Props 契约并不阻止展示**，所以不是“数据拿不到”，只是 DESIGN 与 PRD 不一致、实现跟随了下位文档。
  4. 全仓 `grep uvIndexMax` 在 `*.tsx` 中 0 命中；今日 `uvIndex`（当前小时）虽在 `WeatherMetricsGrid`/选中小时详情条出现，但「每日最大 UV」与第 2–7 天的日出日落在任何位置都看不到（今日日出日落仅出现在 BestWindowCard 胶囊与 WeatherMetricsGrid）。
  5. ADR-011 的目的就是对齐 PRD/DESIGN/SPEC 口径，但漏掉了这一处；没有任何 ADR 把该需求降级，AC-01~AC-09 也未单独覆盖，因此 T-006 全绿并不能证明它被交付。
- **判定**：**产品需求缺口 + 文档口径冲突并存**（根因在 DESIGN §3 漏写，实现层被动继承）。PRD 是基线锁定的上位需求，未经 ADR 不得缩范围；且修复面很小（单组件 + 两三条测试，无类型/契约变更），故定 **P1**，不宜作为 P2 带过。
- **影响**：跑者无法在周视图里按「紫外线最强日/日照时长」安排长距离或避暑；PRD F6 验收不完整，lead 最终验收若按 PRD 逐条核对会不通过。
- **期望行为 / 修复建议**（推荐方案 A）：
  - **A（推荐，不改契约）**：`DailyForecast` 每行增加两项——「最大 UV `uvIndexMax`（1 位小数，可附 SPEC §5.5 同口径等级文字：低/中等/高/极高，不得仅靠颜色）」与「日出–日落 `extractHHmm(sunrise)–extractHHmm(sunset)`」；桌面保持表格行（新增 1–2 列，或把 UV + 日照合并为一列“紫外线 / 日照”，注意 `md:grid-cols` 总宽在 1024px 不溢出），手机端卡片行用 `flex-wrap` 追加一行小字；`aria-hidden` 表头同步更新。数据来自既有 `assessment.day`，**Props 不变**。同时用一条 ADR-013（lead 维护）把 DESIGN §3 第四屏的列清单补齐，避免文档继续冲突。
  - **B（备选）**：若产品决定不要这两项，则必须先走 ADR（修订 PRD F6 并同步 DESIGN），再关闭本项。
- **验收**：`timeline-daily.test.tsx` 新增断言：给定 `uvIndexMax=9`、`sunrise='…T07:32'`、`sunset='…T16:52'` 渲染出对应文本（含 `07:32–16:52`、「9」及 UV 等级文字）；`App.integration.test.tsx` 的 daily 区断言 7 行都有 UV 与日照文案；375px/1280px 无横向溢出（lead 浏览器复核）；三条门禁全绿。→ 见 TASK_BOARD `T-008`。

### P2（不阻塞，列出供 lead 决定；已有“可选”打包项 `T-009`）

#### P2-1　真实浏览器请求 `/favicon.ico` 返回 404（已知观察 ②）
- **位置**：`index.html:3-8`（`<head>` 无 `<link rel="icon">`）。
- **证据**：T-005 真实浏览器冒烟记录唯一控制台报错；`public/` 目录不存在。
- **影响**：功能无影响；开发者工具/Lighthouse 出现 404，观感粗糙。
- **建议**：`<link rel="icon" href="data:image/svg+xml,…" />`（内联 SVG，零新文件）或加 `public/favicon.svg` + `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`。
- **判定**：P2。

#### P2-2　选中小时 `selection.index` 保留旧值的语义缺陷（已知观察 ③，并发现一个更直观的触发路径）
- **位置**：`src/App.tsx:652-658`（`selection` 状态：只按 `cityId` 判定是否归零）、`:540`（`safeIndex` 仅在渲染时夹紧）。
- **证据**：
  - 观察 ③ 属实：刷新为更短数组时 state 仍存旧 index，只显示夹紧值，数组恢复变长后回到旧索引。
  - **新发现的等价触发**：在北京选第 5 小时（state=`{beijing,5}`）→ 切到上海（派生值为 0，但 state 仍是 `{beijing,5}`）→ **未点击任何小时就切回北京** → `selection.cityId === currentCity.id` 重新成立，选中小时**恢复为 5**（T-006 只测了 A→B 的重置，没有 A→B→A）。
  - 另：`index` 是“位置”而非“时间”——刷新后 `next24Hours` 起点前进一小时，同一 index 指向的是下一小时，用户选中的 15:00 会静默变成 16:00。
- **影响**：轻微的 UI 状态一致性问题，不影响计算与数据正确性。
- **建议**：选中状态改存 `selectedTime`（`hour.time` 字符串）+ cityId，渲染时 `findIndex` 命中则用，未命中回退 0（同时解决夹紧与回弹）；或在 `currentCity.id` / `bundle.fetchedAt` 变化时重置 state。补 A→B→A 与“刷新后时间前进”两条测试。
- **判定**：P2（轻微语义观察）。

#### P2-3　最佳窗口在“丢弃了中间小时”时会跨越空洞，却仍展示为 2 小时窗口
- **位置**：`src/engine/bestWindows.ts:154-206`（尤其 `:175` `endTime = addOneHourIso(h[last].time)`）、`:239-241`（候选窗口按数组下标相邻生成）。
- **证据**：vite-node 实测：`hourly` 数组相邻元素为 `03:00` 与 `06:00`（ADR-007 丢弃了 04:00/05:00）时，输出窗口 `startTime=2026-12-18T03:00`、`endTime=2026-12-18T07:00`（实为跨 4 小时，UI 显示 `03:00–07:00`，平均分只基于 2 个点）。SPEC §5.3 字面“按传入顺序、i 与 i+1”即如此，属规格空洞而非实现笔误。
- **影响**：仅在 Open-Meteo 对核心字段返回 null 导致丢行时出现，现实中罕见。
- **建议**：在 `buildCandidate` 前校验 `h[i+1].time === addOneHourIso(h[i].time)`，不连续则跳过该候选（或在 SPEC 里补一条 ADR）；加 1 条单测。
- **判定**：P2。

#### P2-4　PRD F1「风向：8 方位中文 + 角度」只展示了方位，没有角度
- **位置**：`src/components/WeatherMetricsGrid.tsx:69,92-97`（`formatWindDirection(current.windDirectionDeg)` 只输出“北风”等；`windDirectionDeg` 数值从未渲染）。
- **证据**：PRD F1「风速（km/h）与风向（8 方位中文 + 角度）」；`grep windDirectionDeg *.tsx` 仅此一处用于方位。
- **建议**：`hint` 改为 `北风 · 352° · 阵风 N km/h`（`formatNumber(deg,0)°`），补 1 条断言。
- **判定**：P2（与 P1-1 同类的 PRD 细项缺口，量级小，可随 T-008 一起修）。

#### P2-5　评分因子的 `detail` 说明在触屏上不可见；因子文案与 AQI 卡片等级名不一致
- **位置**：`src/components/ScoreGauge.tsx:146-158`（`title={factor.detail}` + `sr-only`）、`src/App.tsx:496-509`（同样 `title`）；`src/engine/runningScore.ts:301-303`（101–150 写「轻度污染」）vs `src/components/ui/aqi.ts`（同区间标签「轻度敏感」）。
- **证据**：PRD F1 举例要求展示「露点偏高 21°C，闷热明显」这类可解释文案；目前可见文字只有“露点闷热 −5”，详细说明仅在桌面 hover tooltip 与屏幕阅读器里，手机（本产品主场景）看不到。AC-02 字面“展示具体扣分/影响因子”已满足，故不升级。
- **建议**：Hero 因子区把 `penalty>0` 的前 1–2 项的 `detail` 作为可见小字；统一 AQI 101–150 的命名（建议引擎 detail 也用「轻度敏感」或直接引用 UI 同源常量）。
- **判定**：P2。

#### P2-6　a11y / 健壮性细节（合并列出）
- **CityManager 弹窗无焦点陷阱**：`src/components/CityManager.tsx:332-336` 声明 `aria-modal="true"`，但仅有 Escape（`:179-189`）与初始聚焦/还原焦点，Tab 可穿出弹窗进入被遮罩的页面。建议简单 focus trap 或给背景 `inert`。
- **选中小时详情条无播报**：`src/App.tsx:380-386` 选中变化后无 `aria-live`，读屏用户不知更新；可给标题加 `aria-live="polite"` 或点击后移焦点。
- **图标按钮触控面积 36px**：`CityManager.tsx:38`（`h-9 w-9`）低于 44px 常用触控建议（配速档位按钮是 44px，不一致）；AC-08 “按钮可点击”在 375px 下功能可达，仅建议提升到 `h-11 w-11` 或加 `min-h-[44px]` 的 hit area。
- **低对比度**：`text-slate-400` 用于辅助小字/页脚（≈2.6:1，不达 WCAG AA），属 DESIGN §1 配色指定；建议关键辅助信息用 `text-slate-500`。
- **缓存时钟回拨**：`src/services/storage.ts:311-313` `isWeatherCacheFresh` 仅判 `now - savedAt < TTL`，系统时间被调回会得到负数→永远“新鲜”。建议 `age >= 0 &&`。
- **缓存无清理**：每个城市一份约数十 KB 的 7 日逐时缓存，永不淘汰（`storage.ts:296-305`）；极端多城市使用后可能占满配额，进而让收藏写入也失败（App 已有「本地保存失败」提示兜底）。建议写入前淘汰最旧/过期条目（需保持“过期缓存仍可作失败回退”的语义，故只清超过如 24 小时的）。
- **StrictMode 开发期双请求**：`src/main.tsx` + `src/hooks/useWeatherData.ts:136-141`，开发模式 effect 双跑会向 Open-Meteo 发两次请求（第一个响应被序号丢弃）；仅 dev，生产不受影响。
- **判定**：均为 P2。

#### P2-7　测试质量的局限（不构成假绿，但值得补强）
- **无“真实 services + mock fetch + 完整 App”的端到端接缝测试**：`App.integration` 在 `@/services` 层 mock 了 `fetchWeatherBundle`，所用 fixture 是 `makeBundle` 工厂；`openMeteo.test.ts` 用的是 Open-Meteo 形态的原始 payload，但两者没有在同一用例中串起来。建议加 1 条：用接近真实的 Forecast/AQ JSON mock `globalThis.fetch`，渲染 `<App />`，断言评分/窗口/AQI 展示（可覆盖 current.time 13:15 vs AQ 13:00 的真实差异）。
- **AC-08 为类名/结构断言**（`App.integration.test.tsx:853-917`，断言 `lg:col-span-*`、`overflow-x-auto` 等 Tailwind 类名字符串）：jsdom 不做布局，只能证明“写了这些类”，不能证明无溢出——报告已如实标注由 lead 浏览器实测。
- **部分断言以 engine 为真值源**（如 AC-04/AC-05 用 `recommendGear`/`adjustPaceRange` 计算期望值）：对“引擎→UI 透传”有效，对“引擎公式本身”无效；公式正确性靠 engine 单测的字面常量守住（见 §3，G1–G4 与边界表都是字面值，没有问题）。
- **缺 A→B→A 选中回弹测试**、**缺 DailyForecast 的 UV/日照断言**（与 P1-1/P2-2 对应）。
- **判定**：P2。

---

## 2. 已知观察（lead 提出）判定汇总

| # | 观察 | 判定 | 结论摘要 |
| :--- | :--- | :--- | :--- |
| ① | PRD F6 每日「最大 UV、日出日落」未展示 | **P1-1** | 需求缺口 + DESIGN §3/ADR-011 漏对齐；Props 并不阻止展示；推荐方案 A（实现 + ADR-013 补 DESIGN），见上 |
| ② | `/favicon.ico` 404 | **P2-1** | 功能无影响；加内联 SVG icon 即可 |
| ③ | 选中小时 `selection.index` 保留旧值 | **P2-2** | 属实；并发现 A→B→A 同源回弹与“index≠时间”语义，建议改存 `selectedTime` |
| ④ | 本轮新发现 | P2-3 ~ P2-7、P2-4（F1 风向角度） | 见上；无新增 P0/P1 |

---

## 3. 无问题的维度（已逐项验证）

### 3.1 算法（`src/engine/**`）— 通过
- **SPEC 5.2 扣分表**逐段核对：体感 8 段分段连续（16/22/28/34 与 2/-5 边界、`T>34 → 60`、`T<-5 → 32+min(28,…)`）、露点 3 段、降水单项取最高档（雷暴 70 > 冻雨 65 > 大雨 45 > 中雨 28 > 小雨 14 > 概率 16/8）、风 `max(wind, gust*0.75)` 5 档、AQI 4 档 + 臭氧 ≥160 附加 8 分（与 AQI 是否缺失无关）、UV 仅白天——**逐条与代码一致**。`runningScore.ts:106-358`。
- **G1–G4 真在测试里**，且是字面值断言而非自证：`runningScore.test.ts:69-202`（G1：100/excellent/null/六维 0；G2：47/poor + penalty {21,5,8,6,8,5} + 排序 + 总扣分 53；G3：28/danger + thermal 60 + safetyAlert 原文；G4：51/poor/较差）。我手算 G2（9+12=21、round(4.8)=5、8、6、8、5=53→47）、G3（32+min(28,49)=60→封顶 28）与 G4（thermal 代表体感 24 → 9+6=15，降水 28，风 6 → 51）均一致。
- **安全熔断**：5 类 cap 20/22/25/25/28 与原文逐字一致；多条同时命中取 SPEC 列举顺序第一条 = 取最小 cap（25/25 并列时按列举顺序）；vite-node 实测体感 38 + 露点 25 → 扣分 91 → 分数 9（<cap 25，未被抬高）；`finalizeScore` 先 round/clamp 再 `Math.min(cap)`，不会把低分抬到 cap。`evaluateSafety` 每日评分传 `usAqi=null`，不触发 AQI 封顶（SPEC 5.7）。
- **每日映射（5.7/ADR-006）**：代表体感 = (max+min)/2；风速同时作 windSpeed/gust；不计露点/AQI/UV——与 `evaluateDailyRunScore`（`runningScore.ts:481-495`）一致。
- **最佳窗口 5.3**：候选（n=0/1/≥2）、窗口分 `Math.round(avg)`、窗口内任一安全警示封顶 25、`addOneHourIso` 手写进位（含闰年、跨月年；无 Date/时区）、排序（分降序→maxPrecipProb 升序→startTime 升序）、贪心不重叠（索引差 <2）、`allWindowsPoor`（空集或最高分 <45）均与规格一致；日照阶段边界（`09:30`→daytime、`sunrise-30`→morning、缺日→night）vite-node 实测 `09:30 daytime / 07:00 morning / 06:59 night`（日出 07:30）正确。
- **gear/hydration/pace**：温区阈值（24/18/12/6/0）、配件叠加顺序与追加条件（降水 `mm>0 || prob>=50`、风 `wind>=22 && 体感<18`、`isDay && uv>=6`、夜间）、补水 4 档与 UV 4 档、热负荷 30/38/44/50 边界与文案，逐字符与 SPEC 一致；`calculatePaceImpact` 的 1 位小数舍入先于分级，仅影响 ±0.05 的边缘值（规格即如此）。
- **format.ts**：`formatPace`/`adjustPaceRange`/`formatWindDirection`/`extractHHmm` 与 ADR-008 精确口径一致（en dash U+2013）。
- **纯函数铁律**：`engine/**` 无 `Date`/`fetch`/`localStorage`；`evaluateRunOverview` 只读 `bundle`。
- 观察（非问题）：`evaluateRunOverview` 以 `bundle.current.time` 定位起点，使用 stale 缓存兜底（可能数小时前）时“未来 24 小时”实为旧时段——已由 stale 横幅告知，规格如此，不记为缺陷。

### 3.2 数据层（`src/services/**`）— 通过
- 请求参数与 SPEC 4.1/4.2/4.3 逐字一致（current/hourly/daily 字段表、`timezone=auto`、`forecast_days` 7/5、geocoding `count=8&language=zh&format=json`）；Forecast/AQ 并发 `Promise.allSettled`，每个请求独立 `AbortController` + 10 s 超时（`requestJson` 把响应体读取也包在超时内）。
- **ADR-007 映射**：current 核心字段缺失→整包无效；hourly 核心字段 null→丢行、辅助字段→0；daily 同理；过滤后 hourly/daily 为空→无效；`current.time` 截断到整点，精确匹配→首个 `>=`→0（与 SPEC 4.4 一致；虽 4.5 末句“找不到可对齐当前小时视为无效”与 4.4 回退措辞略有出入，实现取 4.4 并有单测锁定，可接受）。
- **AQI**：current 优先 AQ `current`，缺失/全 null 回退小时 Map；逐时 Map 精确匹配，未匹配 null；部分 null 保留；`airQualityAvailable` 仅 AQ 失败/全 null 为 false 且清空所有 `airQuality`。
- **缓存**：TTL `<600000`（恰 600000 过期）、forceRefresh 绕过、成功才回写、Forecast 失败回退任意可解析缓存并 `fromStaleCache:true` 保留原 `fetchedAt`、**不回写**、无缓存抛含城市名的中文 `WeatherFetchError`；损坏/结构不完整缓存→视为无缓存；写入失败被吞。
- **定位/搜索**：options 与坐标 City 格式、四类中文文案、搜索 `<2` 不请求、失败固定中文文案——与 SPEC 4.5.4 一致；无 `dangerouslySetInnerHTML`/拼接 URL 注入风险（`URLSearchParams` 编码）。
- 仅有 P2-6 中“时钟回拨/缓存无清理”两条小隐患。

### 3.3 Hooks 与 App — 通过（含 P2-2）
- `useWeatherData`：请求序号丢弃过期响应、切城立即派生 loading 不闪旧城数据、刷新失败保留旧 bundle 并置 error、`evaluateRunOverview` 抛错被兜底、同步 throw 也转 rejection（无未处理 rejection）、`refresh/retry` 有数据时 `forceRefresh:true` 无数据时 `false`。
- `useCities`：初始城市/收藏校验去重、上限 8、写失败提示、定位 pending 时选城市取消迟到结果、卸载后不 setState、`locateMe` 永不 reject；搜索直通不重复防抖。
- App：横幅顺序（安全→缓存→AQI→定位→收藏→刷新失败）、三态主区、单 `AdvicePanel` 栅格项（左 8 列）与右 4 列 AQ+指标堆叠、`HourlyTimeline` 不含详情条、选中小时详情条由 App 用 `recommendGear/Hydration/calculatePaceImpact` 渲染（体感/露点/UV/AQI/穿衣/补水/热负荷 + 全因子），均符合 ADR-008。

### 3.4 组件与 a11y — 通过（P1-1、P2-4/5/6 除外）
- Props 与 SPEC §6 完全一致；分层铁律成立（components 不 import services/engine，仅 `@/types|constants|utils` 与 lucide）。
- `AdvicePanel` 单卡三段 + 5 档配速 `aria-pressed` + `aria-live` 结果；`AirQualityCard` 降级态/部分 null/臭氧≥160 提示；`BestWindowCard`「最推荐」仅第 1 名、全差文案原文；`HourlyTimeline` 选中态不仅靠颜色（对勾 + sr-only「已选中」）、滚动只作用于列表自身；`CityManager` 300ms 防抖、trim 后 ≥2 才查、过期响应丢弃（序号）、loading/无结果/失败态、`error.message` 展示、Escape 关闭、自动聚焦并还原焦点、图标按钮均有 `aria-label`。
- 响应式结构：12 列网格仅在 `lg:` 生效，手机单列；逐时条 `overflow-x-auto` + 固定宽卡片 `shrink-0`；日行 `md:` 才启用表格；`min-w-0`/`break-words`/`truncate` 随处可见。T-004/T-005 已在真实 Chromium 375px/1280px 测得 `scrollWidth===clientWidth`（见 HANDOFF，非本轮复测）。
- 评分/状态均有中文文字标签，不单靠颜色（GradeBadge 图标 + 文字）。

### 3.5 工程与安全
- 无 `any`、无 `@ts-ignore`、无 `eslint-disable`、无 `console.*`、无 `.only/.skip/.todo`（全仓 grep）；strict + noUnusedLocals/Parameters；无新增依赖；`dist/` 已 gitignore。无密钥/Key 需求，无 XSS 面（外部字符串全部文本节点渲染）。

---

## 4. PRD 验收 AC-01 ~ AC-09 逐条结论

| AC | 结论 | 证据 / 说明 |
| :--- | :--- | :--- |
| AC-01 开箱即用 | **PASS**（自动化部分）；“3 秒内”由 lead 实测 | `App.integration` 骨架屏→北京完整 dashboard，仅 1 次 `fetchWeatherBundle(DEFAULT_CITY,{forceRefresh:false})`、无 Key；失败重试。T-005 记录真实 Open-Meteo 渲染成功（未记录整页耗时）；Phase 0.5 记录三接口实测约 1–2 s。本轮未做真实联网计时。 |
| AC-02 评分准确可解释 | **PASS** | 引擎字面值 G1–G4 + 5 类熔断 + 全部边界；App 层 4 类熔断红色横幅（`role=alert`、置顶、原文、封顶 20/25/25/28）与因子扣分展示。可解释文案在触屏仅 `title`（P2-5）。 |
| AC-03 最佳窗口 | **PASS** | ≤3 窗口、唯一「最推荐」、晨跑/白天/傍晚/夜跑标签（真实 engine）、全差文案原文且仍列相对最优窗口、空数据兜底。跨空洞窗口见 P2-3（规格空洞，现实罕见）。 |
| AC-04 穿衣补水 | **PASS** | 严寒/微凉/舒适/炎热/降雨 5 组差异化；上/下装/配件/补水/电解质/UV/tip 与 engine 一致；引擎分档与 SPEC 逐字一致。 |
| AC-05 配速折损 | **PASS** | 热负荷 52→极高热风险 [10,15]；档位 4:30/5:30/6:30 实时换算（`4:57–5:11`、`6:03–6:19`、`7:09–7:28`），`aria-pressed` 同步。 |
| AC-06 AQI 与降级 | **PASS** | 正常 AQI/等级/PM2.5/PM10/O3/呼吸提示；AQ 失败/全 null/部分 null/usAqi null 均不崩，横幅 +「空气质量数据暂缺」，评分/天气仍可用。 |
| AC-07 多城市与持久化 | **PASS**（自动化）；真实授权成功/拒绝两条人工路径由 lead 核验 | 搜索 300ms 防抖/选择/重置、收藏上限 8 与持久化往返（unmount→重新 render 后恢复）、写失败提示、定位成功/拒绝/非 Error/关闭、切城竞态丢弃。 |
| AC-08 响应式体验 | **PASS（结构）/ 待 lead 浏览器实测** | 我已验证：四屏顺序、`lg:grid-cols-12`、手机单列、逐时条独立横向滚动、日行 `md:` 切换、`min-w-0`/截断类、无固定宽度≥375px 类、header `flex-wrap`。**未覆盖**：jsdom 不做布局——真实 375px/1280px 溢出、截断错乱、按钮实际可点击需 lead 在浏览器验证；**P1-1 修复后（新增 UV/日照列）必须重测 DailyForecast 在 375/768/1024/1280 的溢出**。 |
| AC-09 工程门禁 | **PASS** | 本轮实测：typecheck 0、test 17 files / 505 passed、build PASS。 |
| F6（PRD 功能，非 AC） | **FAIL（见 P1-1）** | 每日摘要缺最大 UV 与日出日落。 |

---

## 5. 测试质量结论

- **规模与真实性**：505 条（engine 275 / services 124 / components 33 / hooks 24 / 集成 35 / format 14）；连跑两次稳定。**未发现假绿**：无 `.only/.skip/.todo`、无快照型弱断言；engine 单测对公式、边界、G1–G4、安全文案原文均使用**字面常量**断言；services 测试只 mock `fetch`/`geolocation`，storage 走真实 `localStorage`（jsdom）；集成测试 mock `@/services` 仅 3 个函数（`fetchWeatherBundle`/`searchCities`/`getCurrentPositionCity`），其余 `importActual` 保留真实 storage，**engine 完全真实**——mock 边界合理，符合 SPEC §8。
- **零容忍**：每个集成用例 `afterEach` 断言 `console.error` 未调用、无 `unhandledRejection`，防止 React key/act 警告；300ms 防抖用 fake timers 精确测 299/300 ms 边界；竞态用 deferred promise。
- **不足**：见 P2-7（无真实 services 端到端串联、AC-08 仅类名断言、缺 A→B→A、缺 DailyForecast UV/日照断言）。这些让 P1-1 与 P2-2 在 505 全绿下仍漏网，说明“PRD F6 无自动化断言”是测试遗漏的直接体现。

---

## 6. 合并意见

**`CHANGES_REQUESTED`**：必须返修 **P1-1**（见 `T-008`）。P1-1 修复并重跑三条门禁后，其余 P2 不阻塞收尾；建议 lead 同批决定是否采纳 `T-009`（可选 P2 打包：favicon、风向角度、选中小时按时间保存、缓存时钟回拨保护等）。

### 未覆盖项（我没有验证的，交由 lead 最终验收）
1. 真实浏览器 375px/1280px 布局与横向溢出、真实按钮点击与键盘 Tab 顺序；
2. 真实 Open-Meteo 联网耗时与 AC-01 的 3 秒实测记录；
3. 真实浏览器定位授权成功/拒绝两条路径；
4. 屏幕阅读器实际播报效果（仅代码层面审阅 aria 属性）。
