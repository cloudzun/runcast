import type {
  AirQualityPoint,
  BestRunWindow,
  City,
  CurrentWeather,
  DailyRunAssessment,
  DailyWeather,
  GearRecommendation,
  HourlyRunAssessment,
  HourlyWeather,
  HydrationAdvice,
  PaceImpactResult,
  RunGrade,
  RunScoreResult,
} from '@/types';
import { DEFAULT_CITY, PRESET_CITIES } from '@/constants';

export const sampleCity: City = { ...DEFAULT_CITY };
export const sampleCities: City[] = PRESET_CITIES;

export const sampleAirQuality: AirQualityPoint = {
  usAqi: 42,
  europeanAqi: 30,
  pm25: 18.2,
  pm10: 30.5,
  ozone: 80,
};

export const sampleCurrent: CurrentWeather = {
  time: '2026-12-18T14:00',
  temperatureC: 12,
  apparentTemperatureC: 10,
  relativeHumidity: 48,
  dewPointC: 4,
  windSpeedKmh: 12,
  windGustsKmh: 20,
  windDirectionDeg: 90,
  precipitationMm: 0,
  precipitationProbability: 10,
  uvIndex: 5.2,
  weatherCode: 1,
  isDay: true,
  airQuality: sampleAirQuality,
};

export function makeCurrent(overrides: Partial<CurrentWeather> = {}): CurrentWeather {
  return { ...sampleCurrent, ...overrides };
}

export const sampleDaily: DailyWeather = {
  date: '2026-12-18',
  weatherCode: 1,
  tempMaxC: 15,
  tempMinC: 3,
  apparentTempMaxC: 14,
  apparentTempMinC: 1,
  sunrise: '2026-12-18T07:32',
  sunset: '2026-12-18T16:52',
  uvIndexMax: 5,
  precipitationSumMm: 0,
  precipitationProbabilityMax: 10,
  windSpeedMaxKmh: 18,
};

export function makeDaily(overrides: Partial<DailyWeather> = {}): DailyWeather {
  return { ...sampleDaily, ...overrides };
}

export const sampleScore: RunScoreResult = {
  score: 86,
  grade: 'excellent',
  gradeLabel: '极佳',
  summary: '体感舒适，适合有氧训练。',
  safetyAlert: null,
  factors: [
    { category: 'thermal', label: '体感舒适', penalty: 0, severity: 'positive', detail: '体感舒适，处于跑步黄金温区' },
    { category: 'wind', label: '风速偏大', penalty: 6, severity: 'warning', detail: '风速 20 km/h，逆风路段注意阻力' },
    { category: 'humidity', label: '露点偏高', penalty: 5, severity: 'warning', detail: '露点 16°C，闷热感增加' },
    { category: 'uv', label: '紫外线中等', penalty: 5, severity: 'warning', detail: 'UV 指数 7，注意防晒' },
    { category: 'airQuality', label: '空气优', penalty: 0, severity: 'positive', detail: '空气质量优，呼吸畅快' },
  ],
};

export function makeScore(overrides: Partial<RunScoreResult> = {}): RunScoreResult {
  return { ...sampleScore, ...overrides };
}

export function makeHour(overrides: Partial<HourlyWeather> = {}): HourlyWeather {
  return {
    time: '2026-12-18T15:00',
    temperatureC: 13,
    apparentTemperatureC: 12,
    relativeHumidity: 50,
    dewPointC: 5,
    windSpeedKmh: 10,
    windGustsKmh: 15,
    windDirectionDeg: 180,
    precipitationMm: 0,
    precipitationProbability: 10,
    uvIndex: 4,
    weatherCode: 1,
    isDay: true,
    airQuality: { usAqi: 42, europeanAqi: 30, pm25: 18, pm10: 28, ozone: 80 },
    ...overrides,
  };
}

export function makeHourlyAssessment(
  hourOverrides: Partial<HourlyWeather> = {},
  scoreOverrides: Partial<RunScoreResult> = {},
): HourlyRunAssessment {
  return {
    hour: makeHour(hourOverrides),
    scoreResult: makeScore(scoreOverrides),
    daylightPhase: 'daytime',
  };
}

export const sampleWindow: BestRunWindow = {
  startTime: '2026-12-18T06:00',
  endTime: '2026-12-18T08:00',
  score: 92,
  grade: 'excellent',
  gradeLabel: '极佳',
  daylightPhase: 'morning',
  daylightLabel: '晨跑 · 日出光线',
  avgTempC: 8,
  avgApparentTempC: 6,
  maxPrecipProb: 10,
  avgWindSpeedKmh: 8,
  maxUsAqi: 35,
  reason: '清晨体感凉爽，适合节奏跑。',
};

export function makeWindow(overrides: Partial<BestRunWindow> = {}): BestRunWindow {
  return { ...sampleWindow, ...overrides };
}

export const sampleGear: GearRecommendation = {
  headline: '跑步等效体感约 14°C，微凉舒适',
  tops: ['速干短袖 或 轻薄速干长袖'],
  bottoms: ['运动短裤 或 半弹紧身短裤'],
  accessories: ['空顶遮阳帽', '防滑运动墨镜'],
  tip: '按开跑 10 分钟后身体升温后的体感推荐，出门前 5 分钟微凉属正常。',
};

export const sampleHydration: HydrationAdvice = {
  waterPerHourMl: '300–500 ml/小时',
  needElectrolytes: false,
  electrolyteNote: '超过 75 分钟长跑再补电解质',
  uvLevelLabel: '中等',
  sunProtectionNote: '建议涂抹轻薄防汗防晒霜或戴帽。',
};

export const samplePaceImpact: PaceImpactResult = {
  heatLoadIndex: 41.5,
  level: 'moderate',
  levelLabel: '中度热负荷',
  slowdownPctRange: [3, 6],
  advice: '排汗蒸发受阻，建议主动降速 3%–6%，改用体感/心率控速。',
};

export function makeDailyAssessment(
  overrides: Partial<DailyWeather> = {},
  grade: RunGrade = 'good',
  score = 78,
  gradeLabel = '适宜',
): DailyRunAssessment {
  return { day: makeDaily(overrides), grade, score, gradeLabel };
}
