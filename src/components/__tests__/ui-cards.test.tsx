import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { WeatherIconKind } from '@/types';
import * as Components from '@/components';
import {
  AdvicePanel,
  AirQualityCard,
  BestWindowCard,
  GradeBadge,
  ScoreGauge,
  Skeleton,
  WeatherIcon,
  WeatherMetricsGrid,
} from '@/components';
import {
  makeCurrent,
  makeScore,
  makeWindow,
  sampleAirQuality,
  sampleCity,
  sampleDaily,
  sampleGear,
  sampleHydration,
  samplePaceImpact,
  sampleScore,
  sampleWindow,
} from './fixtures';

afterEach(() => {
  cleanup();
});

describe('components barrel (SPEC §6)', () => {
  it('exports every documented component from the barrel index', () => {
    const exported = [
      Components.Skeleton,
      Components.GradeBadge,
      Components.ScoreGauge,
      Components.BestWindowCard,
      Components.AdvicePanel,
      Components.AirQualityCard,
      Components.WeatherMetricsGrid,
      Components.HourlyTimeline,
      Components.DailyForecast,
      Components.CityManager,
      Components.WeatherIcon,
    ];
    for (const component of exported) {
      expect(typeof component).toBe('function');
    }
  });
});

describe('Skeleton', () => {
  it('renders an animated, screen-reader-hidden placeholder block with custom classes', () => {
    const { container } = render(<Skeleton className="h-6 w-32" />);
    const skeleton = container.firstElementChild;
    expect(skeleton).toHaveClass('animate-pulse', 'h-6', 'w-32');
    expect(skeleton).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('WeatherIcon', () => {
  it('renders a decorative svg and tolerates unknown runtime kinds', () => {
    const { container, rerender } = render(<WeatherIcon kind="thunderstorm" className="h-8 w-8" />);
    const icon = container.querySelector('svg');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveClass('h-8', 'w-8');

    rerender(<WeatherIcon kind={'not-a-real-kind' as WeatherIconKind} />);
    expect(container.querySelector('svg')).not.toBeNull();
  });
});

describe('GradeBadge', () => {
  it('renders all five grades with the unified semantic palette, an icon and a Chinese label', () => {
    const grades = [
      { grade: 'excellent', label: '极佳', text: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' },
      { grade: 'good', label: '适宜', text: 'text-teal-600', bg: 'bg-teal-50', border: 'border-teal-200' },
      { grade: 'fair', label: '一般', text: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' },
      { grade: 'poor', label: '较差', text: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-200' },
      { grade: 'danger', label: '不建议', text: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200' },
    ] as const;

    const { container } = render(
      <div>
        {grades.map((item) => (
          <GradeBadge key={item.grade} grade={item.grade} label={item.label} />
        ))}
      </div>,
    );

    for (const item of grades) {
      const label = within(container).getByText(item.label);
      const badge = label.parentElement as HTMLElement;
      expect(badge).toHaveClass(item.text, item.bg, item.border);
      expect(badge.querySelector('svg')).not.toBeNull();
    }
  });

  it('shows the rounded score next to the label and falls back to the default label for blank labels', () => {
    render(
      <>
        <GradeBadge grade="good" score={78.4} />
        <GradeBadge grade="fair" label="   " />
      </>,
    );
    expect(screen.getByText('78')).toBeInTheDocument();
    expect(screen.getByText('适宜')).toBeInTheDocument();
    expect(screen.getByText('一般')).toBeInTheDocument();
  });
});

describe('ScoreGauge', () => {
  it('renders current weather, today range, SVG ring score, summary and at most four factors', () => {
    render(
      <ScoreGauge
        city={sampleCity}
        current={makeCurrent()}
        todayDaily={sampleDaily}
        scoreResult={sampleScore}
      />,
    );

    expect(screen.getByText('北京')).toBeInTheDocument();
    expect(screen.getByText('14:00 实况')).toBeInTheDocument();
    expect(screen.getByText('大致晴朗')).toBeInTheDocument();
    const mainTemperature = screen.getByText('12', { selector: 'p.text-5xl' });
    expect(mainTemperature).toHaveTextContent('12°C');
    expect(mainTemperature).toHaveClass('text-5xl', 'font-bold', 'tabular-nums');
    expect(screen.getByText('10°C')).toBeInTheDocument();
    expect(screen.getByText('最高 15° / 最低 3°')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '跑步适宜度评分 86 分（满分 100 分），等级：极佳' })).toBeInTheDocument();
    expect(screen.getByText('86')).toBeInTheDocument();
    expect(screen.getByText('极佳')).toBeInTheDocument();
    expect(screen.getByText('体感舒适，适合有氧训练。')).toBeInTheDocument();

    const factorList = screen.getByRole('list', { name: '关键影响因子' });
    expect(within(factorList).getAllByRole('listitem')).toHaveLength(4);
    expect(within(factorList).getByText('体感舒适')).toBeInTheDocument();
    expect(within(factorList).getByText('风速偏大')).toBeInTheDocument();
    expect(within(factorList).getByText('−6')).toBeInTheDocument();
    expect(within(factorList).queryByText('空气优')).not.toBeInTheDocument();
    expect(factorList.querySelectorAll('svg')).toHaveLength(0);

    // Visible penalty details for touchscreen readability (P2-5).
    const detailBox = screen.getByTestId('factor-details');
    expect(detailBox).toHaveTextContent('风速偏大：');
    expect(detailBox).toHaveTextContent('风速 20 km/h，逆风路段注意阻力');
    expect(detailBox).toHaveTextContent('露点偏高：');
    expect(detailBox).not.toHaveTextContent('体感舒适：');
  });

  it('handles missing todayDaily, unknown weather code, invalid time, empty factors and out-of-range scores', () => {
    const longName = '一个非常非常非常长的城市名称用于验证长度不会撑破布局';
    render(
      <ScoreGauge
        city={{ ...sampleCity, name: longName }}
        current={makeCurrent({ time: 'bad', weatherCode: 999, temperatureC: -0.2 })}
        scoreResult={makeScore({ score: 150, factors: [], summary: '', gradeLabel: '', grade: 'excellent' })}
      />,
    );

    expect(screen.getByText(longName)).toHaveClass('truncate');
    expect(screen.getByText('未知天气')).toBeInTheDocument();
    expect(screen.getByText('--:-- 实况')).toBeInTheDocument();
    expect(screen.getByText('今日高低温暂缺')).toBeInTheDocument();
    expect(screen.getByText('暂无评分总结')).toBeInTheDocument();
    expect(screen.getByText('暂无关键影响因子说明')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /跑步适宜度评分 100 分/ })).toBeInTheDocument();
    expect(screen.getByText('极佳')).toBeInTheDocument();
    // -0.2°C rounds to a clean 0°C (no "-0°C").
    const zeroTemperature = screen.getByText('0', { selector: 'p.text-5xl' });
    expect(zeroTemperature).toHaveTextContent('0°C');
    expect(zeroTemperature.textContent).not.toContain('-0');
  });
});

describe('BestWindowCard', () => {
  it('renders sunrise/sunset pills, at most three ranked windows, and the top recommendation badge', () => {
    const windows = [
      sampleWindow,
      makeWindow({
        startTime: '2026-12-18T10:00',
        endTime: '2026-12-18T12:00',
        score: 84,
        grade: 'good',
        gradeLabel: '适宜',
        daylightPhase: 'daytime',
        daylightLabel: '白天',
        maxUsAqi: null,
        reason: '上午光线充足。',
      }),
      makeWindow({
        startTime: '2026-12-18T18:00',
        endTime: '2026-12-18T20:00',
        score: 70,
        grade: 'good',
        gradeLabel: '适宜',
        daylightPhase: 'evening',
        daylightLabel: '傍晚 · 日落前后',
      }),
      makeWindow({
        startTime: '2026-12-18T22:00',
        endTime: '2026-12-19T00:00',
        score: 60,
        grade: 'fair',
        gradeLabel: '一般',
        daylightPhase: 'night',
        daylightLabel: '夜跑 · 建议反光装备',
      }),
    ];

    render(
      <BestWindowCard
        windows={windows}
        allWindowsPoor={false}
        sunrise="2026-12-18T07:32"
        sunset="2026-12-18T16:52"
      />,
    );

    expect(screen.getByRole('heading', { name: '未来 24 小时最佳开跑窗口' })).toBeInTheDocument();
    expect(screen.getByText('日出')).toBeInTheDocument();
    expect(screen.getByText('07:32')).toBeInTheDocument();
    expect(screen.getByText('日落')).toBeInTheDocument();
    expect(screen.getByText('16:52')).toBeInTheDocument();
    expect(screen.queryByText('未来 24 小时户外条件均不理想，建议安排休息或室内跑步机')).not.toBeInTheDocument();

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(screen.getAllByText('最推荐')).toHaveLength(1);
    expect(within(items[0]).getByText('最推荐')).toBeInTheDocument();
    expect(within(items[0]).getByText('06:00–08:00')).toBeInTheDocument();
    expect(within(items[0]).getByText('晨跑 · 日出光线')).toBeInTheDocument();
    expect(within(items[0]).getByText('92')).toBeInTheDocument();
    expect(within(items[0]).getByText('极佳')).toBeInTheDocument();
    expect(within(items[0]).getByText('8°C')).toBeInTheDocument();
    expect(within(items[0]).getByText('6°C')).toBeInTheDocument();
    expect(within(items[0]).getByText('10%')).toBeInTheDocument();
    expect(within(items[0]).getByText('8 km/h')).toBeInTheDocument();
    expect(within(items[0]).getByText('35')).toBeInTheDocument();
    expect(within(items[0]).getByText('清晨体感凉爽，适合节奏跑。')).toBeInTheDocument();
    expect(within(items[1]).getByText('白天')).toBeInTheDocument();
    expect(within(items[1]).getByText('暂缺')).toBeInTheDocument();
    expect(within(items[2]).getByText('傍晚 · 日落前后')).toBeInTheDocument();
    expect(screen.queryByText('22:00–00:00')).not.toBeInTheDocument();
  });

  it('warns when all windows are poor while still showing the relative best window and placeholders', () => {
    render(
      <BestWindowCard
        windows={[
          makeWindow({
            score: 30,
            grade: 'danger',
            gradeLabel: '不建议',
            daylightPhase: 'night',
            daylightLabel: '夜跑 · 建议反光装备',
            maxUsAqi: null,
          }),
        ]}
        allWindowsPoor
      />,
    );

    expect(
      screen.getByText('未来 24 小时户外条件均不理想，建议安排休息或室内跑步机'),
    ).toBeInTheDocument();
    expect(screen.getByText('最推荐')).toBeInTheDocument();
    expect(screen.getByText('不建议')).toBeInTheDocument();
    expect(screen.getAllByText('--:--')).toHaveLength(2);
    expect(screen.getByText('暂缺')).toBeInTheDocument();
  });

  it('shows a friendly empty state when there are no windows', () => {
    render(<BestWindowCard windows={[]} allWindowsPoor />);
    expect(screen.getByText('暂无可用的开跑窗口')).toBeInTheDocument();
    expect(
      screen.getByText('未来 24 小时户外条件均不理想，建议安排休息或室内跑步机'),
    ).toBeInTheDocument();
  });
});

describe('AdvicePanel', () => {
  it('is a single card with three sections and renders gear, hydration, UV and heat-load content', () => {
    render(<AdvicePanel gear={sampleGear} hydration={sampleHydration} paceImpact={samplePaceImpact} />);

    const panel = screen.getByRole('region', { name: '跑者穿衣、补水与配速建议' });
    expect(panel.querySelectorAll('section')).toHaveLength(3);
    expect(screen.getByRole('heading', { name: '跑者决策建议' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '穿衣与装备' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '补水与防晒' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '高温配速折损' })).toBeInTheDocument();

    expect(screen.getByText('上装')).toBeInTheDocument();
    expect(screen.getByText('下装')).toBeInTheDocument();
    expect(screen.getByText('配件')).toBeInTheDocument();
    expect(screen.getByText('速干短袖 或 轻薄速干长袖')).toBeInTheDocument();
    expect(screen.getByText('运动短裤 或 半弹紧身短裤')).toBeInTheDocument();
    expect(screen.getByText('空顶遮阳帽')).toBeInTheDocument();
    expect(screen.getByText('防滑运动墨镜')).toBeInTheDocument();
    expect(screen.getByText(/出门前 5 分钟微凉属正常/)).toBeInTheDocument();

    expect(screen.getByText('300–500 ml/小时')).toBeInTheDocument();
    expect(screen.getByText('电解质按需补充')).toBeInTheDocument();
    expect(screen.getByText('超过 75 分钟长跑再补电解质')).toBeInTheDocument();
    expect(screen.getByText('UV / SPF 防晒')).toBeInTheDocument();
    expect(screen.getByText('中等')).toBeInTheDocument();
    expect(screen.getByText('建议涂抹轻薄防汗防晒霜或戴帽。')).toBeInTheDocument();

    expect(screen.getByText('41.5')).toBeInTheDocument();
    expect(screen.getByText('中度热负荷')).toBeInTheDocument();
    expect(screen.getByText('掉速 3%–6%')).toBeInTheDocument();
    expect(screen.getByText(samplePaceImpact.advice)).toBeInTheDocument();

    const group = screen.getByRole('group', { name: '参考配速档位（分钟/公里）' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual(['4:30', '5:00', '5:30', '6:00', '6:30']);
    expect(within(group).getByRole('button', { name: '5:30' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: '4:30' })).toHaveAttribute('aria-pressed', 'false');
    // default 5:30 (330 s/km) with a 3%–6% slowdown → 5:40–5:50.
    expect(screen.getByText('5:40–5:50')).toBeInTheDocument();
  });

  it('recomputes the suggested pace range immediately when a reference pace tier is selected', () => {
    render(<AdvicePanel gear={sampleGear} hydration={sampleHydration} paceImpact={samplePaceImpact} />);

    const group = screen.getByRole('group', { name: '参考配速档位（分钟/公里）' });
    fireEvent.click(within(group).getByRole('button', { name: '4:30' }));
    expect(within(group).getByRole('button', { name: '4:30' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: '5:30' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('4:38–4:46')).toBeInTheDocument();
    expect(screen.queryByText('5:40–5:50')).not.toBeInTheDocument();

    fireEvent.click(within(group).getByRole('button', { name: '6:30' }));
    expect(screen.getByText('6:42–6:53')).toBeInTheDocument();
    expect(within(group).getByRole('button', { name: '6:30' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('handles a [0, 0] slowdown, electrolyte need, UV extreme and empty gear lists safely', () => {
    render(
      <AdvicePanel
        gear={{ ...sampleGear, tops: [], bottoms: [], accessories: [], tip: '' }}
        hydration={{
          ...sampleHydration,
          waterPerHourMl: '600–850 ml/小时',
          needElectrolytes: true,
          electrolyteNote: '每 45 分钟补充电解质水或盐丸',
          uvLevelLabel: '极高',
          sunProtectionNote: '避开 11:00–15:00 暴晒，做好全面物理防晒。',
        }}
        paceImpact={{
          ...samplePaceImpact,
          heatLoadIndex: 24,
          level: 'none',
          levelLabel: '舒适',
          slowdownPctRange: [0, 0],
          advice: '散热条件极佳，可按既定目标配速执行训练。',
        }}
      />,
    );

    expect(screen.getByText('无显著掉速')).toBeInTheDocument();
    expect(screen.getByText('需补充电解质')).toBeInTheDocument();
    expect(screen.getByText('600–850 ml/小时')).toBeInTheDocument();
    expect(screen.getByText('极高')).toBeInTheDocument();
    expect(screen.getByText('暂无上装建议')).toBeInTheDocument();
    expect(screen.getByText('暂无下装建议')).toBeInTheDocument();
    expect(screen.getByText('当前天气无需额外配件')).toBeInTheDocument();
    expect(screen.getByText(/开跑 10 分钟后身体会升温/)).toBeInTheDocument();

    const group = screen.getByRole('group', { name: '参考配速档位（分钟/公里）' });
    fireEvent.click(within(group).getByRole('button', { name: '6:00' }));
    expect(screen.getByText('6:00–6:00')).toBeInTheDocument();
    expect(screen.getByText('当前热负荷无显著掉速，可按参考配速执行。')).toBeInTheDocument();
  });
});

describe('AirQualityCard', () => {
  it('renders US AQI, level badge, progressbar, pollutants and a breathing hint', () => {
    render(<AirQualityCard airQuality={sampleAirQuality} available />);

    expect(screen.getByRole('heading', { name: '空气质量' })).toBeInTheDocument();
    expect(screen.getByText('US AQI')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('优')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /US AQI 42，空气质量等级：优/ })).toBeInTheDocument();
    expect(screen.getByText('PM2.5')).toBeInTheDocument();
    expect(screen.getByText('18.2')).toBeInTheDocument();
    expect(screen.getByText('PM10')).toBeInTheDocument();
    expect(screen.getByText('30.5')).toBeInTheDocument();
    expect(screen.getByText('臭氧 O3')).toBeInTheDocument();
    expect(screen.getByText('80')).toBeInTheDocument();
    expect(screen.getByText(/空气清新，适合有氧拉练/)).toBeInTheDocument();
    expect(screen.queryByText('空气质量数据暂缺')).not.toBeInTheDocument();
    expect(screen.queryByText(/臭氧偏高/)).not.toBeInTheDocument();
  });

  it('maps US AQI boundaries to the six documented labels', () => {
    const cases: Array<[number, string]> = [
      [25, '优'],
      [75, '良'],
      [125, '轻度敏感'],
      [175, '中度污染'],
      [250, '重度污染'],
      [350, '严重污染'],
    ];
    const { rerender } = render(<AirQualityCard airQuality={sampleAirQuality} available />);
    for (const [aqi, label] of cases) {
      rerender(<AirQualityCard airQuality={{ ...sampleAirQuality, usAqi: aqi }} available />);
      expect(screen.getByRole('progressbar', { name: new RegExp(`空气质量等级：${label}`) })).toBeInTheDocument();
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('highlights the ozone alert when O3 reaches 160 µg/m³', () => {
    render(<AirQualityCard airQuality={{ ...sampleAirQuality, usAqi: 60, ozone: 168 }} available />);
    expect(screen.getByText('良')).toBeInTheDocument();
    expect(screen.getByText(/臭氧偏高（O3 168 µg\/m³ ≥ 160）/)).toBeInTheDocument();
    expect(screen.getByText(/易刺激呼吸道，建议改为清晨跑或室内训练/)).toBeInTheDocument();
  });

  it('degrades gracefully when unavailable, null, or missing the US AQI value', () => {
    const { rerender } = render(<AirQualityCard airQuality={null} available={false} />);
    expect(screen.getByText('空气质量数据暂缺')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText('PM2.5')).not.toBeInTheDocument();

    rerender(<AirQualityCard airQuality={sampleAirQuality} available={false} />);
    expect(screen.getByText('空气质量数据暂缺')).toBeInTheDocument();
    expect(screen.queryByText('PM2.5')).not.toBeInTheDocument();

    rerender(<AirQualityCard airQuality={null} available />);
    expect(screen.getByText('空气质量数据暂缺')).toBeInTheDocument();

    rerender(
      <AirQualityCard
        airQuality={{ usAqi: null, europeanAqi: null, pm25: 20, pm10: null, ozone: null }}
        available
      />,
    );
    expect(screen.getByText('空气质量数据暂缺')).toBeInTheDocument();
    expect(screen.getByText('PM2.5')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(2);
  });
});

describe('WeatherMetricsGrid', () => {
  it('renders six metric cards including formatted wind direction and sunrise/sunset', () => {
    render(
      <WeatherMetricsGrid
        current={makeCurrent({
          dewPointC: 14.4,
          relativeHumidity: 63,
          windSpeedKmh: 18,
          windGustsKmh: 31,
          windDirectionDeg: 90,
          uvIndex: 7.2,
          precipitationProbability: 65,
          precipitationMm: 1.4,
        })}
        todayDaily={sampleDaily}
      />,
    );

    const grid = screen.getByRole('region', { name: '核心气象指标' });
    expect(grid.children).toHaveLength(6);
    expect(screen.getByText('露点温度')).toBeInTheDocument();
    expect(screen.getByText('14°C')).toBeInTheDocument();
    expect(screen.getByText('相对湿度')).toBeInTheDocument();
    expect(screen.getByText('63%')).toBeInTheDocument();
    expect(screen.getByText('风速/阵风/风向')).toBeInTheDocument();
    expect(screen.getByText('18 km/h')).toBeInTheDocument();
    expect(screen.getByText('东风')).toBeInTheDocument();
    expect(screen.getByText(/90°/)).toBeInTheDocument();
    expect(screen.getByText(/阵风 31 km\/h/)).toBeInTheDocument();
    expect(screen.getByText('紫外线 UV')).toBeInTheDocument();
    expect(screen.getByText('7.2')).toBeInTheDocument();
    expect(screen.getByText('高 · 注意防晒')).toBeInTheDocument();
    expect(screen.getByText('降水概率')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();
    expect(screen.getByText('降水量 1.4 mm')).toBeInTheDocument();
    expect(screen.getByText('日出日落')).toBeInTheDocument();
    expect(screen.getByText('07:32')).toBeInTheDocument();
    expect(screen.getByText('16:52')).toBeInTheDocument();
    expect(screen.getByText('当地时间')).toBeInTheDocument();
  });

  it('uses --:-- placeholders without todayDaily and survives invalid numbers', () => {
    render(
      <WeatherMetricsGrid
        current={makeCurrent({
          dewPointC: Number.NaN,
          relativeHumidity: Number.NaN,
          windSpeedKmh: Number.NaN,
          windGustsKmh: Number.NaN,
          windDirectionDeg: 45,
          uvIndex: Number.NaN,
          precipitationProbability: Number.NaN,
          precipitationMm: Number.NaN,
        })}
      />,
    );

    expect(screen.getAllByText('--:--')).toHaveLength(2);
    expect(screen.getByText('今日日照数据暂缺')).toBeInTheDocument();
    expect(screen.getAllByText('数据暂缺')).toHaveLength(3);
    expect(screen.getAllByText('东北风')).toHaveLength(1);
    expect(screen.getAllByText(/—/).length).toBeGreaterThan(0);
  });

  it('aligns UV hint with the unified 4-tier SPEC §5.5 scale (UV 9.0 → 极高)', () => {
    render(
      <WeatherMetricsGrid
        current={makeCurrent({ uvIndex: 9.0, windDirectionDeg: 352 })}
        todayDaily={sampleDaily}
      />,
    );
    expect(screen.getByText('极高 · 避免正午暴晒')).toBeInTheDocument();
    expect(screen.getByText('北风')).toBeInTheDocument();
    expect(screen.getByText(/352°/)).toBeInTheDocument();
  });
});
