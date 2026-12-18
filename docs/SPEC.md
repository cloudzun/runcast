# RunCast — 技术规格与模块契约文档（SPEC）

- **文档版本**：v1.0
- **地位**：**强契约文档**。所有 Coding Agent 必须严格遵守本文档中的类型名、导出符号、API 解析规则与算法公式，以确保 `T-002` / `T-003` / `T-004` 并行开发后可在 `T-005` 零冲突无缝集成。
- **契约修订流程**：如确需变更接口或公式，须先在 `.collab/DECISIONS.md` 追加 ADR 并同步修订本文档。

---

## 1. 技术栈与工程约束

| 维度 | 选型与要求 |
| :--- | :--- |
| 运行时与构建 | Node.js >= 18，Vite 5+，`@vitejs/plugin-react` |
| 语言与类型 | TypeScript 5+，**必须**开启 `"strict": true`、`"noUnusedLocals": true`、`"noUnusedParameters": true` |
| UI 与样式 | React 18 + Tailwind CSS v3 + `lucide-react` 图标库 |
| 单元测试 | Vitest + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom` |
| HTTP 客户端 | 原生 `fetch`（禁止引入 axios 等冗余依赖） |
| 路径别名 | `@/*` 映射到 `src/*`（在 `tsconfig.json`、`vite.config.ts`、`vitest.config.ts` 三处保持一致） |

### 必需的 `package.json` Scripts
```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

---

## 2. 项目目录结构与依赖分层

```text
src/
├── types/                        # [T-001] 公共领域契约（零业务依赖）
│   ├── city.ts
│   ├── weather.ts
│   ├── running.ts
│   └── index.ts
├── constants/                    # [T-001] 静态常量与查表（仅依赖 types）
│   ├── cities.ts                 # 预设热门城市（8个）与默认城市
│   ├── wmoCodes.ts               # WMO 天气码 -> 中文描述 & 图标类型映射
│   └── index.ts
├── utils/                        # [T-001] 轻量无状态格式化工具（零业务依赖，供 T-002/003/004 并行共用）
│   └── format.ts                 # formatPace / adjustPaceRange / formatWindDirection / extractHHmm
├── services/                     # [T-002] 数据获取与缓存层（仅依赖 types / constants / utils）
│   ├── openMeteo.ts              # Forecast + Air Quality 请求、合并、10分钟缓存、降级
│   ├── geocoding.ts              # 城市搜索与浏览器定位封装
│   ├── storage.ts                # localStorage 收藏城市/上次城市/缓存安全读写
│   ├── index.ts
│   └── __tests__/
│       ├── openMeteo.test.ts
│       ├── geocoding.test.ts
│       └── storage.test.ts
├── engine/                       # [T-003] 跑步智能算法引擎（纯函数，仅依赖 types / constants）
│   ├── runningScore.ts           # 实时/逐时跑步适宜度评分 + 7日评分
│   ├── bestWindows.ts            # 未来 24h Top 3 最佳开跑窗口算法
│   ├── gearAdvisor.ts            # 智能分层穿衣与配件建议
│   ├── hydration.ts              # 补水与防晒建议
│   ├── paceImpact.ts             # 高温高湿热负荷与配速折损计算器
│   ├── index.ts                  # 统一聚合入口 evaluateRunOverview()
│   └── __tests__/
│       ├── runningScore.test.ts
│       ├── bestWindows.test.ts
│       ├── gearAdvisor.test.ts
│       ├── hydration.test.ts
│       └── paceImpact.test.ts
├── components/                   # [T-004] 纯展示 UI 组件（仅依赖 types / constants / utils，严禁直接调用 services 或 engine）
│   ├── ui/
│   │   ├── Skeleton.tsx
│   │   └── GradeBadge.tsx
│   ├── ScoreGauge.tsx
│   ├── BestWindowCard.tsx
│   ├── AdvicePanel.tsx
│   ├── AirQualityCard.tsx
│   ├── WeatherMetricsGrid.tsx
│   ├── HourlyTimeline.tsx
│   ├── DailyForecast.tsx
│   ├── CityManager.tsx
│   └── index.ts
├── hooks/                        # [T-005] 状态编排 Hooks（连接 services + engine）
│   ├── useCities.ts
│   └── useWeatherData.ts
├── __tests__/                    # [T-006] 端到端集成测试
│   └── App.integration.test.tsx
├── App.tsx                       # [T-005] 页面总装
├── main.tsx                      # [T-005] React 挂载入口
└── index.css                     # [T-005] Tailwind 指令与全局样式
```

**分层铁律**：
- `engine/*` 必须是 **100% 纯函数**（无网络请求、无 DOM、无 `localStorage`、不隐式读取系统当前时间 `new Date()`，时间一律由参数传入）。
- `components/*` 必须是 **受控展示组件**，数据通过 Props 传入，用户操作通过回调上抛，严禁在组件内直接 `fetch` 或读写 `localStorage`。

---

## 3. 共享 TypeScript 契约（`src/types/*`）

> `T-001` 必须严格按以下定义创建类型文件；后续任务不得随意改名或删除字段。

### 3.1 `src/types/city.ts`
```ts
export interface City {
  /** 稳定唯一标识，格式如 "preset:beijing" 或 "geo:1816670" 或 "coord:39.90_116.41" */
  id: string;
  /** 展示名，如 "北京" */
  name: string;
  /** 省/州/直辖市，如 "北京市"、"广东省" */
  admin1?: string;
  /** 国家名，如 "中国"、"日本" */
  country: string;
  /** ISO 国家码，如 "CN" */
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}
```

### 3.2 `src/types/weather.ts`
```ts
export type WeatherIconKind =
  | 'sun'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy-rain'
  | 'freezing-rain'
  | 'snow'
  | 'thunderstorm';

