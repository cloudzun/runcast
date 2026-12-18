import { recommendGear } from '../gearAdvisor';
import { makeCurrent, makeHourly } from './fixtures';

describe('recommendGear 全温区穿搭 (SPEC §5.4)', () => {
  const bands: Array<{
    name: string;
    feels: number;
    tops: string[];
    bottoms: string[];
    accessories: string[];
  }> = [
    {
      name: '>= 24°C 炎热',
      feels: 30,
      tops: ['超轻透气背心', '或网眼速干短袖'],
      bottoms: ['竞赛开衩短裤 / 轻量短裤'],
      accessories: [],
    },
    {
      name: '24°C 下边界仍属炎热',
      feels: 24,
      tops: ['超轻透气背心', '或网眼速干短袖'],
      bottoms: ['竞赛开衩短裤 / 轻量短裤'],
      accessories: [],
    },
    {
      name: '18–23.9°C 温暖（上边界 23.9）',
      feels: 23.9,
      tops: ['透气速干短袖'],
      bottoms: ['常规运动短裤'],
      accessories: [],
    },
    {
      name: '18–23.9°C 温暖（下边界 18）',
      feels: 18,
      tops: ['透气速干短袖'],
      bottoms: ['常规运动短裤'],
      accessories: [],
    },
    {
      name: '12–17.9°C 凉爽（上边界 17.9）',
      feels: 17.9,
      tops: ['速干短袖 或 轻薄速干长袖'],
      bottoms: ['运动短裤 或 半弹紧身短裤'],
      accessories: [],
    },
    {
      name: '12–17.9°C 凉爽（下边界 12）',
      feels: 12,
      tops: ['速干短袖 或 轻薄速干长袖'],
      bottoms: ['运动短裤 或 半弹紧身短裤'],
      accessories: [],
    },
    {
      name: '6–11.9°C 微凉（上边界 11.9）',
      feels: 11.9,
      tops: ['速干长袖', '可选轻量防风马甲'],
      bottoms: ['运动短裤 或 九分紧身裤'],
      accessories: [],
    },
    {
      name: '6–11.9°C 微凉（下边界 6）',
      feels: 6,
      tops: ['速干长袖', '可选轻量防风马甲'],
      bottoms: ['运动短裤 或 九分紧身裤'],
      accessories: [],
    },
    {
      name: '0–5.9°C 寒冷（上边界 5.9）',
      feels: 5.9,
      tops: ['保暖速干长袖打底', '轻量防风夹克'],
      bottoms: ['运动长裤 / 抓绒紧身裤'],
      accessories: ['薄跑步手套', '护耳发带/针织帽'],
    },
    {
      name: '0–5.9°C 寒冷（下边界 0）',
      feels: 0,
      tops: ['保暖速干长袖打底', '轻量防风夹克'],
      bottoms: ['运动长裤 / 抓绒紧身裤'],
      accessories: ['薄跑步手套', '护耳发带/针织帽'],
    },
    {
      name: '< 0°C 严寒',
      feels: -0.1,
      tops: ['保暖排汗内层', '抓绒中层 / 防风软壳外套'],
      bottoms: ['加厚防风保暖紧身裤'],
      accessories: ['防风手套', '保暖帽', '防风脖套（防冷空气呛喉）'],
    },
    {
      name: '< 0°C 严寒（-10）',
      feels: -10,
      tops: ['保暖排汗内层', '抓绒中层 / 防风软壳外套'],
      bottoms: ['加厚防风保暖紧身裤'],
      accessories: ['防风手套', '保暖帽', '防风脖套（防冷空气呛喉）'],
    },
  ];

  it.each(bands)('$name：上装 / 下装 / 配件逐字匹配', ({ feels, tops, bottoms, accessories }) => {
    const gear = recommendGear(makeHourly({ apparentTemperatureC: feels }));
    expect(gear.tops).toEqual(tops);
    expect(gear.bottoms).toEqual(bottoms);
    expect(gear.accessories).toEqual(accessories);
  });

  it('以 apparentTemperatureC（而非 temperatureC）选温区', () => {
    // temperatureC 很热但体感 10°C → 走 6–11.9 档
    const coldFeels = recommendGear(
      makeHourly({ temperatureC: 35, apparentTemperatureC: 10 }),
    );
    expect(coldFeels.tops).toEqual(['速干长袖', '可选轻量防风马甲']);
    expect(coldFeels.bottoms).toEqual(['运动短裤 或 九分紧身裤']);

    // temperatureC 很冷但体感 25°C → 走 >= 24 档
    const hotFeels = recommendGear(
      makeHourly({ temperatureC: -5, apparentTemperatureC: 25 }),
    );
    expect(hotFeels.tops).toEqual(['超轻透气背心', '或网眼速干短袖']);
  });
});

