import type {
  AirQualityPoint,
  CurrentWeather,
  DailyRunAssessment,
  DailyWeather,
  FactorCategory,
  FactorSeverity,
  HourlyWeather,
  RunFactor,
  RunGrade,
  RunScoreResult,
} from '@/types';

/**
 * 跑步适宜度评分引擎（SPEC §5.1 / §5.2 / §5.7 / §5.9，ADR-006）。
 *
 * 全部为确定性纯函数：不读系统时间、不访问网络 / DOM / 存储，时间与天气数据只来自入参。
 */

/** `scoreToGrade` 的返回值：分数对应的等级与中文标签（SPEC §5.1）。 */
export interface ScoreGrade {
  grade: RunGrade;
  gradeLabel: string;
}

const GRADE_LABELS: Record<RunGrade, string> = {
  excellent: '极佳',
  good: '适宜',
  fair: '一般',
  poor: '较差',
  danger: '不建议',
};

/**
 * 分数 → 等级（SPEC §5.1）：
 * 85–100 极佳 / 70–84 适宜 / 55–69 一般 / 35–54 较差 / 0–34 不建议。
 */
export function scoreToGrade(score: number): ScoreGrade {
  if (score >= 85) return { grade: 'excellent', gradeLabel: GRADE_LABELS.excellent };
  if (score >= 70) return { grade: 'good', gradeLabel: GRADE_LABELS.good };
  if (score >= 55) return { grade: 'fair', gradeLabel: GRADE_LABELS.fair };
  if (score >= 35) return { grade: 'poor', gradeLabel: GRADE_LABELS.poor };
  return { grade: 'danger', gradeLabel: GRADE_LABELS.danger };
}

/**
 * 同分因子的固定排序顺序：thermal → humidity → precipitation → wind → airQuality → uv。
 * （SPEC §5.2：factors 按 penalty 降序，同分按此顺序。）
 */
const CATEGORY_ORDER: Record<FactorCategory, number> = {
  thermal: 0,
  humidity: 1,
  precipitation: 2,
  wind: 3,
  airQuality: 4,
  uv: 5,
};

const THUNDERSTORM_CODES = new Set<number>([95, 96, 99]);
const FREEZING_RAIN_CODES = new Set<number>([56, 57, 66, 67]);
const HEAVY_PRECIPITATION_CODES = new Set<number>([65, 75, 82, 86]);
const MODERATE_PRECIPITATION_CODES = new Set<number>([63, 73, 81]);
const LIGHT_PRECIPITATION_CODES = new Set<number>([51, 53, 55, 61, 71, 77, 80, 85]);

/** 安全硬熔断（SPEC §5.2 第 7 条）。cap 为最终分数封顶值。 */
interface SafetyRule {
  cap: number;
  alert: string;
}

const SAFETY_ALERTS = {
  thunderstorm: '当前有雷暴天气，严禁户外跑步，请改室内训练或休息。',
  freezingRain: '当前有冻雨，路面结冰极易滑倒，强烈不建议户外跑步。',
  airPollution:
    '空气重度及以上污染（US AQI > 200），户外大口呼吸风险极高，建议改用室内跑步机。',
  extremeHeat: '体感温度达到极端高温（≥38°C），中暑热射病风险极高，请勿户外跑步。',
  extremeCold:
    '极端严寒（体感 ≤ -18°C），存在冻伤与冷空气气道痉挛风险，建议转室内。',
} as const;

const SUMMARY_BY_GRADE: Record<RunGrade, string> = {
  excellent: '天气条件非常理想，适合按计划出门跑步。',
  good: '天气条件适宜，适合完成日常训练。',
  fair: '天气条件一般，建议降低强度、缩短距离并留意体感变化。',
  poor: '天气条件较差，建议改为轻松跑或室内训练。',
  danger: '天气条件不佳，建议改为室内训练或休息。',
};

const SAFETY_SUMMARY = '存在安全风险，请勿户外跑步，建议改为室内训练或休息。';