export interface WmoWeatherInfo {
  code: number;
  label: string;
  icon: WeatherIconKind;
  isPrecipitation: boolean;
  isSevere: boolean;
}

export interface AirQualityPoint {
  /** 美国标准 AQI (0-500)，数据缺失时为 null */
  usAqi: number | null;
  /** 欧洲标准 AQI，数据缺失时为 null */
  europeanAqi: number | null;
  /** PM2.5 (µg/m³) */
  pm25: number | null;
  /** PM10 (µg/m³) */
  pm10: number | null;
  /** 臭氧 O3 (µg/m³) */
  ozone: number | null;
}

export interface CurrentWeather {
  /** 城市本地时间 ISO 字符串，如 "2026-12-18T14:00" */
  time: string;
  temperatureC: number;
  apparentTemperatureC: number;
  relativeHumidity: number;
  dewPointC: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  /** 0-360 度 */
  windDirectionDeg: number;
  precipitationMm: number;
  precipitationProbability: number;
  uvIndex: number;
  weatherCode: number;
  isDay: boolean;
  airQuality: AirQualityPoint | null;
}

export interface HourlyWeather {
  /** 城市本地时间 ISO 字符串，如 "2026-12-18T15:00" */
  time: string;
  temperatureC: number;
  apparentTemperatureC: number;
  relativeHumidity: number;
  dewPointC: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  windDirectionDeg: number;
  precipitationMm: number;
  precipitationProbability: number;
  uvIndex: number;
  weatherCode: number;
  isDay: boolean;
  airQuality: AirQualityPoint | null;
}

export interface DailyWeather {
  /** 城市本地日期，如 "2026-12-18" */
  date: string;
  weatherCode: number;
  tempMaxC: number;
  tempMinC: number;
  apparentTempMaxC: number;
  apparentTempMinC: number;
  /** 本地 ISO 字符串，如 "2026-12-18T07:32" */
  sunrise: string;
  /** 本地 ISO 字符串，如 "2026-12-18T16:52" */
  sunset: string;
  uvIndexMax: number;
  precipitationSumMm: number;
  precipitationProbabilityMax: number;
  windSpeedMaxKmh: number;
}

export interface WeatherBundle {
  city: City;
  timezone: string;
  /** 数据实际拉取时间（Unix 毫秒时间戳） */
  fetchedAt: number;
  /** 是否命中降级过期缓存 */
  fromStaleCache: boolean;
  /** AQI 接口是否降级失败（失败时为 false，不影响天气主数据） */
  airQualityAvailable: boolean;
  current: CurrentWeather;
  /** 至少包含从当前小时起的未来 24 小时（推荐保留 API 返回的完整逐时数组，筛选逻辑由 engine 处理） */
  hourly: HourlyWeather[];
  /** 未来 7 天（含今天） */
  daily: DailyWeather[];
}
```

### 3.3 `src/types/running.ts`
```ts
export type RunGrade = 'excellent' | 'good' | 'fair' | 'poor' | 'danger';

