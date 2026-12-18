import type { DailyWeather, HourlyWeather } from './weather';

/**
 * 跑步算法领域契约（SPEC §3.3）。T-001 创建，后续任务不得改名或删除字段。
 */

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
