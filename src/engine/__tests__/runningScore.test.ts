import type { FactorCategory, RunGrade, RunScoreResult } from '@/types';
import { calculateRunScore, evaluateDailyRunScore, scoreToGrade } from '../runningScore';
import { makeAirQuality, makeDaily, makeHourly } from './fixtures';

const ALL_CATEGORIES: FactorCategory[] = [
  'thermal',
  'humidity',
  'precipitation',
  'wind',
  'airQuality',
  'uv',
];

function penaltyOf(result: RunScoreResult, category: FactorCategory): number {
  const factor = result.factors.find((entry) => entry.category === category);
  if (!factor) throw new Error(`missing factor: ${category}`);
  return factor.penalty;
}

function penaltyMap(result: RunScoreResult): Record<FactorCategory, number> {
  const map = {} as Record<FactorCategory, number>;
  for (const category of ALL_CATEGORIES) {
    map[category] = penaltyOf(result, category);
  }
  return map;
}

function categoriesOf(result: RunScoreResult): FactorCategory[] {
  return result.factors.map((factor) => factor.category);
}

const COMFORTABLE_FACTORS: Record<FactorCategory, number> = {
  thermal: 0,
  humidity: 0,
  precipitation: 0,
  wind: 0,
  airQuality: 0,
  uv: 0,
};

// SPEC §5.2 第 7 条 safetyAlert 原文（逐字复制，测试用于锁死文案）。
const ALERT_THUNDERSTORM = '当前有雷暴天气，严禁户外跑步，请改室内训练或休息。';
const ALERT_FREEZING_RAIN = '当前有冻雨，路面结冰极易滑倒，强烈不建议户外跑步。';
const ALERT_POLLUTION =
  '空气重度及以上污染（US AQI > 200），户外大口呼吸风险极高，建议改用室内跑步机。';
const ALERT_HEAT = '体感温度达到极端高温（≥38°C），中暑热射病风险极高，请勿户外跑步。';
const ALERT_COLD =
  '极端严寒（体感 ≤ -18°C），存在冻伤与冷空气气道痉挛风险，建议转室内。';

describe('scoreToGrade (SPEC §5.1)', () => {
  const cases: Array<[number, RunGrade, string]> = [
    [100, 'excellent', '极佳'],
    [85, 'excellent', '极佳'],
    [84, 'good', '适宜'],
    [70, 'good', '适宜'],
    [69, 'fair', '一般'],
    [55, 'fair', '一般'],
    [54, 'poor', '较差'],
    [35, 'poor', '较差'],
    [34, 'danger', '不建议'],
    [0, 'danger', '不建议'],
  ];

  it.each(cases)('maps %i → %s / %s', (score, grade, gradeLabel) => {
    expect(scoreToGrade(score)).toEqual({ grade, gradeLabel });
  });
});