export type FactorSeverity = 'positive' | 'neutral' | 'warning' | 'danger';

export type FactorCategory =
  | 'thermal'
  | 'humidity'
  | 'precipitation'
  | 'wind'
  | 'airQuality'
  | 'uv';

export interface RunFactor {
  category: FactorCategory;
  label: string;
  /** 该项扣分值（>=0；0 表示无扣分或加分亮点） */
  penalty: number;
  severity: FactorSeverity;
  detail: string;
}

export interface RunScoreResult {
  /** 最终分数 0-100（整数） */
  score: number;
  grade: RunGrade;
  gradeLabel: string;
  /** 一句话跑者建议 */
  summary: string;
  /** 触发极端安全熔断时的红色警示文案，正常时为 null */
  safetyAlert: string | null;
  /** 按影响程度排序的关键因子 */
  factors: RunFactor[];
}

export type DaylightPhase = 'morning' | 'daytime' | 'evening' | 'night';

export interface BestRunWindow {
  /** 窗口起始 ISO 本地时间，如 "2026-12-18T06:00" */
  startTime: string;
  /** 窗口结束 ISO 本地时间（展示用，通常为起始 +2 小时），如 "2026-12-18T08:00" */
  endTime: string;
  /** 窗口平均跑指 0-100（整数） */
  score: number;
  grade: RunGrade;
  gradeLabel: string;
  daylightPhase: DaylightPhase;
  daylightLabel: string;
  avgTempC: number;
  avgApparentTempC: number;
  maxPrecipProb: number;
  avgWindSpeedKmh: number;
  maxUsAqi: number | null;
  /** 一句话推荐理由 */
  reason: string;
}

export interface GearRecommendation {
  /** 跑步等效体感说明 */
  headline: string;
  tops: string[];
  bottoms: string[];
  accessories: string[];
  /** 固定提醒：开跑 10 分钟身体升温说明 + 特殊天气提示 */
  tip: string;
}

export interface HydrationAdvice {
  /** 建议补水区间，如 "400–600 ml/小时" */
  waterPerHourMl: string;
  needElectrolytes: boolean;
  electrolyteNote: string;
  uvLevelLabel: string;
  sunProtectionNote: string;
}

export type HeatStressLevel = 'none' | 'mild' | 'moderate' | 'high' | 'extreme';

export interface PaceImpactResult {
  /** 热负荷指数 = 气温(°C) + 露点(°C) */
  heatLoadIndex: number;
  level: HeatStressLevel;
  levelLabel: string;
  /** 预计配速衰减百分比区间，如 [2, 4] 表示预计慢 2%–4% */
  slowdownPctRange: [number, number];
  /** 简短文字提示 */
  advice: string;
}

export interface HourlyRunAssessment {
  hour: HourlyWeather;
  scoreResult: RunScoreResult;
  daylightPhase: DaylightPhase;
}

export interface DailyRunAssessment {
  day: DailyWeather;
  score: number;
  grade: RunGrade;
  gradeLabel: string;
}

export interface RunOverview {
  currentScore: RunScoreResult;
  bestWindows: BestRunWindow[];
  /** 当未来 24h 所有窗口最高分 < 45 时为 true */
  allWindowsPoor: boolean;
  gear: GearRecommendation;
  hydration: HydrationAdvice;
  paceImpact: PaceImpactResult;
  /** 从当前小时起的未来 24 小时逐时评估（最多 24 项） */
  next24Hours: HourlyRunAssessment[];
  dailyAssessments: DailyRunAssessment[];
}
```
*(注意：在 `src/types/running.ts` 中需 `import type { DailyWeather, HourlyWeather } from './weather';`)*

---

## 4. Open-Meteo 公共免费 API 契约（`T-002` 实现）

所有接口均**免 API Key**、支持 HTTPS 与浏览器 CORS。

### 4.1 预报接口（Forecast API）
- **Endpoint**: `https://api.open-meteo.com/v1/forecast`
- **必传 Query Params**:
  - `latitude`: number
  - `longitude`: number
  - `current`: `temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m`
  - `hourly`: `temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day`
  - `daily`: `weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max`
  - `timezone`: `auto`
  - `forecast_days`: `7`

