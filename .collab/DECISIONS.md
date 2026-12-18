# 架构决策记录（ADR — Architecture Decision Records）

> 记录项目重大技术选型与契约变更。任何 Coding Agent 如需修订 `docs/SPEC.md` 中的共享类型、API 契约或算法公式，必须先在此追加 ADR。

---

## ADR-001：采用纯前端 React + TypeScript + Vite + Tailwind 架构
- **日期**：2026-12-18
- **状态**：Accepted
- **决策者**：User + Architect
- **背景**：本项目旨在低摩擦验证跨模型、跨 Coding Agent 协同编程，需要零后端运维、开箱即跑、类型边界清晰的技术栈。
- **决策**：采用 Vite + React 18 + TypeScript (`strict: true`) + Tailwind CSS v3 + Vitest，前端直接调用免 Key 公共天气 API。
- **影响**：无服务端代理，API 必须支持浏览器 CORS 且免密；缓存与收藏全部依托浏览器 `localStorage`。

---

## ADR-002：选择 Open-Meteo 三件套作为唯一数据源
- **日期**：2026-12-18
- **状态**：Accepted
- **背景**：常规免费天气 API（如 OpenWeatherMap、和风天气）均需申请 API Key，不利于多 Agent 零配置即开即测；且跑步场景同时需要露点、紫外线、阵风、日出日落与空气质量（PM2.5/O3/US AQI）。
- **决策**：统一采用 Open-Meteo 公共免费接口：
  1. Forecast API (`api.open-meteo.com/v1/forecast`)
  2. Air Quality API (`air-quality-api.open-meteo.com/v1/air-quality`)
  3. Geocoding API (`geocoding-api.open-meteo.com/v1/search`)
- **影响**：
  - 零 API Key，全平台开箱可用。
  - Air Quality 接口预报天数通常短于 Forecast（4~5 天 vs 7 天）且部分字段可能为 `null`，因此在 `SPEC.md` 中规定必须使用 `Promise.allSettled` 独立容错。

---

## ADR-003：城市本地时间采用挂钟 ISO 字符串策略，禁止 UTC 强转
- **日期**：2026-12-18
- **状态**：Accepted
- **背景**：Open-Meteo 在 `timezone=auto` 下返回无时区后缀的城市本地时间（如 `"2026-12-18T14:00"`）。若直接用 `new Date().toISOString()` 会混入浏览器所在时区，在查看跨时区城市（如东京、伦敦、纽约）时导致日出日落与最佳窗口小时错位。
- **决策**：所有时间对齐、小时提取（`extractHHmm`）和 24h 窗口切分一律基于 ISO 本地字符串进行，不得依赖浏览器本地时区偏移。

---

## ADR-004：将轻量格式化工具下沉至 `T-001` 以实现 Wave 1 彻底零耦合并行
- **日期**：2026-12-18
- **状态**：Accepted
- **背景**：UI 组件 `AdvicePanel`（`T-004`）需要实时换算配速折损范围，若直接依赖 `src/engine/paceImpact.ts`（`T-003`），会导致 `T-003` 与 `T-004` 并行开发时出现编译依赖冲突。
- **决策**：将 `formatPace`、`adjustPaceRange`、`formatWindDirection`、`extractHHmm` 等无状态小工具放入 `src/utils/format.ts` 归属 `T-001`。Wave 1 三个任务（`T-002` / `T-003` / `T-004`）由此彻底解耦，可独立编译、单测与构建。

---

## ADR-005：采用“露点 + 气温”双维热负荷模型而非单纯相对湿度
- **日期**：2026-12-18
- **状态**：Accepted
- **背景**：相对湿度受气温影响极大（10°C 时 85% 湿度很舒适，30°C 时 85% 湿度极度危险）。跑步科学界普遍以 **露点温度（Dew Point）** 和 **气温 + 露点之和** 衡量真实排汗散热负荷。
- **决策**：跑步评分的闷热维度以 `dewPointC` 计算，高温高湿配速折损以 `heatLoadIndex = temperatureC + dewPointC` 分级（详见 `docs/SPEC.md` 第 5.2 与 5.6 节）。

---