describe('recommendGear 叠加配件规则 (SPEC §5.4)', () => {
  it('降水：precipitationMm > 0 追加防雨帽与防泼水风壳', () => {
    const gear = recommendGear(
      makeHourly({ apparentTemperatureC: 20, precipitationMm: 0.1, precipitationProbability: 0 }),
    );
    expect(gear.accessories).toEqual([
      '带檐防雨帽（防止雨水进眼）',
      '超轻透气防泼水风壳',
    ]);
  });

  it('降水：precipitationProbability >= 50 追加（mm=0 也算）；49 不追加', () => {
    const byProbability = recommendGear(
      makeHourly({ apparentTemperatureC: 20, precipitationMm: 0, precipitationProbability: 50 }),
    );
    expect(byProbability.accessories).toEqual([
      '带檐防雨帽（防止雨水进眼）',
      '超轻透气防泼水风壳',
    ]);

    const below = recommendGear(
      makeHourly({ apparentTemperatureC: 20, precipitationMm: 0, precipitationProbability: 49 }),
    );
    expect(below.accessories).toEqual([]);
  });

  it('大风：windSpeedKmh >= 22 且体感 < 18°C 追加轻量防风皮肤衣', () => {
    const windy = recommendGear(
      makeHourly({ apparentTemperatureC: 17.9, windSpeedKmh: 22, windGustsKmh: 22 }),
    );
    expect(windy.accessories).toEqual(['轻量防风皮肤衣']);

    const warm = recommendGear(
      makeHourly({ apparentTemperatureC: 18, windSpeedKmh: 30, windGustsKmh: 30 }),
    );
    expect(warm.accessories).toEqual([]);

    const calm = recommendGear(
      makeHourly({ apparentTemperatureC: 10, windSpeedKmh: 21.9, windGustsKmh: 21.9 }),
    );
    expect(calm.accessories).toEqual([]);
  });

  it('强紫外线：仅白天且 uvIndex >= 6 追加遮阳帽与墨镜；5.9 不追加', () => {
    const strong = recommendGear(makeHourly({ apparentTemperatureC: 20, uvIndex: 6, isDay: true }));
    expect(strong.accessories).toEqual(['空顶遮阳帽', '防滑运动墨镜']);

    const medium = recommendGear(
      makeHourly({ apparentTemperatureC: 20, uvIndex: 5.9, isDay: true }),
    );
    expect(medium.accessories).toEqual([]);

    const nightStrongUv = recommendGear(
      makeHourly({ apparentTemperatureC: 20, uvIndex: 10, isDay: false }),
    );
    // 夜间不追加强紫外线配件，只追加夜间装备。
    expect(nightStrongUv.accessories).toEqual(['反光条/亮色上衣', '夜跑警示灯或头灯']);
  });

  it('夜间：!isDay 追加反光上衣与夜跑警示灯', () => {
    const night = recommendGear(makeHourly({ apparentTemperatureC: 20, isDay: false }));
    expect(night.accessories).toEqual(['反光条/亮色上衣', '夜跑警示灯或头灯']);
  });

  it('多重条件叠加：按基础温区 → 降水 → 大风 → 强 UV → 夜间 的顺序追加', () => {
    const gear = recommendGear(
      makeHourly({
        apparentTemperatureC: 0,
        precipitationMm: 0.5,
        precipitationProbability: 5,
        windSpeedKmh: 25,
        windGustsKmh: 25,
        uvIndex: 7,
        isDay: true,
      }),
    );
    expect(gear.accessories).toEqual([
      '薄跑步手套',
      '护耳发带/针织帽',
      '带檐防雨帽（防止雨水进眼）',
      '超轻透气防泼水风壳',
      '轻量防风皮肤衣',
      '空顶遮阳帽',
      '防滑运动墨镜',
    ]);
  });

  it('严寒 + 夜间 + 降水 + 大风的完整叠加顺序', () => {
    const gear = recommendGear(
      makeHourly({
        apparentTemperatureC: -2,
        precipitationMm: 0,
        precipitationProbability: 60,
        windSpeedKmh: 25,
        windGustsKmh: 25,
        uvIndex: 12,
        isDay: false,
      }),
    );
    expect(gear.accessories).toEqual([
      '防风手套',
      '保暖帽',
      '防风脖套（防冷空气呛喉）',
      '带檐防雨帽（防止雨水进眼）',
      '超轻透气防泼水风壳',
      '轻量防风皮肤衣',
      '反光条/亮色上衣',
      '夜跑警示灯或头灯',
    ]);
  });
});