describe('SPEC §5.9 黄金用例 G1–G4', () => {
  it('G1 理想跑况：score 100 / excellent / 无警示 / 六维 penalty 均为 0', () => {
    const result = calculateRunScore(
      makeHourly({
        apparentTemperatureC: 12,
        dewPointC: 8,
        weatherCode: 1,
        precipitationMm: 0,
        precipitationProbability: 10,
        windSpeedKmh: 10,
        windGustsKmh: 12,
        airQuality: makeAirQuality({
          usAqi: 35,
          ozone: 60,
          europeanAqi: null,
          pm25: null,
          pm10: null,
        }),
        uvIndex: 3,
        isDay: true,
      }),
    );

    expect(result.score).toBe(100);
    expect(result.grade).toBe('excellent');
    expect(result.gradeLabel).toBe('极佳');
    expect(result.safetyAlert).toBeNull();
    expect(result.factors).toHaveLength(6);
    expect(penaltyMap(result)).toEqual(COMFORTABLE_FACTORS);
    // 全 0 同分时按 thermal → humidity → precipitation → wind → airQuality → uv 排序。
    expect(categoriesOf(result)).toEqual(ALL_CATEGORIES);

    const thermal = result.factors.find((factor) => factor.category === 'thermal');
    expect(thermal?.severity).toBe('positive');
    expect(thermal?.detail).toBe('体感舒适，处于跑步黄金温区');

    const airQuality = result.factors.find((factor) => factor.category === 'airQuality');
    expect(airQuality?.severity).toBe('positive');
    expect(airQuality?.detail).toBe('空气质量优，呼吸畅快');
  });

  it('G2 综合扣分：score 47 / poor / 六维 penalty 精确 + 排序', () => {
    const result = calculateRunScore(
      makeHourly({
        apparentTemperatureC: 26,
        dewPointC: 16,
        weatherCode: 1,
        precipitationMm: 0,
        precipitationProbability: 45,
        windSpeedKmh: 20,
        windGustsKmh: 24,
        airQuality: makeAirQuality({ usAqi: 80, ozone: 60 }),
        uvIndex: 7,
        isDay: true,
      }),
    );

    expect(result.score).toBe(47);
    expect(result.grade).toBe('poor');
    expect(result.gradeLabel).toBe('较差');
    expect(result.safetyAlert).toBeNull();
    expect(penaltyMap(result)).toEqual({
      thermal: 21,
      humidity: 5,
      precipitation: 8,
      wind: 6,
      airQuality: 8,
      uv: 5,
    });
    // penalty 降序；同分按固定维度顺序：precipitation(8) 在 airQuality(8) 之前，humidity(5) 在 uv(5) 之前。
    expect(categoriesOf(result)).toEqual([
      'thermal',
      'precipitation',
      'airQuality',
      'wind',
      'humidity',
      'uv',
    ]);
    // total = 21 + 5 + 8 + 6 + 8 + 5 = 53 → 100 − 53 = 47
    expect(result.factors.reduce((sum, factor) => sum + factor.penalty, 0)).toBe(53);
  });

  it('G3 防寒熔断：score 28 / danger / thermal 60 其余 0 / safetyAlert 原文', () => {
    const result = calculateRunScore(
      makeHourly({
        apparentTemperatureC: -19,
        dewPointC: -25,
        weatherCode: 0,
        precipitationMm: 0,
        precipitationProbability: 0,
        windSpeedKmh: 5,
        windGustsKmh: 6,
        airQuality: makeAirQuality({ usAqi: 30, ozone: 40 }),
        uvIndex: 0,
        isDay: false,
      }),
    );

    expect(result.score).toBe(28);
    expect(result.grade).toBe('danger');
    expect(result.gradeLabel).toBe('不建议');
    expect(result.safetyAlert).toBe(ALERT_COLD);
    expect(penaltyMap(result)).toEqual({
      thermal: 60,
      humidity: 0,
      precipitation: 0,
      wind: 0,
      airQuality: 0,
      uv: 0,
    });
    // 100 − 60 = 40，再被极端严寒封顶到 28。
    expect(result.factors[0]?.category).toBe('thermal');
    expect(result.factors[0]?.penalty).toBe(60);
  });

  it('G4 每日评分：score 51 / poor / 较差（代表体感 24 → thermal 15，降水 28，wind 6，UV 不计）', () => {
    const day = makeDaily({
      weatherCode: 61,
      apparentTempMaxC: 30,
      apparentTempMinC: 18,
      precipitationSumMm: 4.2,
      precipitationProbabilityMax: 80,
      windSpeedMaxKmh: 20,
      uvIndexMax: 9,
    });

    const result = evaluateDailyRunScore(day);

    expect(result.score).toBe(51);
    expect(result.grade).toBe('poor');
    expect(result.gradeLabel).toBe('较差');
    expect(result.day).toBe(day);
  });
});

describe('calculateRunScore 体感温度扣分边界 (SPEC §5.2 第 1 条)', () => {
  const cases: Array<[number, number]> = [
    [-19, 60],
    [-13, 60],
    [-6, 36],
    [-5, 32],
    [0, 17],
    [2, 11],
    [7, 2],
    [8, 0],
    [16, 0],
    [17, 2],
    [18, 3],
    [22, 9],
    [24, 15],
    [26, 21],
    [28, 27],
    [30, 36],
    [34, 54],
    [35, 60],
    [38, 60],
  ];

  it.each(cases)('apparentTemperatureC=%d → thermal penalty %d', (temperature, expected) => {
    const result = calculateRunScore(makeHourly({ apparentTemperatureC: temperature }));
    expect(penaltyOf(result, 'thermal')).toBe(expected);
  });
});

