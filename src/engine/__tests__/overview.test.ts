import type { HourlyWeather } from '@/types';
import {
  calculatePaceImpact,
  calculateRunScore,
  evaluateDailyRunScore,
  evaluateRunOverview,
  findBestRunWindows,
  getDaylightPhase,
  recommendGear,
  recommendHydration,
} from '../index';
import { makeAirQuality, makeBundle, makeCurrent, makeDaily, makeHourly } from './fixtures';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 独立生成挂钟加小时的 ISO 字符串（测试内使用 UTC，避免受宿主时区影响）。 */
function isoAt(startIso: string, offsetHours: number): string {
  const [datePart, timePart] = startIso.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const hour = Number(timePart.split(':')[0]);
  const dt = new Date(Date.UTC(year, month - 1, day, hour + offsetHours));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}T${pad2(
    dt.getUTCHours(),
  )}:00`;
}

/** 产生会得到恰好 45 分（allWindowsPoor=false）的高负荷单小时天气。 */
function hourScoring45(): Partial<HourlyWeather> {
  return {
    apparentTemperatureC: 22, // thermal 9
    dewPointC: 18.5, // humidity 10
    weatherCode: 0,
    precipitationMm: 0,
    precipitationProbability: 0,
    windSpeedKmh: 36, // wind 26
    windGustsKmh: 36,
    uvIndex: 8, // uv 10
    isDay: true,
    airQuality: makeAirQuality({ usAqi: 35, ozone: 60 }),
  };
}

describe('evaluateRunOverview 聚合入口 (SPEC §5.8)', () => {
  it('一次性产出所有字段，next24Hours 从 current 所在小时起截取 24 条', () => {
    const start = '2026-12-18T08:00';
    const hourly = Array.from({ length: 30 }, (_, index) =>
      makeHourly({
        time: isoAt(start, index),
        temperatureC: 10 + (index % 3),
        apparentTemperatureC: 9 + (index % 3),
      }),
    );
    const daily = [
      makeDaily({ date: '2026-12-18' }),
      makeDaily({
        date: '2026-12-19',
        sunrise: '2026-12-19T07:20',
        sunset: '2026-12-19T17:00',
      }),
    ];
    const current = makeCurrent({
      time: '2026-12-18T14:15',
      temperatureC: 30,
      dewPointC: 20,
    });
    const bundle = makeBundle({ current, hourly, daily });

    const overview = evaluateRunOverview(bundle);

    // current.time = 14:15 → 所在小时 14:00 位于 hourly[6]。
    expect(hourly[6]?.time).toBe('2026-12-18T14:00');
    expect(overview.next24Hours).toHaveLength(24);
    expect(overview.next24Hours[0]?.hour).toBe(hourly[6]);
    expect(overview.next24Hours[23]?.hour).toBe(hourly[29]);
    expect(overview.next24Hours[0]?.hour.time).toBe('2026-12-18T14:00');
    expect(overview.next24Hours[23]?.hour.time).toBe('2026-12-19T13:00');
    // 不包含 current 所在小时之前的条目（hourly[0..5]）。
    expect(overview.next24Hours.some((entry) => entry.hour === hourly[5])).toBe(false);

    for (const entry of overview.next24Hours) {
      expect(entry.scoreResult).toEqual(calculateRunScore(entry.hour));
      expect(entry.daylightPhase).toBe(getDaylightPhase(entry.hour.time, daily));
    }

    expect(overview.currentScore).toEqual(calculateRunScore(current));
    expect(overview.gear).toEqual(recommendGear(current));
    expect(overview.hydration).toEqual(recommendHydration(current));
    expect(overview.paceImpact).toEqual(
      calculatePaceImpact(current.temperatureC, current.dewPointC),
    );
    // 气温 30 + 露点 20 = 50 → extreme（而非用体感温度 12 计算）。
    expect(overview.paceImpact.heatLoadIndex).toBe(50);
    expect(overview.paceImpact.level).toBe('extreme');
    expect(overview.hydration.waterPerHourMl).toBe('600–850 ml/小时');
    expect(overview.hydration.needElectrolytes).toBe(true);

    expect(overview.bestWindows).toEqual(findBestRunWindows(overview.next24Hours, daily));
    expect(overview.bestWindows.length).toBeLessThanOrEqual(3);
    expect(overview.bestWindows.length).toBeGreaterThan(0);
    expect(overview.allWindowsPoor).toBe(false);

    expect(overview.dailyAssessments).toEqual(daily.map((day) => evaluateDailyRunScore(day)));
    expect(overview.dailyAssessments.map((assessment) => assessment.day)).toEqual(daily);
  });

  it('hourly 少于 24 条时全部截取（最多 24）', () => {
    const hourly = [
      makeHourly({ time: '2026-12-18T14:00' }),
      makeHourly({ time: '2026-12-18T15:00' }),
    ];
    const bundle = makeBundle({
      current: makeCurrent({ time: '2026-12-18T14:00' }),
      hourly,
    });
    const overview = evaluateRunOverview(bundle);
    expect(overview.next24Hours).toHaveLength(2);
    expect(overview.next24Hours[0]?.hour).toBe(hourly[0]);
    expect(overview.next24Hours[1]?.hour).toBe(hourly[1]);
  });

  it('找不到 current 所在小时时，从首个 >= 当前小时前缀的条目开始', () => {
    const hourly = [
      makeHourly({ time: '2026-12-18T12:00' }),
      makeHourly({ time: '2026-12-18T16:00' }),
      makeHourly({ time: '2026-12-18T17:00' }),
    ];
    const overview = evaluateRunOverview(
      makeBundle({ current: makeCurrent({ time: '2026-12-18T14:15' }), hourly }),
    );
    expect(overview.next24Hours).toHaveLength(2);
    expect(overview.next24Hours[0]?.hour.time).toBe('2026-12-18T16:00');
    expect(overview.next24Hours[1]?.hour.time).toBe('2026-12-18T17:00');
  });

  it('所有逐时条目都早于当前小时时回退到索引 0（SPEC §4.4 对齐口径）', () => {
    const hourly = [
      makeHourly({ time: '2026-12-18T08:00' }),
      makeHourly({ time: '2026-12-18T09:00' }),
    ];
    const overview = evaluateRunOverview(
      makeBundle({ current: makeCurrent({ time: '2026-12-18T14:15' }), hourly }),
    );
    expect(overview.next24Hours).toHaveLength(2);
    expect(overview.next24Hours[0]?.hour.time).toBe('2026-12-18T08:00');
  });

  it('空 hourly：next24Hours=[]、bestWindows=[]、allWindowsPoor=true，其余字段仍产出', () => {
    const bundle = makeBundle({ hourly: [], daily: [makeDaily()] });
    const overview = evaluateRunOverview(bundle);

    expect(overview.next24Hours).toEqual([]);
    expect(overview.bestWindows).toEqual([]);
    expect(overview.allWindowsPoor).toBe(true);
    expect(overview.currentScore).toEqual(calculateRunScore(bundle.current));
    expect(overview.dailyAssessments).toEqual([evaluateDailyRunScore(bundle.daily[0])]);
    expect(overview.gear).toEqual(recommendGear(bundle.current));
    expect(overview.hydration).toEqual(recommendHydration(bundle.current));
    expect(overview.paceImpact).toEqual(
      calculatePaceImpact(bundle.current.temperatureC, bundle.current.dewPointC),
    );
  });
});

describe('evaluateRunOverview allWindowsPoor 规则 (SPEC §5.3)', () => {
  it('全部窗口都很差（雷暴封顶后 20 分 < 45）→ true', () => {
    const hourly = Array.from({ length: 3 }, (_, index) =>
      makeHourly({ time: isoAt('2026-12-18T14:00', index), weatherCode: 95 }),
    );
    const overview = evaluateRunOverview(
      makeBundle({ current: makeCurrent({ time: '2026-12-18T14:15' }), hourly }),
    );
    expect(overview.next24Hours.every((entry) => entry.scoreResult.score === 20)).toBe(true);
    expect(overview.bestWindows[0]?.score).toBe(20);
    expect(overview.allWindowsPoor).toBe(true);
  });

  it('边界：最高窗口分 = 45 → false；= 44 → true', () => {
    const hourly45 = [makeHourly({ time: '2026-12-18T14:00', ...hourScoring45() })];
    const overview45 = evaluateRunOverview(
      makeBundle({ current: makeCurrent({ time: '2026-12-18T14:15' }), hourly: hourly45 }),
    );
    expect(overview45.next24Hours[0]?.scoreResult.score).toBe(45);
    expect(overview45.bestWindows).toHaveLength(1);
    expect(overview45.bestWindows[0]?.score).toBe(45);
    expect(overview45.allWindowsPoor).toBe(false);

    const hourly44 = [
      makeHourly({ time: '2026-12-18T14:00', ...hourScoring45(), dewPointC: 19 }),
    ];
    const overview44 = evaluateRunOverview(
      makeBundle({ current: makeCurrent({ time: '2026-12-18T14:15' }), hourly: hourly44 }),
    );
    expect(overview44.next24Hours[0]?.scoreResult.score).toBe(44);
    expect(overview44.bestWindows[0]?.score).toBe(44);
    expect(overview44.allWindowsPoor).toBe(true);
  });

  it('allWindowsPoor 只由最佳窗口最高分决定（与 currentScore 无关）', () => {
    const stormyHour = makeHourly({ time: '2026-12-18T15:00', weatherCode: 95 });
    const current = makeCurrent({ time: '2026-12-18T14:15' }); // current 本身 100 分
    const overview = evaluateRunOverview(makeBundle({ current, hourly: [stormyHour] }));
    expect(overview.currentScore.score).toBe(100);
    expect(overview.bestWindows[0]?.score).toBe(20);
    expect(overview.allWindowsPoor).toBe(true);
  });
});

describe('evaluateRunOverview 纯函数与确定性', () => {
  it('重复调用深相等、返回全新对象，且不改动入参 bundle', () => {
    const hourly = Array.from({ length: 26 }, (_, index) =>
      makeHourly({ time: isoAt('2026-12-18T10:00', index) }),
    );
    const bundle = makeBundle({
      current: makeCurrent({ time: '2026-12-18T14:15' }),
      hourly,
      daily: [makeDaily(), makeDaily({ date: '2026-12-19' })],
    });
    const snapshot = JSON.parse(JSON.stringify(bundle)) as unknown;

    const first = evaluateRunOverview(bundle);
    const second = evaluateRunOverview(bundle);

    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(second.next24Hours).not.toBe(first.next24Hours);
    expect(second.currentScore).not.toBe(first.currentScore);
    expect(bundle).toEqual(snapshot);
    expect(bundle.hourly).toBe(hourly);
  });

  it('全部算法均为纯函数：输出不依赖调用时刻 / 宿主时区（无 Date.now / new Date）', () => {
    // 冻结系统时间不应改变结果（若实现读取当前时间，这里会暴露差异）。
    const originalNow = Date.now;
    const bundle = makeBundle({
      current: makeCurrent({ time: '2026-12-31T23:15' }),
      hourly: [
        makeHourly({ time: '2026-12-31T23:00' }),
        makeHourly({ time: '2027-01-01T00:00' }),
      ],
      daily: [
        makeDaily({ date: '2026-12-31' }),
        makeDaily({ date: '2027-01-01', sunrise: '2027-01-01T07:20', sunset: '2027-01-01T17:00' }),
      ],
    });

    try {
      Date.now = () => 0;
      const atZero = evaluateRunOverview(bundle);
      Date.now = () => 1_900_000_000_000;
      const atFuture = evaluateRunOverview(bundle);
      expect(atFuture).toEqual(atZero);
      expect(atZero.next24Hours[0]?.hour.time).toBe('2026-12-31T23:00');
      expect(atZero.next24Hours[1]?.hour.time).toBe('2027-01-01T00:00');
      expect(atZero.bestWindows[0]?.endTime).toBe('2027-01-01T01:00');
    } finally {
      Date.now = originalNow;
    }
  });
});