### 4.2 空气质量接口（Air Quality API）
- **Endpoint**: `https://air-quality-api.open-meteo.com/v1/air-quality`
- **必传 Query Params**:
  - `latitude`: number
  - `longitude`: number
  - `current`: `us_aqi,european_aqi,pm2_5,pm10,ozone`
  - `hourly`: `us_aqi,european_aqi,pm2_5,pm10,ozone`
  - `timezone`: `auto`
  - `forecast_days`: `5`

### 4.3 城市搜索接口（Geocoding API）
- **Endpoint**: `https://geocoding-api.open-meteo.com/v1/search`
- **Query Params**:
  - `name`: string（trim 后长度 < 2 时直接返回 `[]`，不发请求）
  - `count`: `8`
  - `language`: `zh`
  - `format`: `json`
- **结果映射**：`results` 可能不存在（无匹配时 API 省略该字段），须安全处理返回 `[]`。`City.id` 设为 `geo:${item.id}`。

### 4.4 时间对齐与关键边界规则（防坑指南）
1. **禁止用 `toISOString()` 处理城市本地时间**：Open-Meteo 在 `timezone=auto` 下返回形如 `"2026-12-18T14:15"`（`current.time`）与 `"2026-12-18T14:00"`（`hourly.time`）的城市本地挂钟字符串。
2. **当前小时对齐**：将 `current.time` 截断到小时前缀 `current.time.slice(0, 13) + ':00'`，在 `hourly.time` 中找到对应索引 `idx`（若找不到则取首个 `>=` 当前时间的索引或 `0`），用该小时的 `dew_point_2m`、`uv_index`、`precipitation_probability` 补全 `CurrentWeather`。
3. **AQI 独立容错（`Promise.allSettled`）**：
   - Forecast 与 Air Quality 并行发出。
   - 若 Forecast 失败：尝试返回该城市的过期本地缓存（设 `fromStaleCache: true`）；若无缓存则抛出带中文说明的 `WeatherFetchError`。
   - 若 Air Quality 失败或返回字段全为 `null`：**不得失败退出**，设 `airQualityAvailable: false`，所有 `airQuality` 置 `null`。
   - 逐时 AQI 对齐：使用 `Map<string, AirQualityPoint>` 按 `hourly.time` 字符串精确匹配，匹配不到的未来小时（如第 6–7 天）置为 `null`。
4. **缓存策略**：
   - 缓存键：`runcast:weather_cache:v1:${city.id}`
   - 有效期（TTL）：**10 分钟（600,000 ms）**。
   - `fetchWeatherBundle(city, options?: { forceRefresh?: boolean })`：未强制刷新且缓存未过期时直接返回缓存；强制刷新或过期时拉取网络并回写缓存。
5. **请求超时**：使用 `AbortController` 为每次网络请求设置 10 秒超时。

---

## 5. 跑步智能算法引擎精确规格（`T-003` 实现）

所有算法均为**确定性纯函数**，确保相同输入在不同模型实现下产生一致、可单测验证的结果。

### 5.1 评分等级映射（通用）
| 分数区间 | `RunGrade` | `gradeLabel` |
| :--- | :--- | :--- |
| `85–100` | `'excellent'` | `'极佳'` |
| `70–84` | `'good'` | `'适宜'` |
| `55–69` | `'fair'` | `'一般'` |
| `35–54` | `'poor'` | `'较差'` |
| `0–34` | `'danger'` | `'不建议'` |

### 5.2 实时/逐时跑步适宜度评分：`calculateRunScore(point)`
输入接受 `CurrentWeather | HourlyWeather`（结构兼容）。
基础分 **100 分**，按以下 6 个维度逐项扣分，最后应用安全熔断并截断到 `[0, 100]` 四舍五入取整：