describe('calculateRunScore 露点/闷热扣分边界 (SPEC §5.2 第 2 条)', () => {
  const cases: Array<[number, number]> = [
    [-10, 0],
    [13, 0],
    [14, 2],
    [15, 3],
    [18, 8],
    [19, 11],
    [20, 14],
    [22, 20],
    [23, 24],
    [26, 34],
    [30, 35],
  ];

  it.each(cases)('dewPointC=%d → humidity penalty %d', (dewPoint, expected) => {
    const result = calculateRunScore(makeHourly({ dewPointC: dewPoint }));
    expect(penaltyOf(result, 'humidity')).toBe(expected);
  });
});

describe('calculateRunScore 降水与恶劣天气扣分 (SPEC §5.2 第 3 条)', () => {
  const cases: Array<[string, number, number, number, number]> = [
    ['thunder 95', 95, 0, 0, 70],
    ['thunder 96', 96, 0, 0, 70],
    ['thunder 99', 99, 0, 0, 70],
    ['freezing 56', 56, 0, 0, 65],
    ['freezing 57', 57, 0, 0, 65],
    ['freezing 66', 66, 0, 0, 65],
    ['freezing 67', 67, 0, 0, 65],
    ['heavy 65', 65, 0, 0, 45],
    ['heavy 75', 75, 0, 0, 45],
    ['heavy 82', 82, 0, 0, 45],
    ['heavy 86', 86, 0, 0, 45],
    ['mm 5.0', 0, 5, 0, 45],
    ['moderate 63', 63, 0, 0, 28],
    ['moderate 73', 73, 0, 0, 28],
    ['moderate 81', 81, 0, 0, 28],
    ['mm 1.5', 0, 1.5, 0, 28],
    ['light 51', 51, 0, 0, 14],
    ['light 53', 53, 0, 0, 14],
    ['light 55', 55, 0, 0, 14],
    ['light 61', 61, 0, 0, 14],
    ['light 71', 71, 0, 0, 14],
    ['light 77', 77, 0, 0, 14],
    ['light 80', 80, 0, 0, 14],
    ['light 85', 85, 0, 0, 14],
    ['mm 0.1', 0, 0.1, 0, 14],
    ['prob 70 (no actual precip)', 0, 0, 70, 16],
    ['prob 69', 0, 0, 69, 8],
    ['prob 40', 0, 0, 40, 8],
    ['prob 39', 0, 0, 39, 0],
    ['light code ignores high probability', 61, 0, 90, 14],
    ['mm heavier tier outranks light code', 61, 5, 0, 45],
    ['thunder outranks mm tier', 95, 20, 0, 70],
    ['freezing outranks mm tier', 56, 20, 0, 65],
  ];

  it.each(cases)(
    '%s → precipitation penalty %d',
    (_label, weatherCode, precipitationMm, precipitationProbability, expected) => {
      const result = calculateRunScore(
        makeHourly({ weatherCode, precipitationMm, precipitationProbability }),
      );
      expect(penaltyOf(result, 'precipitation')).toBe(expected);
    },
  );

  it('降水概率只作为无实况降水时的回退，不与实况降水档位叠加', () => {
    const withRain = calculateRunScore(
      makeHourly({ weatherCode: 61, precipitationMm: 0.5, precipitationProbability: 90 }),
    );
    expect(penaltyMap(withRain).precipitation).toBe(14);
    expect(withRain.factors.reduce((sum, factor) => sum + factor.penalty, 0)).toBe(14);
  });
});

describe('calculateRunScore 风速与阵风扣分 (SPEC §5.2 第 4 条)', () => {
  const cases: Array<[number, number, number]> = [
    [15, 20, 0],
    [10, 20, 0],
    [15.1, 15, 6],
    [20, 32, 6],
    [10, 40, 15],
    [25, 25, 6],
    [26, 26, 15],
    [35, 35, 15],
    [36, 36, 26],
    [45, 45, 26],
    [46, 46, 40],
    [10, 80, 40],
  ];

  it.each(cases)(
    'speed %d / gusts %d → wind penalty %d (effective = max(speed, gusts × 0.75))',
    (speed, gusts, expected) => {
      const result = calculateRunScore(
        makeHourly({ windSpeedKmh: speed, windGustsKmh: gusts }),
      );
      expect(penaltyOf(result, 'wind')).toBe(expected);
    },
  );
});