/** 去掉无意义的尾随 0，最多保留 1 位小数，仅用于文案展示。 */
function formatNumber(value: number): string {
  return String(Math.round(value * 10) / 10);
}

interface FactorDraft {
  penalty: number;
  severity: FactorSeverity;
  detail: string;
}

function hasPenalty(penalty: number): boolean {
  return penalty > 0;
}

/** 1. 体感温度扣分（apparentTemperatureC，黄金区间 8–16°C）。 */
function thermalFactor(apparentTemperatureC: number): FactorDraft {
  const t = apparentTemperatureC;

  if (t >= 8 && t <= 16) {
    return { penalty: 0, severity: 'positive', detail: '体感舒适，处于跑步黄金温区' };
  }

  let penalty: number;
  let advice: string;

  if (t > 16 && t <= 22) {
    penalty = Math.round((t - 16) * 1.5);
    advice = '略偏暖，建议轻装并注意补水';
  } else if (t > 22 && t <= 28) {
    penalty = 9 + Math.round((t - 22) * 3);
    advice = '体感闷热，建议降低强度并缩短距离';
  } else if (t > 28 && t <= 34) {
    penalty = 27 + Math.round((t - 28) * 4.5);
    advice = '体感炎热，中暑风险上升，建议改室内或避开高温时段';
  } else if (t > 34) {
    penalty = 60;
    advice = '体感酷热，户外跑步风险极高';
  } else if (t >= 2) {
    penalty = Math.round((8 - t) * 1.8);
    advice = '体感偏凉，注意热身与防风保暖';
  } else if (t >= -5) {
    penalty = 11 + Math.round((2 - t) * 3);
    advice = '体感寒冷，注意分层保暖与充分热身';
  } else {
    penalty = 32 + Math.min(28, Math.round((-5 - t) * 3.5));
    advice = '体感严寒，注意冻伤与冷空气刺激呼吸道';
  }

  return {
    penalty,
    severity: penalty >= 26 ? 'danger' : hasPenalty(penalty) ? 'warning' : 'neutral',
    detail: `体感 ${formatNumber(t)}°C，${advice}`,
  };
}

/** 2. 露点 / 闷热扣分（以 dewPointC 为准）。 */
function humidityFactor(dewPointC: number): FactorDraft {
  const d = dewPointC;

  if (d <= 13) {
    return {
      penalty: 0,
      severity: 'positive',
      detail: `露点 ${formatNumber(d)}°C，空气干爽，排汗散热顺畅`,
    };
  }

  let penalty: number;
  let advice: string;

  if (d <= 18) {
    penalty = Math.round((d - 13) * 1.6);
    advice = '略感闷热，注意补水';
  } else if (d <= 22) {
    penalty = 8 + Math.round((d - 18) * 3);
    advice = '闷热明显，排汗散热受阻';
  } else {
    penalty = 20 + Math.min(15, Math.round((d - 22) * 3.5));
    advice = '非常闷热，体感负荷显著';
  }

  return {
    penalty,
    severity: penalty >= 20 ? 'danger' : hasPenalty(penalty) ? 'warning' : 'neutral',
    detail: `露点 ${formatNumber(d)}°C，${advice}`,
  };
}