## ADR-006：补齐评分算法确定性契约（每日评分映射、窗口聚合、黄金用例）
- **日期**：2026-12-18
- **状态**：Accepted
- **决策者**：User + RunCast Lead / DSH
- **背景**：原 5.7 仅写“调用统一扣分逻辑”，每日字段映射、安全封顶与 UV 是否计入未定义；5.3 的窗口聚合字段、同分排序、空输入行为也不完整。不同模型会产出不同分数，违背“确定性纯函数”的前提。
- **决策**：
  - 5.7 每日评分固定映射：代表体感温度 = `(apparentTempMaxC + apparentTempMinC) / 2`；`precipitationSumMm` / `precipitationProbabilityMax` / `windSpeedMaxKmh` / `weatherCode` 分别代入 5.2 对应扣分；**不计算**湿度、AQI、UV 三维；保留天气码与代表体感温度触发的安全封顶。
  - 5.3 明确候选窗口索引、1 小时退化窗口、窗口摘要字段（max/avg 规则）、排序规则、`allWindowsPoor` 空集行为、日照阶段按日期匹配 daily（缺日用 `night`）。
  - 新增 SPEC 5.9 黄金用例：G1–G3 对 `calculateRunScore`，G4 对 `evaluateDailyRunScore`；T-003 必须把它们写成 Vitest 断言（含 factors 扣分数值与 safetyAlert 原文）。
- **影响**：T-003 按 SPEC 5.2/5.3/5.7/5.9 实现；T-006/T-007 用黄金用例核验。

---

## ADR-007：数据层映射、缺失值与定位契约
- **日期**：2026-12-18
- **状态**：Accepted
- **决策者**：User + RunCast Lead / DSH
- **背景**：实测北京 `forecast.current.time = 13:15` 而 `air-quality.current.time = 13:00`；Open-Meteo 没有逆地理编码接口；SPEC 未定义预报数组的 `null` 映射、过期缓存是否回写、AQI 部分为 null 时的可用性。
- **决策**：
  - `CurrentWeather.airQuality` 优先取 AQ 响应的 `current`，缺失/全 null 时回退按小时 Map；`hourly[i].airQuality` 始终按 `hourly.time` 精确匹配。`airQualityAvailable` 仅在 AQ 请求失败或所有字段全 null 时为 false；部分字段 null 保留其余值。
  - Forecast 缺失值：核心字段为 null 丢弃该条记录（current 核心字段缺失则 Forecast 无效），辅助字段 null 按 0 映射；不补造记录；过滤后 hourly/daily 为空视为 Forecast 无效。明确列表见 SPEC 4.5。
  - 缓存：未过期且非强制刷新直接返回；网络成功才写缓存；Forecast 失败可回退任意可解析缓存并置 `fromStaleCache: true`，保留原 `fetchedAt` 且**不回写**；无缓存抛 `WeatherFetchError`（中文 message）。AQ 失败不阻断主数据但使 AQ 置空。
  - `getCurrentPositionCity()` 返回固定格式坐标 City（`coord:<lat.toFixed(2)>_<lon.toFixed(2)>`、`name='当前位置'`、`country='当前定位'`），拒绝授权/不可用/超时/不支持分别 reject 固定中文 Error message。`searchCities` 失败 reject 中文 Error，无结果 `[]`。
  - Forecast / Air Quality / Geocoding 的每次请求各自使用 `AbortController`，10 秒超时。
- **影响**：T-002 按 SPEC 4.4/4.5 实现并覆盖单测；T-005 只展示 `Error.message`，不依赖子类。

---

## ADR-008：UI 边界、逐时详情归属与格式化函数精确口径
- **日期**：2026-12-18
- **状态**：Accepted
- **决策者**：User + RunCast Lead / DSH
- **背景**：DESIGN 的第二屏描述与 `AdvicePanel` 单组件 Props 冲突；逐时详情要求的穿衣/热负荷摘要不在 `HourlyTimeline` Props 中，且组件不得调用 engine；`formatPace` / `adjustPaceRange` 等输出格式未定。
- **决策**：
  - `AdvicePanel` 保持单组件单 Props（卡片内含穿衣 / 补水防晒 / 配速三段）；T-005 把它作为一个栅格项摆放，不同时拆成两张卡。DESIGN 第二屏布局同步修订。
  - `HourlyTimeline`（T-004）只负责横向列表、选中态与基础小时信息；选中小时详情条由 T-005 在 `App.tsx` 中基于 `hours[selectedIndex]` 渲染，可调用 `recommendGear(hour)` / `recommendHydration(hour)` / `calculatePaceImpact(hour.temperatureC, hour.dewPointC)`。
  - `CityManager` 内部负责 300ms 防抖、丢弃过期响应、loading / 无结果 / 失败态；`onSearchCities` 由 T-005 直通 `searchCities` 且不重复防抖；reject 时展示 `error.message`。
  - 精确化 `formatPace`（四舍五入到秒、m:ss、无效返回 `--:--`）、`adjustPaceRange`（minSec/maxSec 取整公式、formattedRange 用 en dash `–` U+2013 无空格、无效 base 返回 `{minSec:0,maxSec:0,formattedRange:'--:--'}`）、`formatWindDirection`（8 方位数组按 `Math.round(deg/45)%8`）、`extractHHmm`（slice(11,16)，长度不足返回 `--:--`）。
  - `recommendGear` 与 `recommendHydration` 的入参类型明确为 `CurrentWeather | HourlyWeather`。