describe('calculateRunScore 空气质量与臭氧扣分 (SPEC §5.2 第 5 条)', () => {
  const cases: Array<[number | null, number, number]> = [
    [null, 60, 0],
    [35, 60, 0],
    [50, 60, 0],
    [51, 60, 8],
    [100, 60, 8],
    [101, 60, 25],
    [150, 60, 25],
    [151, 60, 45],
    [200, 60, 45],
    [201, 60, 70],
    [35, 159, 0],
    [35, 160, 8],
    [35, 200, 8],
    [80, 200, 16],
    [null, 200, 8],
    [201, 200, 78],
  ];

  it.each(cases)(
    'usAqi=%s / ozone=%d → airQuality penalty %d',
    (usAqi, ozone, expected) => {
      const result = calculateRunScore(
        makeHourly({ airQuality: makeAirQuality({ usAqi, ozone }) }),
      );
      expect(penaltyOf(result, 'airQuality')).toBe(expected);
    },
  );

  it('airQuality 为 null：扣 0 分、不报错、severity=neutral、说明为固定文案', () => {
    const result = calculateRunScore(makeHourly({ airQuality: null }));
    const factor = result.factors.find((entry) => entry.category === 'airQuality');
    expect(factor?.penalty).toBe(0);
    expect(factor?.severity).toBe('neutral');
    expect(factor?.detail).toBe('空气质量暂缺，未计入扣分');
    expect(result.score).toBe(100);
  });

  it('AQI 缺失但臭氧 >= 160：仍额外扣 8 分并在 detail 同时说明两项', () => {
    const result = calculateRunScore(
      makeHourly({ airQuality: makeAirQuality({ usAqi: null, ozone: 175 }) }),
    );
    const factor = result.factors.find((entry) => entry.category === 'airQuality');
    expect(factor?.penalty).toBe(8);
    expect(factor?.detail).toContain('空气质量暂缺，未计入扣分');
    expect(factor?.detail).toContain('臭氧偏高，易刺激呼吸道');
  });

  it('臭氧偏高时 detail 含指定提醒文案', () => {
    const result = calculateRunScore(
      makeHourly({ airQuality: makeAirQuality({ usAqi: 35, ozone: 160 }) }),
    );
    const factor = result.factors.find((entry) => entry.category === 'airQuality');
    expect(factor?.penalty).toBe(8);
    expect(factor?.detail).toContain('臭氧偏高，易刺激呼吸道');
  });

  it('US AQI 101–150 因子说明与 PRD F5 / AirQualityCard 统一使用「轻度敏感」', () => {
    const result = calculateRunScore(
      makeHourly({ airQuality: makeAirQuality({ usAqi: 125 }) }),
    );
    const factor = result.factors.find((entry) => entry.category === 'airQuality');
    expect(factor?.penalty).toBe(25);
    expect(factor?.detail).toContain('轻度敏感');
    expect(factor?.detail).not.toContain('轻度污染');
  });
});

describe('calculateRunScore 紫外线扣分 (SPEC §5.2 第 6 条)', () => {
  const cases: Array<[number, boolean, number]> = [
    [0, true, 0],
    [5.9, true, 0],
    [6, true, 5],
    [7.9, true, 5],
    [8, true, 10],
    [10.9, true, 10],
    [11, true, 16],
    [15, true, 16],
    [12, false, 0],
    [0, false, 0],
  ];

  it.each(cases)('uv=%d / isDay=%s → uv penalty %d', (uv, isDay, expected) => {
    const result = calculateRunScore(makeHourly({ uvIndex: uv, isDay }));
    expect(penaltyOf(result, 'uv')).toBe(expected);
  });

  it('夜间因子为 neutral 且不扣分', () => {
    const result = calculateRunScore(makeHourly({ uvIndex: 12, isDay: false }));
    const factor = result.factors.find((entry) => entry.category === 'uv');
    expect(factor?.penalty).toBe(0);
    expect(factor?.severity).toBe('neutral');
  });
});

