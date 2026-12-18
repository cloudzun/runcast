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
