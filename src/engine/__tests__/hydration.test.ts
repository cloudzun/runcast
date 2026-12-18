import { recommendHydration } from '../hydration';
import { makeCurrent, makeHourly } from './fixtures';

describe('recommendHydration 每小时补水 (SPEC §5.5)', () => {
  const cases: Array<{
    name: string;
    temperatureC: number;
    dewPointC: number;
    water: string;
    electrolytes: boolean;
    noteKeyword: string;
  }> = [
    {
      name: '高温 28°C → 600–850，需电解质',
      temperatureC: 28,
      dewPointC: 0,
      water: '600–850 ml/小时',
      electrolytes: true,
      noteKeyword: '每 45 分钟',
    },
    {
      name: '高露点 20°C（气温不高）也进入最高档',
      temperatureC: 15,
      dewPointC: 20,
      water: '600–850 ml/小时',
      electrolytes: true,
      noteKeyword: '每 45 分钟',
    },
    {
      name: '气温 22°C → 450–650，需电解质',
      temperatureC: 22,
      dewPointC: 0,
      water: '450–650 ml/小时',
      electrolytes: true,
      noteKeyword: '60 分钟',
    },
    {
      name: '露点 16°C → 450–650，需电解质',
      temperatureC: 10,
      dewPointC: 16,
      water: '450–650 ml/小时',
      electrolytes: true,
      noteKeyword: '60 分钟',
    },
    {
      name: '气温 22°C 且露点 20°C：最高档优先',
      temperatureC: 22,
      dewPointC: 20,
      water: '600–850 ml/小时',
      electrolytes: true,
      noteKeyword: '每 45 分钟',
    },
    {
      name: '12–21.9°C 且露点 < 16 → 300–500，不需电解质',
      temperatureC: 21.9,
      dewPointC: 15.9,
      water: '300–500 ml/小时',
      electrolytes: false,
      noteKeyword: '75 分钟',
    },
    {
      name: '12°C 下边界 → 300–500',
      temperatureC: 12,
      dewPointC: 0,
      water: '300–500 ml/小时',
      electrolytes: false,
      noteKeyword: '75 分钟',
    },
    {
      name: '11.9°C → 200–350，不需电解质',
      temperatureC: 11.9,
      dewPointC: 0,
      water: '200–350 ml/小时',
      electrolytes: false,
      noteKeyword: '口渴感钝化',
    },
    {
      name: '严寒 -5°C → 200–350',
      temperatureC: -5,
      dewPointC: -10,
      water: '200–350 ml/小时',
      electrolytes: false,
      noteKeyword: '1 小时',
    },
  ];

  it.each(cases)('$name', ({ temperatureC, dewPointC, water, electrolytes, noteKeyword }) => {
    const advice = recommendHydration(makeHourly({ temperatureC, dewPointC }));
    expect(advice.waterPerHourMl).toBe(water);
    expect(advice.needElectrolytes).toBe(electrolytes);
    expect(advice.electrolyteNote).toContain(noteKeyword);
    expect(advice.waterPerHourMl).toContain('\u2013'); // en dash U+2013
    expect(advice.waterPerHourMl).not.toContain('-');
  });

  it('低温档提示跑超 1 小时仍需规律补水', () => {
    const advice = recommendHydration(makeHourly({ temperatureC: 5, dewPointC: -5 }));
    expect(advice.needElectrolytes).toBe(false);
    expect(advice.electrolyteNote).toContain('1 小时');
    expect(advice.electrolyteNote).toContain('补水');
  });
});

describe('recommendHydration UV 防晒 (SPEC §5.5)', () => {
  const cases: Array<[number, boolean, string]> = [
    [0, true, '低'],
    [2.9, true, '低'],
    [3, true, '中等'],
    [5.9, true, '中等'],
    [6, true, '高'],
    [7.9, true, '高'],
    [8, true, '极高'],
    [12, true, '极高'],
    [12, false, '低'],
    [8, false, '低'],
    [0, false, '低'],
  ];

  it.each(cases)('uv=%d / isDay=%s → UV 等级 %s', (uvIndex, isDay, expected) => {
    const advice = recommendHydration(makeHourly({ uvIndex, isDay }));
    expect(advice.uvLevelLabel).toBe(expected);
  });

  it('各 UV 等级的防晒提示文案', () => {
    const low = recommendHydration(makeHourly({ uvIndex: 2, isDay: true }));
    expect(low.sunProtectionNote).toBe('无需防晒。');

    const medium = recommendHydration(makeHourly({ uvIndex: 3, isDay: true }));
    expect(medium.sunProtectionNote).toBe('建议涂抹轻薄防汗防晒霜或戴帽。');

    const high = recommendHydration(makeHourly({ uvIndex: 6, isDay: true }));
    expect(high.sunProtectionNote).toBe('建议 SPF50+ 运动防汗防晒霜 + 遮阳帽 + 墨镜。');

    const extreme = recommendHydration(makeHourly({ uvIndex: 8, isDay: true }));
    expect(extreme.sunProtectionNote).toBe(
      '强烈建议避开 11:00–15:00 暴晒时段，做好全面物理防晒。',
    );
    expect(extreme.sunProtectionNote).toContain('\u2013');
  });

  it('夜间即使 uvIndex 很高也判为低（无需防晒）', () => {
    const night = recommendHydration(makeHourly({ uvIndex: 11, isDay: false }));
    expect(night.uvLevelLabel).toBe('低');
    expect(night.sunProtectionNote).toBe('无需防晒。');
  });

  it('补水与 UV 两套判定互相独立', () => {
    const advice = recommendHydration(
      makeHourly({ temperatureC: 30, dewPointC: 22, uvIndex: 0, isDay: false }),
    );
    expect(advice.waterPerHourMl).toBe('600–850 ml/小时');
    expect(advice.needElectrolytes).toBe(true);
    expect(advice.uvLevelLabel).toBe('低');
  });
});

describe('recommendHydration 入参与纯度', () => {
  it('同时接受 CurrentWeather 与 HourlyWeather', () => {
    const fromCurrent = recommendHydration(
      makeCurrent({ temperatureC: 26, dewPointC: 18, uvIndex: 6, isDay: true }),
    );
    const fromHourly = recommendHydration(
      makeHourly({ temperatureC: 26, dewPointC: 18, uvIndex: 6, isDay: true }),
    );
    expect(fromCurrent).toEqual(fromHourly);
  });

  it('纯函数：重复调用深相等且为全新对象', () => {
    const point = makeHourly({ temperatureC: 27, dewPointC: 18, uvIndex: 7, isDay: true });
    const first = recommendHydration(point);
    const second = recommendHydration(point);
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
  });
});