describe('calculateRunScore 安全硬熔断 (SPEC §5.2 第 7 条)', () => {
  const thunderCodes = [95, 96, 99];
  it.each(thunderCodes)('雷暴 code %i → 封顶 20 + 原文警示', (weatherCode) => {
    const result = calculateRunScore(makeHourly({ weatherCode }));
    // 100 − 70 = 30 → cap 20
    expect(result.score).toBe(20);
    expect(result.grade).toBe('danger');
    expect(result.safetyAlert).toBe(ALERT_THUNDERSTORM);
  });

  const freezingCodes = [56, 57, 66, 67];
  it.each(freezingCodes)('冻雨 code %i → 封顶 22 + 原文警示', (weatherCode) => {
    const result = calculateRunScore(makeHourly({ weatherCode }));
    // 100 − 65 = 35 → cap 22
    expect(result.score).toBe(22);
    expect(result.grade).toBe('danger');
    expect(result.safetyAlert).toBe(ALERT_FREEZING_RAIN);
  });

  it('严重污染 usAqi=201 → 封顶 25 + 原文警示；200 不触发', () => {
    const polluted = calculateRunScore(
      makeHourly({ airQuality: makeAirQuality({ usAqi: 201 }) }),
    );
    expect(polluted.score).toBe(25); // 100 − 70 = 30 → cap 25
    expect(polluted.grade).toBe('danger');
    expect(polluted.safetyAlert).toBe(ALERT_POLLUTION);

    const boundary = calculateRunScore(
      makeHourly({ airQuality: makeAirQuality({ usAqi: 200 }) }),
    );
    expect(boundary.score).toBe(55); // 100 − 45，无熔断
    expect(boundary.safetyAlert).toBeNull();
  });

  it('极端高温 apparent=38 → 封顶 25 + 原文警示；37.9 不触发', () => {
    const heated = calculateRunScore(makeHourly({ apparentTemperatureC: 38 }));
    expect(heated.score).toBe(25); // 100 − 60 = 40 → cap 25
    expect(heated.grade).toBe('danger');
    expect(heated.safetyAlert).toBe(ALERT_HEAT);

    const boundary = calculateRunScore(makeHourly({ apparentTemperatureC: 37.9 }));
    expect(boundary.score).toBe(40); // 100 − 60，无熔断
    expect(boundary.safetyAlert).toBeNull();
  });

  it('极端严寒 apparent=-18 → 封顶 28 + 原文警示；-17.9 不触发', () => {
    const freezing = calculateRunScore(makeHourly({ apparentTemperatureC: -18 }));
    expect(freezing.score).toBe(28); // 100 − 60 = 40 → cap 28
    expect(freezing.grade).toBe('danger');
    expect(freezing.safetyAlert).toBe(ALERT_COLD);

    const boundary = calculateRunScore(makeHourly({ apparentTemperatureC: -17.9 }));
    expect(boundary.score).toBe(40); // 100 − 60，无熔断
    expect(boundary.safetyAlert).toBeNull();
  });

  it('多个熔断同时命中：按 SPEC 列举顺序取第一条（封顶最紧者）', () => {
    const stormAndHeat = calculateRunScore(
      makeHourly({ weatherCode: 95, apparentTemperatureC: 40 }),
    );
    expect(stormAndHeat.safetyAlert).toBe(ALERT_THUNDERSTORM);
    expect(stormAndHeat.score).toBe(0);

    const pollutionAndCold = calculateRunScore(
      makeHourly({
        apparentTemperatureC: -20,
        airQuality: makeAirQuality({ usAqi: 250 }),
      }),
    );
    expect(pollutionAndCold.safetyAlert).toBe(ALERT_POLLUTION);
    expect(pollutionAndCold.score).toBe(0);
  });

  it('总扣分超过 100 时截断到 0（封顶不会小于 0）', () => {
    const result = calculateRunScore(
      makeHourly({
        apparentTemperatureC: 40,
        dewPointC: 25,
        weatherCode: 95,
        precipitationMm: 10,
        precipitationProbability: 90,
        windSpeedKmh: 50,
        windGustsKmh: 60,
        uvIndex: 12,
        airQuality: makeAirQuality({ usAqi: 300, ozone: 200 }),
      }),
    );
    expect(result.score).toBe(0);
    expect(result.grade).toBe('danger');
    expect(result.safetyAlert).toBe(ALERT_THUNDERSTORM);
  });

  it('未触发熔断时 safetyAlert 一定为 null', () => {
    expect(calculateRunScore(makeHourly()).safetyAlert).toBeNull();
  });
});