- **影响**：T-001 按 SPEC 5.6 实现 format；T-004 按 SPEC 6 边界实现；T-005 负责所选小时详情条。

---

## ADR-009：工程基座版本锁定与 typecheck 门禁修正
- **日期**：2026-12-18
- **状态**：Accepted
- **决策者**：User + RunCast Lead / DSH
- **背景**：T-001 prompt 未锁依赖主版本，当前 npm 源上最新 Vitest 已到 5.x；实测 TypeScript 5.9.3 下，solution-style tsconfig（`files: []` + references）执行 `tsc --noEmit` 对故意类型错误返回 0（空跑），而 `tsc -b --noEmit` 能正确报错。
- **决策**：
  - T-001 必须将主版本锁定为 React 18.x / ReactDOM 18.x / Vite 5.x（如 ^5.4.21）/ Tailwind CSS 3.x（^3.4.x）/ TypeScript 5.9.x（^5.9.3）/ Vitest 3.x（^3.2.7），并提交 `package-lock.json`；不得安装 React 19、Tailwind 4、Vitest 5。`@testing-library/jest-dom` 须锁 `^6.x`（实测 8.x 要求 Vitest >=5，与 Vitest 3 ERESOLVE）。
  - `package.json` 的 `typecheck` 改为 `"tsc -b --noEmit"`，其余 scripts 不变；构建仍为 `"tsc -b && vite build"`。
  - T-001 必须配置 Vitest：`environment: 'jsdom'`、`globals: true`、`setupFiles: ['./src/test/setup.ts']`、`@` 别名；setup 导入 `@testing-library/jest-dom/vitest`；tsconfig 配好 `vitest/globals` 与 jest-dom 类型，确保组件测试的类型检查可用。
  - T-001 必须做一次 typecheck 探针：在 `src/` 临时写入一个类型错误确认 `npm run typecheck` 退出非 0，随后撤销探针并把结果写入 HANDOFF_LOG。
  - T-001 独占文件补充：`tsconfig.app.json`（若采用 references 结构）、`src/vite-env.d.ts`；`tsconfig.node.json` 仍归 T-001。
- **影响**：SPEC 第 1 节脚本与版本表、TASK_BOARD T-001 同步。

---

## ADR-010：跨模型执行采用 Git 基线 + 每任务独立 worktree + lead 串行合闸
- **日期**：2026-12-18
- **状态**：Accepted
- **决策者**：User + RunCast Lead / DSH
- **背景**：Wave 1 三路并行共享 `.collab/` 状态文件与 npm 构建产物；同一工作目录并发改看板、跑全量 test/build 会互相污染。跨模型实验还需要可追溯的模型—任务—提交对应关系。
- **决策**：
  - `main` 为唯一集成分支与权威记录。lead 先提交基线，再在 `main` 维护合同与状态；每个任务使用独立分支 `task/t-00x` 与独立 worktree `.worktrees/t-00x`（已 gitignore），从当前 `main` 创建。
  - lead 在派发前于 `main` 的 `TASK_BOARD.md` 预登记该任务 `IN_PROGRESS`、Owner（`DSH subagent / <provider/model>`）与 Updated 并提交；执行 Agent 开工前先核对本任务认领信息，缺失则补填后再动代码。
  - Agent 只在自身 worktree 内修改该任务 Owned Files 与 `.collab` 状态文件；按原门禁要求实际运行 `npm run typecheck` / `npm run test` / `npm run build`；结束时更新 TASK_BOARD 本任务行、PROJECT_STATE，按模板追加 HANDOFF_LOG（新增“分支 / 提交”行），并 commit 到自己的分支。禁止 push、禁止直接改 `main` 或其他 worktree。
  - 每个 worktree 的本地 Git 身份为 `T-00x / <模型名>`、邮箱 `t00x@runcast.local`；提交信息前缀 `feat|fix|test|docs|chore(T-00x): ...`。lead 的提交身份为 `RunCast Lead / DSH`。
  - lead 验收：检查 diff 仅落在 Owned Files 与 `.collab/`；在 worktree 复跑全部三条门禁；通过后 `git merge --no-ff task/t-00x -m "merge: T-00x ..."` 合入 `main`。`.collab` 冲突只由 lead 解决并保留全部 handoff；合并后在 `main` 复跑三条门禁。不合格不合并，退回或开返修项。
  - Wave 1 三路各在独立 worktree 跑全量门禁，互不污染；三路全部合入后 lead 在 `main` 统一复跑。下游任务（T-005 等）只能从已合并的 `main` 建 worktree。
  - T-007 改为只读审查（只写 `.collab/REVIEW_REPORT.md` 与 `.collab` 状态文件），不直接修源码；P0/P1 由 lead 在 TASK_BOARD 新增 T-008 返修项并派发修复。T-007 依赖改为 `T-006`（Wave 3 顺序执行）。
  - 新增 lead 维护的 `.collab/DISPATCH_LOG.md`：记录每次派发的 Wave / Task / 模型路由 / 分支 / worktree / 起止时间 / 提交 / 门禁结果。
  - `PROTOCOL.md` 增加 §7 并行执行细则；HANDOFF_LOG 模板增加“分支 / 提交”一行。