1. **体感温度扣分（`thermal`，以 `apparentTemperatureC` 为准，跑者最佳区间 `8°C ~ 16°C`）**：
   - `8 <= T <= 16`：扣 `0` 分（`positive`，`"体感舒适，处于跑步黄金温区"`）
   - `16 < T <= 22`：扣 `Math.round((T - 16) * 1.5)` 分（最多 9 分）
   - `22 < T <= 28`：扣 `9 + Math.round((T - 22) * 3)` 分（最多 27 分）
   - `28 < T <= 34`：扣 `27 + Math.round((T - 28) * 4.5)` 分（最多 54 分）
   - `T > 34`：扣 `60` 分
   - `2 <= T < 8`：扣 `Math.round((8 - T) * 1.8)` 分（最多 11 分）
   - `-5 <= T < 2`：扣 `11 + Math.round((2 - T) * 3)` 分（最多 32 分）
   - `T < -5`：扣 `32 + Math.min(28, Math.round((-5 - T) * 3.5))` 分（最多 60 分）

2. **露点/闷热扣分（`humidity`，以 `dewPointC` 为准，比单纯相对湿度更科学）**：
   - `dewPointC <= 13`：扣 `0` 分
   - `13 < dewPointC <= 18`：扣 `Math.round((dewPointC - 13) * 1.6)` 分（最多 8 分）
   - `18 < dewPointC <= 22`：扣 `8 + Math.round((dewPointC - 18) * 3)` 分（最多 20 分）
   - `dewPointC > 22`：扣 `20 + Math.min(15, Math.round((dewPointC - 22) * 3.5))` 分（最多 35 分）

3. **降水与恶劣天气扣分（`precipitation`，结合 `weatherCode`、`precipitationMm`、`precipitationProbability`）**：
   - 雷暴（WMO `95, 96, 99`）：扣 `70` 分
   - 冻雨（WMO `56, 57, 66, 67`）：扣 `65` 分
   - 大雨/暴雨/暴雪（WMO `65, 75, 82, 86` 或 `precipitationMm >= 5`）：扣 `45` 分
   - 中雨/中雪（WMO `63, 73, 81` 或 `precipitationMm >= 1.5`）：扣 `28` 分
   - 小雨/毛毛雨/小雪（WMO `51, 53, 55, 61, 71, 77, 80, 85` 或 `precipitationMm > 0`）：扣 `14` 分
   - 无实况降水但降水概率较高：
     - `precipitationProbability >= 70`：扣 `16` 分
     - `precipitationProbability >= 40`：扣 `8` 分
     - 其余：扣 `0` 分

4. **风速与阵风扣分（`wind`，取有效风速 `effectiveWind = Math.max(windSpeedKmh, windGustsKmh * 0.75)`）**：
   - `<= 15 km/h`：扣 `0` 分
   - `15 < w <= 25`：扣 `6` 分
   - `25 < w <= 35`：扣 `15` 分
   - `35 < w <= 45`：扣 `26` 分
   - `w > 45`：扣 `40` 分

5. **空气质量扣分（`airQuality`，以 `airQuality?.usAqi` 为主，缺失时扣 `0` 分且不报错）**：
   - `usAqi == null`：扣 `0` 分（因子说明「空气质量暂缺，未计入扣分」）
   - `usAqi <= 50`：扣 `0` 分（`positive`，`"空气质量优，呼吸畅快"`）
   - `51 <= usAqi <= 100`：扣 `8` 分
   - `101 <= usAqi <= 150`：扣 `25` 分
   - `151 <= usAqi <= 200`：扣 `45` 分
   - `usAqi > 200`：扣 `70` 分
   - **臭氧附加提醒**：若 `ozone != null && ozone >= 160`（µg/m³），额外扣 `8` 分并在因子 detail 中注明「臭氧偏高，易刺激呼吸道」。

6. **紫外线扣分（`uv`，仅在 `isDay === true` 时生效）**：
   - `uvIndex < 6`：扣 `0` 分
   - `6 <= uvIndex < 8`：扣 `5` 分
   - `8 <= uvIndex < 11`：扣 `10` 分
   - `uvIndex >= 11`：扣 `16` 分