/** 3. 降水与恶劣天气扣分（weatherCode + precipitationMm + precipitationProbability）。 */
function precipitationFactor(
  weatherCode: number,
  precipitationMm: number,
  precipitationProbability: number,
): FactorDraft {
  if (THUNDERSTORM_CODES.has(weatherCode)) {
    return {
      penalty: 70,
      severity: 'danger',
      detail: `雷暴天气（WMO ${weatherCode}），严禁户外跑步`,
    };
  }
  if (FREEZING_RAIN_CODES.has(weatherCode)) {
    return {
      penalty: 65,
      severity: 'danger',
      detail: `冻雨天气（WMO ${weatherCode}），路面结冰极易滑倒`,
    };
  }
  if (HEAVY_PRECIPITATION_CODES.has(weatherCode) || precipitationMm >= 5) {
    const reason = HEAVY_PRECIPITATION_CODES.has(weatherCode)
      ? `强降水天气（WMO ${weatherCode}）`
      : `降水量 ${formatNumber(precipitationMm)} mm`;
    return { penalty: 45, severity: 'danger', detail: `${reason}，不建议户外跑步` };
  }
  if (MODERATE_PRECIPITATION_CODES.has(weatherCode) || precipitationMm >= 1.5) {
    const reason = MODERATE_PRECIPITATION_CODES.has(weatherCode)
      ? `中等降水天气（WMO ${weatherCode}）`
      : `降水量 ${formatNumber(precipitationMm)} mm`;
    return { penalty: 28, severity: 'warning', detail: `${reason}，路面湿滑，注意防滑` };
  }
  if (LIGHT_PRECIPITATION_CODES.has(weatherCode) || precipitationMm > 0) {
    const reason = LIGHT_PRECIPITATION_CODES.has(weatherCode)
      ? `小雨/小雪天气（WMO ${weatherCode}）`
      : `降水量 ${formatNumber(precipitationMm)} mm`;
    return { penalty: 14, severity: 'warning', detail: `${reason}，路面湿滑，注意防滑` };
  }

  // 无实况降水（无降水天气码且降水量为 0）时才看降水概率。
  if (precipitationProbability >= 70) {
    return {
      penalty: 16,
      severity: 'warning',
      detail: `当前无明显降水，但降水概率 ${formatNumber(precipitationProbability)}% 较高，建议携带雨具`,
    };
  }
  if (precipitationProbability >= 40) {
    return {
      penalty: 8,
      severity: 'warning',
      detail: `当前无明显降水，但降水概率 ${formatNumber(precipitationProbability)}%，有降水可能`,
    };
  }
  return {
    penalty: 0,
    severity: 'positive',
    detail: `无明显降水，降水概率 ${formatNumber(precipitationProbability)}%`,
  };
}

/** 4. 风速与阵风扣分：effectiveWind = max(windSpeed, windGusts * 0.75)。 */
function windFactor(windSpeedKmh: number, windGustsKmh: number): FactorDraft {
  const effectiveWind = Math.max(windSpeedKmh, windGustsKmh * 0.75);

  let penalty: number;
  let advice: string;
  let severity: FactorSeverity;

  if (effectiveWind <= 15) {
    penalty = 0;
    advice = '风力柔和，几乎无影响';
    severity = 'positive';
  } else if (effectiveWind <= 25) {
    penalty = 6;
    advice = '有风，注意体感与迎风配速';
    severity = 'warning';
  } else if (effectiveWind <= 35) {
    penalty = 15;
    advice = '风力较强，迎风路段适当降速';
    severity = 'warning';
  } else if (effectiveWind <= 45) {
    penalty = 26;
    advice = '风力很强，注意防风与安全';
    severity = 'danger';
  } else {
    penalty = 40;
    advice = '大风，建议避免空旷路段或改室内训练';
    severity = 'danger';
  }

  return {
    penalty,
    severity,
    detail: `有效风速 ${formatNumber(effectiveWind)} km/h（风速 ${formatNumber(
      windSpeedKmh,
    )}、阵风 ${formatNumber(windGustsKmh)} km/h），${advice}`,
  };
}