- **影响**：本 ADR 之后所有任务按此模式派发与记录。

---

## ADR-011：PRD/DESIGN 与 SPEC 口径对齐（不改产品范围）
- **日期**：2026-12-18
- **状态**：Accepted
- **决策者**：User + RunCast Lead / DSH
- **决策**：
  - 光线标签统一为 SPEC 5.3 四值：`"晨跑 · 日出光线"` / `"白天"` / `"傍晚 · 日落前后"` / `"夜跑 · 建议反光装备"`。
  - 页面展示的 `gradeLabel` 以 SPEC 5.1 为准（PRD 括号中的体验说明不算标签）。
  - PRD “点击或悬停”统一为“点击/轻点选中”；不要求悬停交互。
  - AC-01 的“3 秒内展示”改为：首次打开立即展示骨架屏；在本项目本机网络环境下（实测 Open-Meteo 约 1–2 秒）作为人工实测目标，3 秒不是自动化硬断言；慢网/失败走缓存或错误重试降级路径并把耗时记入验收记录。
  - AC-07 的定位自动化验收允许 mock `navigator.geolocation`；真实浏览器人工核验授权成功与拒绝提示两条路径。
  - T-006 的验收覆盖面统一为 AC-01 ~ AC-09（含工程门禁）。
- **影响**：PRD、DESIGN、TASK_BOARD、KICKOFF_PROMPTS 同步措辞；不新增功能。

---

## ADR-012：worktree 移出仓库目录，避免主分支测试重复扫描
- **日期**：2026-12-18
- **状态**：Accepted
- **决策者**：User + RunCast Lead / DSH
- **背景**：ADR-010 初版把 worktree 放在仓内 `.worktrees/t-00x`（已 gitignore）。T-001 合入 main 后，在 main 跑 `npm run test` 发现 Vitest 扫描到了 `.worktrees/t-001/src/utils/__tests__/format.test.ts`，出现 2 个测试文件、28 条重复用例（14 正式 + 14 worktree 副本）。这会污染各分支门禁计数，并把并行 worktree 里的半成品测试泄漏到 main/test 结果中。
- **决策**：worktree 统一改放仓库外同级目录 `D:\github\runcast-wt\t-00x`；分支名 `task/t-00x` 不变。已创建的 `t-001` 用 `git worktree move` 迁移。后续 lead 依此路径建 worktree 并在 DISPATCH_LOG 记录（旧 `.worktrees/` 的 gitignore 保留为历史、不再使用）。本 ADR 仅修订 ADR-010 的 worktree 物理路径，其余规则不变。
- **影响**：迁移后 main 的 `npm run test` 恢复为 1 个测试文件 / 14 passed；worktree 的 `.git` 指针自动更新；后续子 Agent 的 prompt 使用新路径 `D:\github\runcast-wt\t-00x`。

---