7. **安全硬熔断（Safety Guardrail）** — 满足任意一条时，触发 `safetyAlert` 并将最终 `score` 强制封顶（`Math.min(score, cap)`）：
   - 雷暴（WMO `95, 96, 99`）→ 封顶 `20`，警示：`"当前有雷暴天气，严禁户外跑步，请改室内训练或休息。"`
   - 冻雨（WMO `56, 57, 66, 67`）→ 封顶 `22`，警示：`"当前有冻雨，路面结冰极易滑倒，强烈不建议户外跑步。"`
   - 空气严重污染（`usAqi != null && usAqi > 200`）→ 封顶 `25`，警示：`"空气重度及以上污染（US AQI > 200），户外大口呼吸风险极高，建议改用室内跑步机。"`
   - 极端高温（`apparentTemperatureC >= 38`）→ 封顶 `25`，警示：`"体感温度达到极端高温（≥38°C），中暑热射病风险极高，请勿户外跑步。"`
   - 极端严寒（`apparentTemperatureC <= -18`）→ 封顶 `28`，警示：`"极端严寒（体感 ≤ -18°C），存在冻伤与冷空气气道痉挛风险，建议转室内。"`

### 5.3 未来 24 小时最佳开跑窗口：`findBestRunWindows(next24Hours, daily)`
- 取从当前小时起的最多 24 小时逐时评估（`next24Hours`）。
- 使用 **2 小时滑动窗口**（索引 `i` 与 `i + 1`，当数组长度仅有 1 时退化为 1 小时）：
  - 窗口评分 = 两小时评分的算术平均（四舍五入），若任一小时触发 `safetyAlert` 则该窗口评分额外惩罚至 `Math.min(avg, 25)`。
  - `startTime = h[i].time`，`endTime = addOneHourIso(h[i+1].time)`（即跨度 2 小时，如 `06:00` 到 `08:00`）。
- 按窗口评分降序排列（同分时优先降水概率低、再优先更早时间），贪心挑选最多 **3 个互不重叠**的窗口（即两窗口起始索引差 `>= 2`）。
- **光线阶段判定（`daylightPhase`）**：用当天 `daily` 的 `sunrise` / `sunset` 比较 `startTime` 的 `HH:mm`：
  - `sunrise - 30min` 至 `09:30`：`morning`（`"晨跑 · 日出光线"`）
  - `09:30` 至 `sunset - 60min`：`daytime`（`"白天"`）
  - `sunset - 60min` 至 `sunset + 45min`：`evening`（`"傍晚 · 日落前后"`）
  - 其余时段：`night`（`"夜跑 · 建议反光装备"`）
- 若所有入选窗口最高分 `< 45`，设置 `allWindowsPoor: true`。

### 5.4 智能穿衣建议：`recommendGear(current)`
以 `apparentTemperatureC` 为主温度，叠加风速、降水、白天/夜间与 UV 条件：
- `>= 24°C`：上装 `['超轻透气背心', '或网眼速干短袖']`，下装 `['竞赛开衩短裤 / 轻量短裤']`
- `18°C ~ 23.9°C`：上装 `['透气速干短袖']`，下装 `['常规运动短裤']`
- `12°C ~ 17.9°C`：上装 `['速干短袖 或 轻薄速干长袖']`，下装 `['运动短裤 或 半弹紧身短裤']`
- `6°C ~ 11.9°C`：上装 `['速干长袖', '可选轻量防风马甲']`，下装 `['运动短裤 或 九分紧身裤']`
- `0°C ~ 5.9°C`：上装 `['保暖速干长袖打底', '轻量防风夹克']`，下装 `['运动长裤 / 抓绒紧身裤']`，配件追加 `薄跑步手套`、`护耳发带/针织帽`
- `< 0°C`：上装 `['保暖排汗内层', '抓绒中层 / 防风软壳外套']`，下装 `['加厚防风保暖紧身裤']`，配件追加 `防风手套`、`保暖帽`、`防风脖套（防冷空气呛喉）`
- **叠加配件规则**：
  - 降水（`precipitationMm > 0` 或 `precipitationProbability >= 50`）：追加 `带檐防雨帽（防止雨水进眼）`、`超轻透气防泼水风壳`
  - 大风（`windSpeedKmh >= 22` 且温度 `< 18°C`）：追加 `轻量防风皮肤衣`
  - 强紫外线（`isDay && uvIndex >= 6`）：追加 `空顶遮阳帽`、`防滑运动墨镜`
  - 夜间（`!isDay`）：追加 `反光条/亮色上衣`、`夜跑警示灯或头灯`