/** 5. 空气质量扣分（US AQI）+ 臭氧附加提醒（>= 160 µg/m³ 额外扣 8 分）。 */
function airQualityFactor(airQuality: AirQualityPoint | null): FactorDraft {
  const usAqi = airQuality?.usAqi ?? null;
  const ozone = airQuality?.ozone ?? null;

  let penalty: number;
  let detail: string;
  let severity: FactorSeverity;

  if (usAqi === null) {
    penalty = 0;
    detail = '空气质量暂缺，未计入扣分';
    severity = 'neutral';
  } else if (usAqi <= 50) {
    penalty = 0;
    detail = '空气质量优，呼吸畅快';
    severity = 'positive';
  } else if (usAqi <= 100) {
    penalty = 8;
    detail = `US AQI ${formatNumber(usAqi)}，空气质量良，敏感人群注意`;
    severity = 'warning';
  } else if (usAqi <= 150) {
    penalty = 25;
    detail = `US AQI ${formatNumber(usAqi)}，轻度敏感，建议降低强度`;
    severity = 'warning';
  } else if (usAqi <= 200) {
    penalty = 45;
    detail = `US AQI ${formatNumber(usAqi)}，中度污染，不建议长时间户外跑步`;
    severity = 'danger';
  } else {
    penalty = 70;
    detail = `US AQI ${formatNumber(usAqi)}，重度污染，户外呼吸风险极高`;
    severity = 'danger';
  }

  // 臭氧附加提醒：只要 ozone 非空且 >= 160 就生效（与 US AQI 是否缺失无关）。
  if (ozone !== null && ozone >= 160) {
    penalty += 8;
    detail = `${detail}；臭氧偏高，易刺激呼吸道（O₃ ${formatNumber(ozone)} µg/m³）`;
    if (severity === 'positive' || severity === 'neutral') {
      severity = 'warning';
    }
  }

  return { penalty, severity, detail };
}

/** 6. 紫外线扣分（仅在 isDay === true 时生效）。 */
function uvFactor(uvIndex: number, isDay: boolean): FactorDraft {
  if (!isDay) {
    return { penalty: 0, severity: 'neutral', detail: '夜间无紫外线影响' };
  }
  if (uvIndex < 6) {
    return {
      penalty: 0,
      severity: 'positive',
      detail: `UV 指数 ${formatNumber(uvIndex)}，紫外线较弱`,
    };
  }
  if (uvIndex < 8) {
    return {
      penalty: 5,
      severity: 'warning',
      detail: `UV 指数 ${formatNumber(uvIndex)}，紫外线较强，注意防晒`,
    };
  }
  if (uvIndex < 11) {
    return {
      penalty: 10,
      severity: 'warning',
      detail: `UV 指数 ${formatNumber(uvIndex)}，紫外线很强，建议物理防晒并避开正午`,
    };
  }
  return {
    penalty: 16,
    severity: 'danger',
    detail: `UV 指数 ${formatNumber(uvIndex)}，紫外线极强，避免正午暴晒`,
  };
}

interface FactorEntry {
  category: FactorCategory;
  label: string;
  draft: FactorDraft;
}

function sortFactors(entries: FactorEntry[]): RunFactor[] {
  return entries
    .map(({ category, label, draft }) => ({
      category,
      label,
      penalty: draft.penalty,
      severity: draft.severity,
      detail: draft.detail,
    }))
    .sort(
      (a, b) =>
        b.penalty - a.penalty || CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category],
    );
}

/** 实时 / 逐时评分的六个维度因子。 */
function buildFactors(point: CurrentWeather | HourlyWeather): RunFactor[] {
  const entries: FactorEntry[] = [
    { category: 'thermal', label: '体感温度', draft: thermalFactor(point.apparentTemperatureC) },
    { category: 'humidity', label: '露点闷热', draft: humidityFactor(point.dewPointC) },
    {
      category: 'precipitation',
      label: '降水与天气',
      draft: precipitationFactor(
        point.weatherCode,
        point.precipitationMm,
        point.precipitationProbability,
      ),
    },
    {
      category: 'wind',
      label: '风速与阵风',
      draft: windFactor(point.windSpeedKmh, point.windGustsKmh),
    },
    { category: 'airQuality', label: '空气质量', draft: airQualityFactor(point.airQuality) },
    { category: 'uv', label: '紫外线', draft: uvFactor(point.uvIndex, point.isDay) },
  ];
  return sortFactors(entries);
}