describe('calculateRunScore 结构、排序与纯度', () => {
  it('始终返回 6 个唯一 category，按 penalty 降序 + 固定同分顺序', () => {
    const result = calculateRunScore(
      makeHourly({
        apparentTemperatureC: 30, // 36
        dewPointC: 20, // 14
        weatherCode: 61, // 14
        precipitationMm: 0.4,
        windSpeedKmh: 30, // 15
        airQuality: makeAirQuality({ usAqi: 120 }), // 25
        uvIndex: 8, // 10
        isDay: true,
      }),
    );

    expect(result.factors).toHaveLength(6);
    expect(new Set(result.factors.map((factor) => factor.category)).size).toBe(6);
    expect(result.factors.map((factor) => factor.category)).toEqual([
      'thermal',
      'airQuality',
      'wind',
      'humidity',
      'precipitation',
      'uv',
    ]);
    const penalties = result.factors.map((factor) => factor.penalty);
    expect(penalties).toEqual([36, 25, 15, 14, 14, 10]);
    expect(result.score).toBe(0); // 100 − 114 → 截断 0
  });

  it('每个 factor 都带非空 label / detail 与合法 severity', () => {
    const result = calculateRunScore(makeHourly());
    for (const factor of result.factors) {
      expect(factor.label.length).toBeGreaterThan(0);
      expect(factor.detail.length).toBeGreaterThan(0);
      expect(['positive', 'neutral', 'warning', 'danger']).toContain(factor.severity);
      expect(factor.penalty).toBeGreaterThanOrEqual(0);
    }
  });

  it('纯函数：相同入参返回深相等但全新对象，不共享可变数组', () => {
    const point = makeHourly({ apparentTemperatureC: 26, dewPointC: 16 });
    const first = calculateRunScore(point);
    const second = calculateRunScore(point);

    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(second.factors).not.toBe(first.factors);

    first.factors[0].penalty = 999;
    first.factors.pop();
    expect(calculateRunScore(point)).toEqual(second);
  });

  it('不改动入参对象', () => {
    const point = makeHourly({ apparentTemperatureC: 26, dewPointC: 16 });
    const snapshot = JSON.parse(JSON.stringify(point)) as unknown;
    calculateRunScore(point);
    expect(point).toEqual(snapshot);
  });
});