### 5.5 补水与防晒建议：`recommendHydration(current)`
- **每小时补水**（结合 `temperatureC` 与 `dewPointC`）：
  - `temperatureC >= 28` 或 `dewPointC >= 20`：`600–850 ml/小时`，`needElectrolytes: true`（提示每 45 分钟补充电解质水或盐丸）
  - `temperatureC >= 22` 或 `dewPointC >= 16`：`450–650 ml/小时`，`needElectrolytes: true`（超过 60 分钟长距离建议补充电解质）
  - `temperatureC >= 12`：`300–500 ml/小时`，`needElectrolytes: false`（超过 75 分钟长跑再补电解质）
  - `< 12°C`：`200–350 ml/小时`，`needElectrolytes: false`（低温口渴感钝化，跑超 1 小时仍需小口规律补水）
- **UV 防晒**：
  - `!isDay || uvIndex < 3`：`低`（无需防晒）
  - `3 <= uvIndex < 6`：`中等`（建议涂抹轻薄防汗防晒霜或戴帽）
  - `6 <= uvIndex < 8`：`高`（建议 SPF50+ 运动防汗防晒霜 + 遮阳帽 + 墨镜）
  - `uvIndex >= 8`：`极高`（强烈建议避开 11:00–15:00 暴晒时段，做好全面物理防晒）

### 5.6 高温高湿配速折损：`calculatePaceImpact(temperatureC, dewPointC)` + `adjustPaceSeconds`
- **核心指标**：`heatLoadIndex = Math.round((temperatureC + dewPointC) * 10) / 10`（单位 °C 之和，对应跑步界通用的 Temp + Dew Point 换算，原华氏 100/120/140/160 约等价于摄氏 20/31/42/53，采用精确摄氏区间）：
  - `heatLoadIndex < 30`：`none`（舒适），`slowdownPctRange: [0, 0]`，`"散热条件极佳，可按既定目标配速执行训练。"`
  - `30 <= heatLoadIndex < 38`：`mild`（轻度热负荷），`slowdownPctRange: [1, 3]`，`"略感闷热，长距离建议放慢 1%–3% 配速并关注心率。"`
  - `38 <= heatLoadIndex < 44`：`moderate`（中度热负荷），`slowdownPctRange: [3, 6]`，`"排汗蒸发受阻，建议主动降速 3%–6%，改用体感/心率控速。"`
  - `44 <= heatLoadIndex < 50`：`high`（高度热负荷），`slowdownPctRange: [6, 10]`，`"高热高湿易引发心率漂移，强烈建议降速 6%–10% 并缩短间歇时长。"`
  - `heatLoadIndex >= 50`：`extreme`（极高热风险），`slowdownPctRange: [10, 15]`，`"中暑风险极高，不建议冲配速或长距离，建议改室内跑步机。"`
- **辅助导出函数**（定义在 `src/utils/format.ts` 由 `T-001` 创建，并由 `src/engine/paceImpact.ts` re-export，保证 `T-003` 与 `T-004` 完全独立并行编译）：
  ```ts
  export function adjustPaceRange(
    basePaceSecondsPerKm: number,
    slowdownPctRange: [number, number]
  ): { minSec: number; maxSec: number; formattedRange: string };

  export function formatPace(secondsPerKm: number): string; // 例：330 -> "5:30"
  export function formatWindDirection(deg: number): string;  // 例：0 -> "北风", 90 -> "东风"
  export function extractHHmm(isoLocalTime: string): string; // 例："2026-12-18T07:32" -> "07:32"
  ```

### 5.7 每日跑步评级：`evaluateDailyRunScore(day)`
用于 7 日预报：以 `(day.apparentTempMaxC + day.apparentTempMinC) / 2` 作为代表体感温度，结合 `day.precipitationProbabilityMax`、`day.precipitationSumMm`、`day.windSpeedMaxKmh`、`day.weatherCode` 调用统一扣分逻辑产出 `DailyRunAssessment`。