## ADR-013：PRD F6 每日摘要补回「最大 UV、日出日落」（修订 DESIGN §3 第四屏）
- **日期**：2026-12-18
- **状态**：Accepted
- **决策者**：User + RunCast Lead / DSH
- **背景**：T-007 独立审查 P1-1 发现，PRD F6（Approved 基线）要求 7 日跑步预报每日摘要包含「最大 UV、日出日落时间」，但 DESIGN §3 第四屏列清单漏写这两项，T-004 依 DESIGN 实现后 `DailyForecast` 未展示；ADR-011 对齐时也漏掉了此处。SPEC §6 的 Props 为 `{ days: DailyRunAssessment[] }`，其中 `day: DailyWeather` 已含 `uvIndexMax`、`sunrise`、`sunset`，Props 不需要改。
- **决策**：
  - 保持产品范围（PRD F6 不缩水），不改 `DailyRunAssessment`/Props/类型/engine/services；只改 `DailyForecast` 渲染并补测试。
  - `DailyForecast` 每行新增两项信息：
    1. **最大 UV**：显示 `day.uvIndexMax`（最多 1 位小数）+ 等级文字（低 / 中等 / 高 / 极高，分档沿用 SPEC 5.5 的 UV 阈值：`<3` 低、`3–<6` 中等、`6–<8` 高、`>=8` 极高；缺失显示 `--`），不得只靠颜色。
    2. **日出–日落**：`extractHHmm(sunrise)–extractHHmm(sunset)`（en dash，缺失项用 `--:--`）。
  - 桌面（`md:`）保持表格行并新增列/信息；1024px 不得横向溢出；手机卡片行用 `flex-wrap` 追加，不得只在桌面显示；`tabular-nums`，辅助文字不小于 `text-xs`，`aria-hidden` 表头同步更新。
  - 同步修订 `docs/DESIGN.md` §3 第四屏列清单，并在 `docs/SPEC.md` 第 6 节边界归属补一条说明（Props 不变）。
- **影响**：T-008 的 Owned Files 为 `src/components/DailyForecast.tsx`、`src/components/__tests__/timeline-daily.test.tsx`（必要时 `fixtures.ts`）、`src/__tests__/App.integration.test.tsx`（仅增补 daily 区断言）；验收见 TASK_BOARD T-008 与 REVIEW_REPORT P1-1。

---

### ADR-014：T-009 与原架构师复审 P2 收尾契约对齐
- **日期**：2026-12-18
- **状态**：Accepted
- **决策人**：Original Architect（Antigravity / Gemini）
- **背景**：原架构师独立复审（`.collab/ARCHITECT_REVIEW.md`）结论为 `通过`，同时识别出 6 条非阻塞 P2 级优化项（含 `gearAdvisor` 文案反转、UV 4/5 档双口径、`SPEC 4.5.2` vs `4.4.2` 措辞冲突、高纬度日出边界、`useWeatherData` 缓存意图与协作日志时间戳漂移）；用户确认将 T-007 遗留的 `T-009`（7 条 P2）与本次 6 条 P2 一并完成完整收尾。
- **决定**：
  1. **Forecast 当前小时对齐与缓存安全（`SPEC 4.5.2` / `4.5.3`）**：4.5.2 统一按 4.4.2 兜底对齐（仅过滤后 `hourly`/`daily` 为空判无效）；`isWeatherCacheFresh` 增加时钟回拨保护 `0 <= now - savedAt < 600_000`；写入新缓存前清理超过 24 小时或损坏的旧天气缓存条目，保护 `localStorage` 配额并保留 24 小时内过期缓存用于离线回退。
  2. **窗口连续性与高纬度日出边界（`SPEC 5.3`）**：2 小时窗口候选校验 `h[i+1].time === addOneHourIso(h[i].time)`，跳过因缺小时导致的不连续配对；光线阶段判定改为先判 `night`（`< sunrise - 30min` 或 `>= sunset + 45min`），再判 `evening`、`morning`（`dayStart = Math.max(09:30, sunrise)`）、`daytime`，消除高纬度冬季日出晚于 `09:30` 时的区间反转。
  3. **全应用统一 UV 4 档分级与 AQI 101–150 术语（`SPEC 5.5` / `5.6`）**：在 `src/utils/format.ts` 新增公共函数 `getUvLevelLabel(uvIndex)`（`<3 低 / <6 中等 / <8 高 / >=8 极高`），供 `WeatherMetricsGrid`、`DailyForecast` 与 `hydration.ts` 共用；引擎 `runningScore.ts` 的 US AQI 101–150 因子说明统一使用「轻度敏感」，与 PRD F5 和 `AirQualityCard` 保持一致。
  4. **交互与无障碍收尾**：`App.tsx` 选中小时改按 `{ cityId, time }` 保存并在切换城市时清空（消除 A→B→A 回弹与刷新错位），选中小时详情条增加 `aria-live="polite"`；`ScoreGauge` 直接展示前 1–2 个扣分因子的中文 `detail` 方便触屏阅读；`WeatherMetricsGrid` 风向补充角度（`方位 · N°`）；`CityManager` 增加弹窗键盘焦点陷阱与 `44×44px` 触控目标，`index.html` 增加内联 SVG favicon 消除 404。
- **影响**：无破坏性 Props 或外部类型变更，不新增第三方依赖，全面关闭 T-007 与原架构师复审的全部 13 条 P2。