/**
 * 安全硬熔断判定（SPEC §5.2 第 7 条）。
 *
 * 按 SPEC 列举顺序命中第一条（该顺序也恰好是封顶值从紧到松：20 → 22 → 25 → 25 → 28）。
 * 每日评分调用时把 usAqi 传 null，从而不触发 AQI 封顶（SPEC §5.7）。
 */
function evaluateSafety(
  weatherCode: number,
  apparentTemperatureC: number,
  usAqi: number | null,
): SafetyRule | null {
  if (THUNDERSTORM_CODES.has(weatherCode)) {
    return { cap: 20, alert: SAFETY_ALERTS.thunderstorm };
  }
  if (FREEZING_RAIN_CODES.has(weatherCode)) {
    return { cap: 22, alert: SAFETY_ALERTS.freezingRain };
  }
  if (usAqi !== null && usAqi > 200) {
    return { cap: 25, alert: SAFETY_ALERTS.airPollution };
  }
  if (apparentTemperatureC >= 38) {
    return { cap: 25, alert: SAFETY_ALERTS.extremeHeat };
  }
  if (apparentTemperatureC <= -18) {
    return { cap: 28, alert: SAFETY_ALERTS.extremeCold };
  }
  return null;
}

/** 100 − 总扣分 → Math.round → 截断 [0, 100] → 安全封顶 Math.min(score, cap)。 */
function finalizeScore(totalPenalty: number, safety: SafetyRule | null): number {
  let score = Math.round(100 - totalPenalty);
  score = Math.max(0, Math.min(100, score));
  if (safety !== null) {
    score = Math.min(score, safety.cap);
  }
  return score;
}

/**
 * 实时 / 逐时跑步适宜度评分（SPEC §5.2）。
 *
 * @param point 当前天气或某一小时的天气（结构兼容）
 */
export function calculateRunScore(point: CurrentWeather | HourlyWeather): RunScoreResult {
  const factors = buildFactors(point);
  const totalPenalty = factors.reduce((sum, factor) => sum + factor.penalty, 0);
  const safety = evaluateSafety(
    point.weatherCode,
    point.apparentTemperatureC,
    point.airQuality?.usAqi ?? null,
  );
  const score = finalizeScore(totalPenalty, safety);
  const { grade, gradeLabel } = scoreToGrade(score);

  return {
    score,
    grade,
    gradeLabel,
    summary: safety !== null ? SAFETY_SUMMARY : SUMMARY_BY_GRADE[grade],
    safetyAlert: safety !== null ? safety.alert : null,
    factors,
  };
}

/**
 * 每日跑步评级（SPEC §5.7 / ADR-006）。
 *
 * 固定映射：
 * - 代表体感 = (apparentTempMaxC + apparentTempMinC) / 2
 * - weatherCode / precipitationSumMm / precipitationProbabilityMax → 降水扣分
 * - windSpeedMaxKmh 同时作为 windSpeed 与 windGusts（有效风速即 windSpeedMaxKmh）
 * - 不计算湿度 / 露点、空气质量、紫外线；不触发 AQI 封顶
 * - 保留天气码与代表体感温度触发的安全封顶
 */
export function evaluateDailyRunScore(day: DailyWeather): DailyRunAssessment {
  const apparentTemperatureC = (day.apparentTempMaxC + day.apparentTempMinC) / 2;

  const totalPenalty =
    thermalFactor(apparentTemperatureC).penalty +
    precipitationFactor(day.weatherCode, day.precipitationSumMm, day.precipitationProbabilityMax)
      .penalty +
    windFactor(day.windSpeedMaxKmh, day.windSpeedMaxKmh).penalty;

  const safety = evaluateSafety(day.weatherCode, apparentTemperatureC, null);
  const score = finalizeScore(totalPenalty, safety);
  const { grade, gradeLabel } = scoreToGrade(score);

  return { day, score, grade, gradeLabel };
}