### 5.8 统一聚合入口：`evaluateRunOverview(bundle)`
在 `src/engine/index.ts` 导出 `evaluateRunOverview(bundle: WeatherBundle): RunOverview`，一次性计算 `currentScore`、`next24Hours`（从 `bundle.current.time` 所在小时向后截取最多 24 条）、`bestWindows`、`allWindowsPoor`、`gear`、`hydration`、`paceImpact`、`dailyAssessments`。

---

## 6. UI 组件 Props 契约（`T-004` 与 `T-005` 对接边界）

为保证 `T-004` 独立开发组件、`T-005` 零摩擦集成，各核心组件必须导出以下命名组件与 Props 接口：

| 文件 | 导出组件 | 关键 Props |
| :--- | :--- | :--- |
| `ScoreGauge.tsx` | `ScoreGauge` | `{ city: City; current: CurrentWeather; todayDaily?: DailyWeather; scoreResult: RunScoreResult }` |
| `BestWindowCard.tsx` | `BestWindowCard` | `{ windows: BestRunWindow[]; allWindowsPoor: boolean; sunrise?: string; sunset?: string }` |
| `AdvicePanel.tsx` | `AdvicePanel` | `{ gear: GearRecommendation; hydration: HydrationAdvice; paceImpact: PaceImpactResult }`（内部自带参考配速档位本地 state：`4:30`/`5:00`/`5:30`/`6:00`/`6:30`，调用 `@/utils/format` 的 `adjustPaceRange`） |
| `AirQualityCard.tsx` | `AirQualityCard` | `{ airQuality: AirQualityPoint | null; available: boolean }` |
| `WeatherMetricsGrid.tsx` | `WeatherMetricsGrid` | `{ current: CurrentWeather; todayDaily?: DailyWeather }` |
| `HourlyTimeline.tsx` | `HourlyTimeline` | `{ hours: HourlyRunAssessment[]; selectedIndex: number; onSelectIndex: (idx: number) => void }` |
| `DailyForecast.tsx` | `DailyForecast` | `{ days: DailyRunAssessment[] }` |
| `CityManager.tsx` | `CityManager` | `{ currentCity: City; favorites: City[]; presetCities: City[]; isFavorite: boolean; isLocating: boolean; isRefreshing: boolean; lastUpdatedAt: number | null; onSelectCity: (city: City) => void; onToggleFavorite: (city: City) => void; onLocateMe: () => void; onRefresh: () => void; onSearchCities: (query: string) => Promise<City[]> }` |

---

## 7. 常量与本地存储规范

### 7.1 `localStorage` Keys
- `runcast:favorites:v1`：`City[]`（上限 8 个）
- `runcast:last_city:v1`：`City`
- `runcast:weather_cache:v1:<cityId>`：`{ savedAt: number; bundle: WeatherBundle }`

### 7.2 预设城市（`src/constants/cities.ts`）
`DEFAULT_CITY` 为北京；`PRESET_CITIES` 包含以下 8 座城市：
1. 北京 (`39.9042, 116.4074`)
2. 上海 (`31.2304, 121.4737`)
3. 广州 (`23.1291, 113.2644`)
4. 深圳 (`22.5431, 114.0579`)
5. 杭州 (`30.2741, 120.1551`)
6. 成都 (`30.5728, 104.0668`)
7. 西安 (`34.3416, 108.9398`)
8. 南京 (`32.0603, 118.7969`)

---

## 8. 测试与质量标准

- **服务层 (`T-002`)**：Mock `globalThis.fetch`，覆盖正常合并、AQI 接口失败降级、Forecast 失败回退过期缓存、10 分钟缓存命中、Geocoding <2 字符不发请求、`localStorage` 异常安全兜底。
- **算法层 (`T-003`)**：覆盖理想天气高分、极端高温/严寒/雷暴/严重雾霾熔断、24h 最佳窗口不重叠筛选与全差场景、穿衣全温区分档、补水电解质触发、高温高湿配速换算精度。
- **集成层 (`T-006`)**：Mock `services` 渲染完整 `<App />`，验证首次渲染、切换城市、收藏持久化、点击逐时条联动、参考配速切换、AQI 降级与网络错误重试。