describe('recommendGear headline / tip 与纯度', () => {
  it('headline 取整后的体感温度，tip 固定包含开跑 10 分钟升温与出门微凉提醒（PRD F4）', () => {
    const gear = recommendGear(makeHourly({ apparentTemperatureC: 20.4 }));
    expect(gear.headline).toContain('20°C');
    expect(gear.headline.length).toBeGreaterThan(0);
    expect(gear.tip).toContain('10 分钟');
    expect(gear.tip).toContain('微凉');
    expect(gear.tip).not.toContain('多穿一层');

    const plain = recommendGear(makeHourly({ apparentTemperatureC: 20 }));
    expect(plain.tip).not.toContain('路面湿滑');
    expect(plain.tip).not.toContain('风力较大');
    expect(plain.tip).not.toContain('紫外线较强');
    expect(plain.tip).not.toContain('夜间跑步');
  });

  it('tip 附加特殊天气提示：降水 / 大风 / 强 UV / 夜间', () => {
    const wet = recommendGear(makeHourly({ precipitationMm: 1 }));
    expect(wet.tip).toContain('路面湿滑');

    const windy = recommendGear(makeHourly({ windSpeedKmh: 22 }));
    expect(windy.tip).toContain('风力较大');

    const sunny = recommendGear(makeHourly({ uvIndex: 6, isDay: true }));
    expect(sunny.tip).toContain('紫外线较强');

    const night = recommendGear(makeHourly({ isDay: false }));
    expect(night.tip).toContain('夜间跑步');
  });

  it('同时接受 CurrentWeather 与 HourlyWeather 入参', () => {
    const fromCurrent = recommendGear(makeCurrent({ apparentTemperatureC: 20 }));
    const fromHourly = recommendGear(makeHourly({ apparentTemperatureC: 20 }));
    expect(fromCurrent).toEqual(fromHourly);
  });

  it('纯函数：每次返回全新数组，修改返回值不影响后续调用', () => {
    const point = makeHourly({ apparentTemperatureC: 26 });
    const first = recommendGear(point);
    const second = recommendGear(point);

    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(second.tops).not.toBe(first.tops);
    expect(second.bottoms).not.toBe(first.bottoms);
    expect(second.accessories).not.toBe(first.accessories);

    first.tops.push('mutated');
    first.accessories.push('mutated');
    expect(recommendGear(point)).toEqual(second);
  });
});
