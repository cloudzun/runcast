import type { HourlyRunAssessment, HourlyWeather, RunScoreResult } from '@/types';
import {
  addOneHourIso,
  DAYLIGHT_LABELS,
  findBestRunWindows,
  getDaylightLabel,
  getDaylightPhase,
} from '../bestWindows';
import { makeAirQuality, makeDaily, makeHourly } from './fixtures';

function assessment(
  time: string,
  hourOverrides: Partial<HourlyWeather> = {},
  scoreOverrides: Partial<RunScoreResult> = {},
): HourlyRunAssessment {
  return {
    hour: makeHourly({ time, ...hourOverrides }),
    scoreResult: {
      score: 80,
      grade: 'good',
      gradeLabel: '适宜',
      summary: '测试摘要',
      safetyAlert: null,
      factors: [],
      ...scoreOverrides,
    },
    // bestWindows 不应依赖预填的 daylightPhase，而应按 startTime + daily 重新判定。
    daylightPhase: 'night',
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 独立于被测实现（用 UTC 挂钟）生成从 2026-12-18T14:00 起的连续小时字符串。 */
function isoHourAt(offset: number): string {
  const dt = new Date(Date.UTC(2026, 11, 18, 14 + offset));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}T${pad2(
    dt.getUTCHours(),
  )}:00`;
}

/** 生成从 14:00 起的连续小时评估。 */
function hourlyRun(
  count: number,
  build: (index: number) => Partial<RunScoreResult> & { hour?: Partial<HourlyWeather> } = () => ({}),
): HourlyRunAssessment[] {
  return Array.from({ length: count }, (_, index) => {
    const time = isoHourAt(index);
    const { hour, ...score } = build(index);
    return assessment(time, hour, score);
  });
}

describe('findBestRunWindows 候选与退化 (SPEC §5.3)', () => {
  it('空输入返回 []', () => {
    expect(findBestRunWindows([], [makeDaily()])).toEqual([]);
  });

  it('n = 1 → 1 小时退化窗口（起止、分数、摘要、光线、理由）', () => {
    const hours = [
      assessment(
        '2026-12-18T08:00',
        {
          temperatureC: 12,
          apparentTemperatureC: 10,
          windSpeedKmh: 8,
          precipitationProbability: 20,
          airQuality: makeAirQuality({ usAqi: 40 }),
        },
        { score: 88 },
      ),
    ];

    const windows = findBestRunWindows(hours, [makeDaily()]);

    expect(windows).toHaveLength(1);
    const window = windows[0];
    expect(window.startTime).toBe('2026-12-18T08:00');
    expect(window.endTime).toBe('2026-12-18T09:00');
    expect(window.score).toBe(88);
    expect(window.grade).toBe('excellent');
    expect(window.gradeLabel).toBe('极佳');
    expect(window.daylightPhase).toBe('morning');
    expect(window.daylightLabel).toBe('晨跑 · 日出光线');
    expect(window.avgTempC).toBe(12);
    expect(window.avgApparentTempC).toBe(10);
    expect(window.maxPrecipProb).toBe(20);
    expect(window.avgWindSpeedKmh).toBe(8);
    expect(window.maxUsAqi).toBe(40);
    expect(typeof window.reason).toBe('string');
    expect(window.reason.length).toBeGreaterThan(0);
  });

  it('单小时窗口：AQI 为 null 时 maxUsAqi 为 null；23:00 结束时间跨日', () => {
    const hours = [assessment('2026-12-18T23:00', { airQuality: null }, { score: 70 })];
    const windows = findBestRunWindows(hours, [makeDaily()]);
    expect(windows[0].maxUsAqi).toBeNull();
    expect(windows[0].endTime).toBe('2026-12-19T00:00');
    expect(windows[0].grade).toBe('good');
    expect(windows[0].gradeLabel).toBe('适宜');
    expect(windows[0].daylightPhase).toBe('night');
    expect(windows[0].daylightLabel).toBe('夜跑 · 建议反光装备');
  });

  it('n = 2 → 唯一 2 小时窗口，平均分 Math.round、摘要字段按平均 / 最大规则', () => {
    const hours = [
      assessment(
        '2026-12-18T14:00',
        {
          temperatureC: 10,
          apparentTemperatureC: 8,
          windSpeedKmh: 10,
          precipitationProbability: 20,
          airQuality: makeAirQuality({ usAqi: 40 }),
        },
        { score: 80 },
      ),
      assessment(
        '2026-12-18T15:00',
        {
          temperatureC: 13,
          apparentTemperatureC: 12,
          windSpeedKmh: 15,
          precipitationProbability: 60,
          airQuality: null,
        },
        { score: 85 },
      ),
    ];

    const windows = findBestRunWindows(hours, [makeDaily()]);

    expect(windows).toHaveLength(1);
    const window = windows[0];
    expect(window.startTime).toBe('2026-12-18T14:00');
    expect(window.endTime).toBe('2026-12-18T16:00');
    // Math.round((80 + 85) / 2) = Math.round(82.5) = 83
    expect(window.score).toBe(83);
    expect(window.grade).toBe('good');
    expect(window.gradeLabel).toBe('适宜');
    expect(window.avgTempC).toBe(11.5);
    expect(window.avgApparentTempC).toBe(10);
    expect(window.avgWindSpeedKmh).toBe(12.5);
    expect(window.maxPrecipProb).toBe(60);
    expect(window.maxUsAqi).toBe(40);
    expect(window.daylightPhase).toBe('daytime');
    expect(window.daylightLabel).toBe('白天');
  });

  it('n = 2 → maxUsAqi 取非 null 最大值；全为 null 时为 null', () => {
    const bothNull = findBestRunWindows(
      [
        assessment('2026-12-18T14:00', { airQuality: null }, { score: 80 }),
        assessment('2026-12-18T15:00', { airQuality: null }, { score: 80 }),
      ],
      [makeDaily()],
    );
    expect(bothNull[0].maxUsAqi).toBeNull();

    const mixed = findBestRunWindows(
      [
        assessment(
          '2026-12-18T14:00',
          { airQuality: makeAirQuality({ usAqi: 30 }) },
          { score: 80 },
        ),
        assessment(
          '2026-12-18T15:00',
          { airQuality: makeAirQuality({ usAqi: 80 }) },
          { score: 80 },
        ),
      ],
      [makeDaily()],
    );
    expect(mixed[0].maxUsAqi).toBe(80);
  });

  it('24 个输入小时（n 小时生成 n−1 个 2 小时候选）最多选 3 个', () => {
    const hours = hourlyRun(24, () => ({ hour: { precipitationProbability: 10 } }));
    const windows = findBestRunWindows(hours, [makeDaily()]);
    expect(windows).toHaveLength(3);
    expect(windows.map((window) => window.startTime)).toEqual([
      '2026-12-18T14:00',
      '2026-12-18T16:00',
      '2026-12-18T18:00',
    ]);
  });
});

describe('findBestRunWindows 评分取整与安全封顶', () => {
  it.each([
    [80, 81, 81], // 80.5 → 81
    [79, 80, 80], // 79.5 → 80
    [80, 80, 80],
    [85, 80, 83], // 82.5 → 83
    [90, 91, 91], // 90.5 → 91
  ])('分数 %i 与 %i 的窗口平均分为 %i（Math.round）', (first, second, expected) => {
    const windows = findBestRunWindows(
      [
        assessment('2026-12-18T14:00', {}, { score: first }),
        assessment('2026-12-18T15:00', {}, { score: second }),
      ],
      [makeDaily()],
    );
    expect(windows[0].score).toBe(expected);
  });

  it('窗口内任一小时 safetyAlert 非 null → 最终分封顶 25，等级按最终分', () => {
    const windows = findBestRunWindows(
      [
        assessment('2026-12-18T14:00', {}, { score: 90 }),
        assessment('2026-12-18T15:00', {}, { score: 40, safetyAlert: '当前有雷暴天气，严禁户外跑步，请改室内训练或休息。' }),
      ],
      [makeDaily()],
    );
    expect(windows).toHaveLength(1);
    // 平均 Math.round(65) = 65 → Math.min(65, 25) = 25
    expect(windows[0].score).toBe(25);
    expect(windows[0].grade).toBe('danger');
    expect(windows[0].gradeLabel).toBe('不建议');
    expect(windows[0].reason).toContain('安全警示');
  });

  it('封顶是 Math.min（不会把本来低于 25 的窗口分抬高）', () => {
    const windows = findBestRunWindows(
      [
        assessment('2026-12-18T14:00', {}, { score: 10 }),
        assessment('2026-12-18T15:00', {}, { score: 20, safetyAlert: 'alert' }),
      ],
      [makeDaily()],
    );
    expect(windows[0].score).toBe(15);
    expect(windows[0].grade).toBe('danger');
  });

  it('单小时退化窗口同样应用 safetyAlert 封顶', () => {
    const windows = findBestRunWindows(
      [assessment('2026-12-18T14:00', {}, { score: 90, safetyAlert: 'alert' })],
      [makeDaily()],
    );
    expect(windows[0].score).toBe(25);
    expect(windows[0].grade).toBe('danger');
  });
});

describe('findBestRunWindows 排序与贪心挑选 (SPEC §5.3)', () => {
  it('按最终分降序，跳过与已选窗口重叠的候选', () => {
    const hours = hourlyRun(4, (index) => ({ score: [95, 90, 70, 60][index] }));
    const windows = findBestRunWindows(hours, [makeDaily()]);

    // 候选：w0=93, w1=80, w2=65；选 w0（索引 0）→ w1 重叠跳过 → 选 w2（索引 2）。
    expect(windows.map((window) => window.score)).toEqual([93, 65]);
    expect(windows.map((window) => window.startTime)).toEqual([
      '2026-12-18T14:00',
      '2026-12-18T16:00',
    ]);
  });

  it('同分时 maxPrecipProb 升序优先于 startTime 升序', () => {
    const probabilities = [50, 20, 10, 20, 60];
    const hours = hourlyRun(5, (index) => ({
      score: 80,
      hour: { precipitationProbability: probabilities[index] },
    }));
    // 窗口 maxPrecipProb：w0=50、w1=20、w2=20、w3=60。
    // 同分 20：w1(15:00) 先于 w2(16:00)；选中 w1 后 w2、w0 重叠被跳过，w3 索引差 2 可入选。
    const windows = findBestRunWindows(hours, [makeDaily()]);

    expect(windows.map((window) => window.maxPrecipProb)).toEqual([20, 60]);
    expect(windows.map((window) => window.startTime)).toEqual([
      '2026-12-18T15:00',
      '2026-12-18T17:00',
    ]);
  });

  it('同分且 maxPrecipProb 相同时 startTime 升序（更早优先）', () => {
    const hours = hourlyRun(6, () => ({ score: 80, hour: { precipitationProbability: 10 } }));
    const windows = findBestRunWindows(hours, [makeDaily()]);
    expect(windows.map((window) => window.startTime)).toEqual([
      '2026-12-18T14:00',
      '2026-12-18T16:00',
      '2026-12-18T18:00',
    ]);
  });

  it('贪心最多选 3 个互不重叠窗口', () => {
    const hours = hourlyRun(8, () => ({ score: 80, hour: { precipitationProbability: 10 } }));
    const windows = findBestRunWindows(hours, [makeDaily()]);
    expect(windows).toHaveLength(3);
    expect(windows.map((window) => window.startTime)).toEqual([
      '2026-12-18T14:00',
      '2026-12-18T16:00',
      '2026-12-18T18:00',
    ]);
  });

  it('所有候选互相重叠时只选 1 个', () => {
    const hours = hourlyRun(3, (index) => ({ score: [95, 90, 70][index] }));
    const windows = findBestRunWindows(hours, [makeDaily()]);
    expect(windows).toHaveLength(1);
    expect(windows[0].startTime).toBe('2026-12-18T14:00');
    expect(windows[0].score).toBe(93);
  });

  it('不修改入参数组顺序，重复调用结果一致', () => {
    const hours = hourlyRun(5, (index) => ({ score: [70, 90, 80, 95, 60][index] }));
    const timeBefore = hours.map((entry) => entry.hour.time);
    const first = findBestRunWindows(hours, [makeDaily()]);
    const second = findBestRunWindows(hours, [makeDaily()]);
    expect(hours.map((entry) => entry.hour.time)).toEqual(timeBefore);
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
  });
});

describe('窗口起止时间与挂钟进位 (addOneHourIso, SPEC §5.3)', () => {
  const cases: Array<[string, string]> = [
    ['2026-12-18T14:00', '2026-12-18T15:00'],
    ['2026-12-18T05:30', '2026-12-18T06:30'],
    ['2026-12-18T23:59', '2026-12-19T00:59'],
    ['2026-12-18T23:00', '2026-12-19T00:00'],
    ['2026-01-31T23:00', '2026-02-01T00:00'],
    ['2026-02-28T23:00', '2026-03-01T00:00'],
    ['2028-02-28T23:00', '2028-02-29T00:00'],
    ['2028-02-29T23:00', '2028-03-01T00:00'],
    ['2000-02-28T23:00', '2000-02-29T00:00'],
    ['2100-02-28T23:00', '2100-03-01T00:00'],
    ['2026-04-30T23:00', '2026-05-01T00:00'],
    ['2026-12-31T23:00', '2027-01-01T00:00'],
  ];

  it.each(cases)('%s + 1h → %s', (input, expected) => {
    expect(addOneHourIso(input)).toBe(expected);
  });

  it('非法输入原样返回', () => {
    expect(addOneHourIso('')).toBe('');
    expect(addOneHourIso('not-a-time')).toBe('not-a-time');
    expect(addOneHourIso('2026-13-01T00:00')).toBe('2026-13-01T00:00');
    expect(addOneHourIso('2026-12-18T24:00')).toBe('2026-12-18T24:00');
    expect(addOneHourIso('2026-02-30T10:00')).toBe('2026-02-30T10:00');
  });

  it('2 小时窗口 endTime = addOneHourIso(第二小时)（跨日示例）', () => {
    const windows = findBestRunWindows(
      [
        assessment('2026-12-18T23:00', {}, { score: 80 }),
        assessment('2026-12-19T00:00', {}, { score: 80 }),
      ],
      [
        makeDaily({
          sunrise: '2026-12-19T07:30',
          sunset: '2026-12-19T17:00',
        }),
      ],
    );
    expect(windows[0].startTime).toBe('2026-12-18T23:00');
    expect(windows[0].endTime).toBe('2026-12-19T01:00');
  });
});

describe('getDaylightPhase / 光线标签 (SPEC §5.3)', () => {
  // 默认 daily：sunrise 07:20 → 06:50 起 morning；09:30 起 daytime；sunset 17:00 → 16:00 起 evening；17:45 起 night。
  const day = [makeDaily()];

  const cases: Array<[string, string]> = [
    ['2026-12-18T00:00', 'night'],
    ['2026-12-18T05:00', 'night'],
    ['2026-12-18T06:49', 'night'],
    ['2026-12-18T06:50', 'morning'],
    ['2026-12-18T07:20', 'morning'],
    ['2026-12-18T09:29', 'morning'],
    ['2026-12-18T09:30', 'daytime'],
    ['2026-12-18T12:00', 'daytime'],
    ['2026-12-18T15:59', 'daytime'],
    ['2026-12-18T16:00', 'evening'],
    ['2026-12-18T17:00', 'evening'],
    ['2026-12-18T17:44', 'evening'],
    ['2026-12-18T17:45', 'night'],
    ['2026-12-18T23:00', 'night'],
  ];

  it.each(cases)('%s → %s（边界归后一段）', (time, expected) => {
    expect(getDaylightPhase(time, day)).toBe(expected);
  });

  it('四个光线标签逐字匹配 SPEC / ADR-011', () => {
    expect(DAYLIGHT_LABELS).toEqual({
      morning: '晨跑 · 日出光线',
      daytime: '白天',
      evening: '傍晚 · 日落前后',
      night: '夜跑 · 建议反光装备',
    });
    expect(getDaylightLabel('morning')).toBe('晨跑 · 日出光线');
    expect(getDaylightLabel('daytime')).toBe('白天');
    expect(getDaylightLabel('evening')).toBe('傍晚 · 日落前后');
    expect(getDaylightLabel('night')).toBe('夜跑 · 建议反光装备');
  });

  it('找不到同日期条目 → night', () => {
    expect(getDaylightPhase('2026-12-19T08:00', day)).toBe('night');
    expect(getDaylightPhase('2026-12-17T12:00', day)).toBe('night');
    expect(getDaylightPhase('2026-12-18T08:00', [])).toBe('night');
  });

  it('按日期精确匹配对应日的 sunrise / sunset（多日不同）', () => {
    const daily = [
      makeDaily(),
      makeDaily({
        date: '2026-12-19',
        sunrise: '2026-12-19T06:00',
        sunset: '2026-12-19T18:00',
      }),
    ];
    // 12-19 的 sunrise−30 = 05:30；若误用 12-18 的 06:50 会被判为 night。
    expect(getDaylightPhase('2026-12-19T06:20', daily)).toBe('morning');
    expect(getDaylightPhase('2026-12-19T09:30', daily)).toBe('daytime');
    // 12-19 的 sunset−60 = 17:00；17:20 属 evening。
    expect(getDaylightPhase('2026-12-19T17:20', daily)).toBe('evening');
    expect(getDaylightPhase('2026-12-19T18:44', daily)).toBe('evening');
    expect(getDaylightPhase('2026-12-19T18:45', daily)).toBe('night');
    // 12-18 仍按 12-18 的日照（17:45 后为 night；同一时刻在 12-19 仍是 evening）。
    expect(getDaylightPhase('2026-12-18T18:00', daily)).toBe('night');
  });

  it('sunrise / sunset 无法解析 → night', () => {
    expect(getDaylightPhase('2026-12-18T08:00', [makeDaily({ sunrise: 'bad' })])).toBe('night');
    expect(
      getDaylightPhase('2026-12-18T08:00', [makeDaily({ sunset: '2026-12-18Tea:00' })]),
    ).toBe('night');
    expect(getDaylightPhase('2026-12-18T08:00', [makeDaily({ sunrise: '' })])).toBe('night');
  });

  it('窗口 daylightPhase 以 startTime 判定，忽略预填的小时 daylightPhase', () => {
    const windows = findBestRunWindows(
      [
        assessment('2026-12-18T06:50', {}, { score: 80 }),
        assessment('2026-12-18T07:50', {}, { score: 80 }),
      ],
      day,
    );
    // 测试工厂故意把 assessment.daylightPhase 预填为 night；窗口仍应判定为 morning。
    expect(windows[0].daylightPhase).toBe('morning');
    expect(windows[0].daylightLabel).toBe('晨跑 · 日出光线');
  });

  it('跳过因缺失小时导致的非连续配对，不生成跨空洞的伪 2 小时窗口（ADR-014 / P2-3）', () => {
    // 04:00、05:00 缺失时，03:00 与 06:00 不连续应跳过，仅 06:00–08:00 合法。
    const withGap = [
      assessment('2026-12-18T03:00', {}, { score: 95 }),
      assessment('2026-12-18T06:00', {}, { score: 80 }),
      assessment('2026-12-18T07:00', {}, { score: 82 }),
    ];
    const windows = findBestRunWindows(withGap, day);
    expect(windows).toHaveLength(1);
    expect(windows[0].startTime).toBe('2026-12-18T06:00');
    expect(windows[0].endTime).toBe('2026-12-18T08:00');

    // 全部小时均不连续时返回空数组。
    const allDisjoint = [
      assessment('2026-12-18T03:00', {}, { score: 95 }),
      assessment('2026-12-18T06:00', {}, { score: 90 }),
    ];
    expect(findBestRunWindows(allDisjoint, day)).toEqual([]);
  });

  it('高纬度冬季日出晚于 09:30 时，日出前 30 分钟以前归 night，无区间反转（ADR-014）', () => {
    const highLatDay = [
      makeDaily({
        date: '2026-12-18',
        sunrise: '2026-12-18T10:15',
        sunset: '2026-12-18T15:00',
      }),
    ];
    expect(getDaylightPhase('2026-12-18T09:30', highLatDay)).toBe('night');
    expect(getDaylightPhase('2026-12-18T09:44', highLatDay)).toBe('night');
    expect(getDaylightPhase('2026-12-18T09:45', highLatDay)).toBe('morning');
    expect(getDaylightPhase('2026-12-18T10:14', highLatDay)).toBe('morning');
    expect(getDaylightPhase('2026-12-18T10:15', highLatDay)).toBe('daytime');
    expect(getDaylightPhase('2026-12-18T13:59', highLatDay)).toBe('daytime');
    expect(getDaylightPhase('2026-12-18T14:00', highLatDay)).toBe('evening');
    expect(getDaylightPhase('2026-12-18T15:45', highLatDay)).toBe('night');
  });
});