describe('evaluateDailyRunScore (SPEC §5.7 / ADR-006)', () => {
  it('理想日况 → 100 / excellent / 极佳', () => {
    const day = makeDaily();
    const result = evaluateDailyRunScore(day);
    expect(result).toEqual({
      day,
      score: 100,
      grade: 'excellent',
      gradeLabel: '极佳',
    });
  });

  it('代表体感 = (apparentTempMaxC + apparentTempMinC) / 2', () => {
    // 平均 19.5 → 16 < 19.5 <= 22 → round(3.5 × 1.5) = round(5.25) = 5 → 95
    const warm = evaluateDailyRunScore(makeDaily({ apparentTempMaxC: 20, apparentTempMinC: 19 }));
    expect(warm.score).toBe(95);
    expect(warm.grade).toBe('excellent');

    // 平均 32 → 27 + round((32 − 28) × 4.5) = 27 + 18 = 45 → 55
    const hot = evaluateDailyRunScore(makeDaily({ apparentTempMaxC: 34, apparentTempMinC: 30 }));
    expect(hot.score).toBe(55);
    expect(hot.grade).toBe('fair');
    expect(hot.gradeLabel).toBe('一般');
  });

  it('不计算 UV：uvIndexMax=12 仍是 100', () => {
    const result = evaluateDailyRunScore(makeDaily({ uvIndexMax: 12 }));
    expect(result.score).toBe(100);
  });

  it('windSpeedMaxKmh 同时作为风速与阵风（只扣一次）', () => {
    // 有效风速 = max(46, 46 × 0.75) = 46 → 40 分 → 60
    const windy = evaluateDailyRunScore(makeDaily({ windSpeedMaxKmh: 46 }));
    expect(windy.score).toBe(60);
    expect(windy.grade).toBe('fair');

    // 30 km/h → 15 分 → 85 → 恰好进入 excellent（85–100 含 85）
    const breezy = evaluateDailyRunScore(makeDaily({ windSpeedMaxKmh: 30 }));
    expect(breezy.score).toBe(85);
    expect(breezy.grade).toBe('excellent');
    expect(breezy.gradeLabel).toBe('极佳');
  });

  it('无实况降水时使用 precipitationProbabilityMax：80% → 16 → 84 / good', () => {
    const result = evaluateDailyRunScore(
      makeDaily({
        weatherCode: 0,
        precipitationSumMm: 0,
        precipitationProbabilityMax: 80,
      }),
    );
    expect(result.score).toBe(84);
    expect(result.grade).toBe('good');
    expect(result.gradeLabel).toBe('适宜');
  });

  it('每日评分保留天气码触发的封顶：雷暴 → 20、冻雨 → 22', () => {
    const storm = evaluateDailyRunScore(makeDaily({ weatherCode: 95 }));
    expect(storm.score).toBe(20);
    expect(storm.grade).toBe('danger');
    expect(storm.gradeLabel).toBe('不建议');

    const freezing = evaluateDailyRunScore(
      makeDaily({ weatherCode: 56, precipitationSumMm: 0, precipitationProbabilityMax: 0 }),
    );
    expect(freezing.score).toBe(22);
    expect(freezing.grade).toBe('danger');
  });

  it('每日评分保留代表体感触发的封顶：平均 38 → 25、平均 -20 → 28', () => {
    const heat = evaluateDailyRunScore(
      makeDaily({ apparentTempMaxC: 40, apparentTempMinC: 36 }),
    );
    expect(heat.score).toBe(25);
    expect(heat.grade).toBe('danger');

    const cold = evaluateDailyRunScore(
      makeDaily({ apparentTempMaxC: -19, apparentTempMinC: -21 }),
    );
    expect(cold.score).toBe(28);
    expect(cold.grade).toBe('danger');
  });

  it('每日总扣分超过 100 时截断到 0', () => {
    const result = evaluateDailyRunScore(
      makeDaily({
        weatherCode: 95,
        apparentTempMaxC: 45,
        apparentTempMinC: 41,
        precipitationSumMm: 80,
        precipitationProbabilityMax: 100,
        windSpeedMaxKmh: 80,
      }),
    );
    expect(result.score).toBe(0);
    expect(result.grade).toBe('danger');
  });

  it('每日评级边界：70 / 69、55 / 54、35 / 34 恰好落在正确等级', () => {
    // 70：代表体感 24 → thermal 15；wind 30 → 15；合计 30。
    const score70 = evaluateDailyRunScore(
      makeDaily({ apparentTempMaxC: 24, apparentTempMinC: 24, windSpeedMaxKmh: 30 }),
    );
    expect(score70.score).toBe(70);
    expect([score70.grade, score70.gradeLabel]).toEqual(['good', '适宜']);

    // 69：代表体感 24.4 → 9 + round(7.2) = 16；wind 30 → 15；合计 31。
    const score69 = evaluateDailyRunScore(
      makeDaily({ apparentTempMaxC: 25, apparentTempMinC: 23.8, windSpeedMaxKmh: 30 }),
    );
    expect(score69.score).toBe(69);
    expect([score69.grade, score69.gradeLabel]).toEqual(['fair', '一般']);

    // 54（55 已在上方代表体感用例覆盖）：thermal 15 + 降水概率 16 + wind 15 = 46。
    const score54 = evaluateDailyRunScore(
      makeDaily({
        apparentTempMaxC: 24,
        apparentTempMinC: 24,
        weatherCode: 0,
        precipitationProbabilityMax: 80,
        windSpeedMaxKmh: 30,
      }),
    );
    expect(score54.score).toBe(54);
    expect([score54.grade, score54.gradeLabel]).toEqual(['poor', '较差']);

    // 35：代表体感 26.2 → 9 + round(12.6) = 22；code 63 → 28；wind 30 → 15；合计 65。
    const score35 = evaluateDailyRunScore(
      makeDaily({
        apparentTempMaxC: 27.4,
        apparentTempMinC: 25,
        weatherCode: 63,
        windSpeedMaxKmh: 30,
      }),
    );
    expect(score35.score).toBe(35);
    expect([score35.grade, score35.gradeLabel]).toEqual(['poor', '较差']);

    // 34：代表体感 26.6 → 9 + round(13.8) = 23；code 63 → 28；wind 30 → 15；合计 66。
    const score34 = evaluateDailyRunScore(
      makeDaily({
        apparentTempMaxC: 28.2,
        apparentTempMinC: 25,
        weatherCode: 63,
        windSpeedMaxKmh: 30,
      }),
    );
    expect(score34.score).toBe(34);
    expect([score34.grade, score34.gradeLabel]).toEqual(['danger', '不建议']);
  });
});
