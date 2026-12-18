import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import type { City, HourlyWeather, WeatherBundle } from '@/types';
import { DEFAULT_CITY } from '@/constants';

vi.mock('@/services', async () => {
  const actual = await vi.importActual<typeof import('@/services')>('@/services');
  return {
    ...actual,
    fetchWeatherBundle: vi.fn(),
    searchCities: vi.fn(),
    getCurrentPositionCity: vi.fn(),
  };
});

import App from '@/App';
import { fetchWeatherBundle } from '@/services';
import {
  adjustPaceRange,
  calculatePaceImpact,
  calculateRunScore,
  evaluateRunOverview,
  recommendGear,
  recommendHydration,
} from '@/engine';
import { extractHHmm } from '@/utils/format';
import {
  BASE_DATE,
  BASE_FETCHED_AT,
  EMPTY_AIR_QUALITY,
  POOR_WEATHER,
  makeAirQuality,
  makeBundle,
  makeDailySeries,
  makeHourlySeries,
  makePhaseWindowsBundle,
  makeVaryingHoursBundle,
  makeWeatherScenario,
} from './fixtures';

const fetchMock = vi.mocked(fetchWeatherBundle);

/* -------------------------------------------------------------------------- */
/* Harness: real storage, mocked services, spy on console.error / rejections   */
/* -------------------------------------------------------------------------- */

let consoleErrorSpy: MockInstance;
let unhandledRejections: unknown[];

const onUnhandledRejection = (reason: unknown) => {
  unhandledRejections.push(reason);
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  unhandledRejections = [];
  process.on('unhandledRejection', onUnhandledRejection);
  consoleErrorSpy = vi.spyOn(console, 'error');

  fetchMock.mockReset();
  fetchMock.mockImplementation((city: City) => Promise.resolve(makeBundle({ city })));
});

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  // Let any stray rejection surface before asserting.
  await new Promise((resolve) => setTimeout(resolve, 0));
  process.off('unhandledRejection', onUnhandledRejection);

  const errorCalls = consoleErrorSpy ? [...consoleErrorSpy.mock.calls] : [];
  consoleErrorSpy?.mockRestore();
  vi.restoreAllMocks();

  expect(unhandledRejections, 'unhandled promise rejections were detected').toEqual([]);
  expect(errorCalls, 'console.error was called (React key / act warnings?)').toEqual([]);
});

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

type BundleSource = WeatherBundle | ((city: City) => WeatherBundle);

async function renderLoaded(bundle: BundleSource = makeBundle()): Promise<ReturnType<typeof render>> {
  const resolveBundle = typeof bundle === 'function' ? bundle : () => bundle;
  fetchMock.mockImplementation((city: City) => Promise.resolve(resolveBundle(city)));
  const utils = render(<App />);
  await screen.findByTestId('weather-dashboard');
  return utils;
}

function getHourButtons(): HTMLElement[] {
  const list = screen.getByRole('list', { name: '逐小时跑步评估列表' });
  return within(list).getAllByRole('button');
}

/* -------------------------------------------------------------------------- */
/* AC-01 — 首次加载与错误重试                                                   */
/* -------------------------------------------------------------------------- */

describe('AC-01 首次加载、骨架屏与失败重试', () => {
  it('shows the skeleton first, then the complete default Beijing dashboard', async () => {
    const pending = createDeferred<WeatherBundle>();
    fetchMock.mockImplementationOnce(() => pending.promise);

    render(<App />);

    expect(screen.getByTestId('app-root')).toBeInTheDocument();
    const loading = screen.getByTestId('app-loading');
    expect(loading).toHaveAttribute('role', 'status');
    expect(loading).toHaveAttribute('aria-label', '正在加载天气与跑步建议');
    expect(loading.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    expect(loading).toHaveTextContent('正在加载天气与跑步建议');
    expect(screen.queryByTestId('weather-dashboard')).not.toBeInTheDocument();
    expect(screen.queryByTestId('app-error')).not.toBeInTheDocument();

    // No Key / no StrictMode: exactly one initial service call for the default city.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(DEFAULT_CITY, { forceRefresh: false });

    await act(async () => {
      pending.resolve(makeBundle());
    });

    expect(await screen.findByTestId('weather-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('app-loading')).not.toBeInTheDocument();
    expect(screen.queryByTestId('status-banners')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '选择城市，当前城市：北京' })).toBeInTheDocument();

    // All four screens of the DESIGN layout.
    const heroScore = screen.getByTestId('hero-score');
    const heroBest = screen.getByTestId('hero-best-window');
    const advice = screen.getByTestId('decision-advice');
    const side = screen.getByTestId('decision-side');
    const hourlySection = screen.getByTestId('hourly-section');
    const dailySection = screen.getByTestId('daily-section');

    expect(within(heroScore).getByRole('region', { name: '北京 实时天气与跑步适宜度' })).toBeInTheDocument();
    expect(within(heroBest).getByRole('heading', { name: '未来 24 小时最佳开跑窗口' })).toBeInTheDocument();
    expect(within(advice).getByRole('heading', { name: '跑者决策建议' })).toBeInTheDocument();
    expect(within(side).getByRole('region', { name: '空气质量' })).toBeInTheDocument();
    expect(within(side).getByRole('region', { name: '核心气象指标' })).toBeInTheDocument();
    expect(within(hourlySection).getByRole('heading', { name: '未来 24 小时逐时趋势' })).toBeInTheDocument();
    expect(within(dailySection).getByRole('heading', { name: '未来 7 日跑步预报' })).toBeInTheDocument();

    // Hero facts: city, big temperature, current score and grade.
    expect(within(heroScore).getByText('北京')).toBeInTheDocument();
    expect(within(heroScore).getByText('14')).toBeInTheDocument();
    expect(
      within(heroScore).getByRole('img', {
        name: '跑步适宜度评分 100 分（满分 100 分），等级：极佳',
      }),
    ).toBeInTheDocument();
    expect(within(heroScore).getByText('天气条件非常理想，适合按计划出门跑步。')).toBeInTheDocument();

    // Best windows (<= 3), hourly list (24 hours) and the 7-day forecast.
    expect(within(within(heroBest).getByRole('list')).getAllByRole('listitem')).toHaveLength(3);
    expect(
      within(screen.getByRole('list', { name: '逐小时跑步评估列表' })).getAllByRole('listitem'),
    ).toHaveLength(24);
    expect(within(dailySection).getAllByRole('listitem')).toHaveLength(7);
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '0');
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute(
      'data-selected-time',
      `${BASE_DATE}T00:00`,
    );
  });

  it('shows app-error with the message and a single retry button, then recovers on retry', async () => {
    const failureMessage = '获取「北京」的天气数据失败：网络请求失败，且无可用本地缓存，请稍后重试';
    fetchMock
      .mockRejectedValueOnce(new Error(failureMessage))
      .mockResolvedValueOnce(makeBundle());

    render(<App />);

    const errorState = await screen.findByTestId('app-error');
    expect(errorState).toHaveAttribute('role', 'alert');
    expect(within(errorState).getByText(failureMessage)).toBeInTheDocument();
    expect(within(errorState).getByText('天气数据加载失败')).toBeInTheDocument();
    expect(screen.queryByTestId('app-loading')).not.toBeInTheDocument();
    expect(screen.queryByTestId('weather-dashboard')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const retryButtons = screen.getAllByRole('button', { name: '重试' });
    expect(retryButtons).toHaveLength(1);
    expect(retryButtons[0]).toBe(screen.getByTestId('app-retry-button'));

    fireEvent.click(retryButtons[0]);

    expect(await screen.findByTestId('weather-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('app-error')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Retry without on-screen data uses the cache-aware (non-forced) read.
    expect(fetchMock).toHaveBeenLastCalledWith(DEFAULT_CITY, { forceRefresh: false });
  });
});

/* -------------------------------------------------------------------------- */
/* AC-02 — 评分可解释与安全熔断                                                 */
/* -------------------------------------------------------------------------- */

describe('AC-02 评分可解释与安全硬熔断', () => {
  it('shows a normal score, summary and factor penalties without any safety banner', async () => {
    // G2-like fixture from SPEC §5.9: every dimension except wind/AQ/UV caps normally.
    const bundle = makeWeatherScenario({
      temperatureC: 25,
      apparentTemperatureC: 26,
      dewPointC: 16,
      weatherCode: 1,
      precipitationMm: 0,
      precipitationProbability: 45,
      windSpeedKmh: 20,
      windGustsKmh: 24,
      uvIndex: 7,
      isDay: true,
      airQuality: makeAirQuality({ usAqi: 80, ozone: 60 }),
    });
    const expected = calculateRunScore(bundle.current);
    expect(expected.score).toBe(47);
    expect(expected.grade).toBe('poor');
    expect(expected.gradeLabel).toBe('较差');
    expect(expected.safetyAlert).toBeNull();

    await renderLoaded(bundle);

    expect(screen.queryByTestId('safety-alert-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('status-banners')).not.toBeInTheDocument();

    const heroScore = screen.getByTestId('hero-score');
    expect(
      within(heroScore).getByRole('img', {
        name: '跑步适宜度评分 47 分（满分 100 分），等级：较差',
      }),
    ).toBeInTheDocument();
    expect(within(heroScore).getByText(expected.summary)).toBeInTheDocument();

    // Hero shows the top factors with their penalties (U+2212 minus in the gauge).
    const heroFactors = within(heroScore).getByRole('list', { name: '关键影响因子' });
    expect(within(heroFactors).getAllByRole('listitem')).toHaveLength(4);
    expect(heroFactors).toHaveTextContent('体感温度');
    expect(heroFactors).toHaveTextContent('−21');
    expect(heroFactors).toHaveTextContent('降水与天气');
    expect(heroFactors).toHaveTextContent('空气质量');
    expect(heroFactors).toHaveTextContent('风速与阵风');

    // The selected-hour detail renders the full six-dimension breakdown with penalties.
    const factorList = screen.getByTestId('selected-hour-factors');
    expect(within(factorList).getAllByRole('listitem')).toHaveLength(6);
    expect(factorList).toHaveTextContent('体感温度');
    expect(factorList).toHaveTextContent('-21 分');
    expect(factorList).toHaveTextContent('-8 分');
    expect(factorList).toHaveTextContent('-6 分');
    expect(factorList).toHaveTextContent('-5 分');
  });

  interface ExtremeCase {
    name: string;
    weather: Partial<HourlyWeather>;
    expectedScore: number;
    cap: number;
    alert: string;
    penaltyText: string;
  }

  const extremeCases: ExtremeCase[] = [
    {
      name: '雷暴（WMO 95）',
      weather: {
        temperatureC: 12,
        apparentTemperatureC: 10,
        dewPointC: 8,
        weatherCode: 95,
        precipitationMm: 6,
        precipitationProbability: 90,
      },
      expectedScore: 20,
      cap: 20,
      alert: '当前有雷暴天气，严禁户外跑步，请改室内训练或休息。',
      penaltyText: '-70 分',
    },
    {
      name: '严重污染（US AQI 250）',
      weather: {
        airQuality: makeAirQuality({ usAqi: 250, ozone: 60 }),
      },
      expectedScore: 25,
      cap: 25,
      alert:
        '空气重度及以上污染（US AQI > 200），户外大口呼吸风险极高，建议改用室内跑步机。',
      penaltyText: '-70 分',
    },
    {
      name: '极端高温（体感 40°C）',
      weather: {
        temperatureC: 40,
        apparentTemperatureC: 40,
        dewPointC: 20,
        windSpeedKmh: 5,
        windGustsKmh: 6,
      },
      expectedScore: 25,
      cap: 25,
      alert: '体感温度达到极端高温（≥38°C），中暑热射病风险极高，请勿户外跑步。',
      penaltyText: '-60 分',
    },
    {
      name: '极端严寒（体感 -20°C）',
      weather: {
        temperatureC: -20,
        apparentTemperatureC: -20,
        dewPointC: -25,
        weatherCode: 0,
        precipitationMm: 0,
        precipitationProbability: 0,
        windSpeedKmh: 5,
        windGustsKmh: 6,
        uvIndex: 0,
        isDay: false,
        airQuality: makeAirQuality({ usAqi: 30, ozone: 40 }),
      },
      expectedScore: 28,
      cap: 28,
      alert: '极端严寒（体感 ≤ -18°C），存在冻伤与冷空气气道痉挛风险，建议转室内。',
      penaltyText: '-60 分',
    },
  ];

  it.each(extremeCases)(
    '$name：封顶 $cap 分并在页面顶部显示原文安全警示',
    async ({ weather, expectedScore, cap, alert, penaltyText }) => {
      const bundle = makeWeatherScenario(weather);
      const expected = calculateRunScore(bundle.current);
      expect(expected.score).toBe(expectedScore);
      expect(expected.score).toBeLessThanOrEqual(cap);
      expect(expected.safetyAlert).toBe(alert);

      await renderLoaded(bundle);

      const statusBanners = screen.getByTestId('status-banners');
      const banner = screen.getByTestId('safety-alert-banner');
      expect(statusBanners.firstElementChild).toBe(banner);
      expect(banner).toHaveAttribute('role', 'alert');
      expect(within(banner).getByText('户外跑步安全警示')).toBeInTheDocument();
      expect(within(banner).getByText(alert)).toBeInTheDocument();

      const heroScore = screen.getByTestId('hero-score');
      expect(
        within(heroScore).getByRole('img', {
          name: new RegExp(`^跑步适宜度评分 ${expectedScore} 分（满分 100 分），等级：`),
        }),
      ).toBeInTheDocument();
      // Penalty breakdown is still rendered on the page alongside the banner.
      expect(screen.getByTestId('selected-hour-factors')).toHaveTextContent(penaltyText);
    },
  );
});

/* -------------------------------------------------------------------------- */
/* AC-03 — 最佳开跑窗口                                                         */
/* -------------------------------------------------------------------------- */

describe('AC-03 最佳开跑窗口', () => {
  it('renders at most three windows with the top badge, light label and summary metrics', async () => {
    const bundle = makeBundle();
    const expected = evaluateRunOverview(bundle);
    expect(expected.bestWindows).toHaveLength(3);

    await renderLoaded(bundle);

    const container = screen.getByTestId('hero-best-window');
    expect(within(container).getByRole('heading', { name: '未来 24 小时最佳开跑窗口' })).toBeInTheDocument();
    expect(within(container).getByText('07:20')).toBeInTheDocument();
    expect(within(container).getByText('17:00')).toBeInTheDocument();

    const items = within(within(container).getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expected.bestWindows.forEach((window, index) => {
      const item = items[index];
      expect(item).toHaveTextContent(`${extractHHmm(window.startTime)}–${extractHHmm(window.endTime)}`);
      expect(item).toHaveTextContent(window.daylightLabel);
      expect(item).toHaveTextContent('温度');
      expect(item).toHaveTextContent('体感');
      expect(item).toHaveTextContent('降水概率');
      expect(item).toHaveTextContent('风速');
      expect(item).toHaveTextContent('AQI');
      expect(item).toHaveTextContent(String(window.score));
    });

    expect(within(items[0]).getByText('最推荐')).toBeInTheDocument();
    expect(within(container).getAllByText('最推荐')).toHaveLength(1);
    expect(within(container).getAllByText('夜跑 · 建议反光装备').length).toBeGreaterThan(0);
  });

  it('labels morning / daytime / evening windows from the real engine', async () => {
    const bundle = makePhaseWindowsBundle();
    const expected = evaluateRunOverview(bundle);
    expect(expected.bestWindows.map((window) => window.daylightPhase)).toEqual([
      'morning',
      'daytime',
      'evening',
    ]);

    await renderLoaded(bundle);

    const container = screen.getByTestId('hero-best-window');
    const items = within(within(container).getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(3);

    expect(items[0]).toHaveTextContent('07:00–09:00');
    expect(items[0]).toHaveTextContent('晨跑 · 日出光线');
    expect(items[1]).toHaveTextContent('10:00–12:00');
    expect(items[1]).toHaveTextContent('白天');
    expect(items[2]).toHaveTextContent('16:00–18:00');
    expect(items[2]).toHaveTextContent('傍晚 · 日落前后');

    expect(within(items[0]).getByText('最推荐')).toBeInTheDocument();
    expect(within(container).queryByText('未来 24 小时户外条件均不理想，建议安排休息或室内跑步机')).not.toBeInTheDocument();
  });

  it('shows the all-poor guidance while still listing relative best windows', async () => {
    const bundle = makeWeatherScenario(POOR_WEATHER);
    const expected = evaluateRunOverview(bundle);
    expect(expected.allWindowsPoor).toBe(true);
    expect(expected.bestWindows.length).toBeGreaterThan(0);
    expect(expected.bestWindows[0].score).toBeLessThan(45);

    await renderLoaded(bundle);

    expect(screen.queryByTestId('safety-alert-banner')).not.toBeInTheDocument();
    const container = screen.getByTestId('hero-best-window');
    expect(
      within(container).getByText('未来 24 小时户外条件均不理想，建议安排休息或室内跑步机'),
    ).toBeInTheDocument();
    const items = within(within(container).getByRole('list')).getAllByRole('listitem');
    expect(items.length).toBe(expected.bestWindows.length);
    expect(items.length).toBeLessThanOrEqual(3);
  });

  it('renders friendly empty states for no windows and no next24Hours without crashing', async () => {
    const bundle = makeBundle({ hourly: [] });
    const expected = evaluateRunOverview(bundle);
    expect(expected.next24Hours).toEqual([]);
    expect(expected.bestWindows).toEqual([]);
    expect(expected.allWindowsPoor).toBe(true);

    await renderLoaded(bundle);

    const container = screen.getByTestId('hero-best-window');
    expect(within(container).getByText('暂无可用的开跑窗口')).toBeInTheDocument();
    expect(
      within(container).getByText('未来 24 小时户外条件均不理想，建议安排休息或室内跑步机'),
    ).toBeInTheDocument();

    const hourlySection = screen.getByTestId('hourly-section');
    expect(within(hourlySection).getByText('暂无逐时预报数据')).toBeInTheDocument();
    expect(screen.getByTestId('selected-hour-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('selected-hour-detail')).not.toBeInTheDocument();
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
    expect(within(screen.getByTestId('daily-section')).getAllByRole('listitem')).toHaveLength(7);
  });
});

/* -------------------------------------------------------------------------- */
/* AC-04 — 穿衣与补水建议                                                       */
/* -------------------------------------------------------------------------- */

interface WearCase {
  name: string;
  weather: Partial<HourlyWeather>;
  tops: string;
  topsExtra?: string;
  bottoms: string;
  accessory: string;
  accessoryExtra?: string;
  water: string;
  electrolyteBadge: string;
  uvLabel: string;
  sunNote: string;
  tipKeyword: string;
}

describe('AC-04 穿衣、补水、电解质与防晒建议', () => {
  const wearCases: WearCase[] = [
    {
      name: '严寒 -5°C（夜间）',
      weather: {
        temperatureC: -5,
        apparentTemperatureC: -5,
        dewPointC: -10,
        weatherCode: 0,
        precipitationMm: 0,
        precipitationProbability: 0,
        windSpeedKmh: 5,
        windGustsKmh: 6,
        uvIndex: 0,
        isDay: false,
      },
      tops: '保暖排汗内层',
      topsExtra: '抓绒中层 / 防风软壳外套',
      bottoms: '加厚防风保暖紧身裤',
      accessory: '防风手套',
      water: '200–350 ml/小时',
      electrolyteBadge: '电解质按需补充',
      uvLabel: '低',
      sunNote: '无需防晒。',
      tipKeyword: '夜间跑步请穿着反光装备并选择照明良好的路线。',
    },
    {
      name: '微凉 10°C',
      weather: {
        temperatureC: 10,
        apparentTemperatureC: 10,
        dewPointC: 3,
        weatherCode: 1,
        precipitationMm: 0,
        precipitationProbability: 10,
        windSpeedKmh: 10,
        windGustsKmh: 12,
        uvIndex: 3,
        isDay: true,
      },
      tops: '速干长袖',
      topsExtra: '可选轻量防风马甲',
      bottoms: '运动短裤 或 九分紧身裤',
      accessory: '当前天气无需额外配件',
      water: '200–350 ml/小时',
      electrolyteBadge: '电解质按需补充',
      uvLabel: '中等',
      sunNote: '建议涂抹轻薄防汗防晒霜或戴帽。',
      tipKeyword: '出门前 5 分钟感到微凉属正常',
    },
    {
      name: '舒适 18°C',
      weather: {
        temperatureC: 18,
        apparentTemperatureC: 18,
        dewPointC: 8,
        weatherCode: 1,
        precipitationMm: 0,
        precipitationProbability: 10,
        windSpeedKmh: 10,
        windGustsKmh: 12,
        uvIndex: 4,
        isDay: true,
      },
      tops: '透气速干短袖',
      bottoms: '常规运动短裤',
      accessory: '当前天气无需额外配件',
      water: '300–500 ml/小时',
      electrolyteBadge: '电解质按需补充',
      uvLabel: '中等',
      sunNote: '建议涂抹轻薄防汗防晒霜或戴帽。',
      tipKeyword: '出门前 5 分钟感到微凉属正常',
    },
    {
      name: '炎热 30°C（高湿强 UV）',
      weather: {
        temperatureC: 30,
        apparentTemperatureC: 30,
        dewPointC: 22,
        weatherCode: 1,
        precipitationMm: 0,
        precipitationProbability: 10,
        windSpeedKmh: 10,
        windGustsKmh: 12,
        uvIndex: 8,
        isDay: true,
      },
      tops: '超轻透气背心',
      topsExtra: '或网眼速干短袖',
      bottoms: '竞赛开衩短裤 / 轻量短裤',
      accessory: '空顶遮阳帽',
      accessoryExtra: '防滑运动墨镜',
      water: '600–850 ml/小时',
      electrolyteBadge: '需补充电解质',
      uvLabel: '极高',
      sunNote: '强烈建议避开 11:00–15:00 暴晒时段，做好全面物理防晒。',
      tipKeyword: '紫外线较强，建议做好防晒并尽量选择阴凉路线。',
    },
    {
      name: '降雨（中雨 2mm / 80%）',
      weather: {
        temperatureC: 12,
        apparentTemperatureC: 12,
        dewPointC: 9,
        weatherCode: 63,
        precipitationMm: 2,
        precipitationProbability: 80,
        windSpeedKmh: 10,
        windGustsKmh: 12,
        uvIndex: 2,
        isDay: true,
      },
      tops: '速干短袖 或 轻薄速干长袖',
      bottoms: '运动短裤 或 半弹紧身短裤',
      accessory: '带檐防雨帽（防止雨水进眼）',
      accessoryExtra: '超轻透气防泼水风壳',
      water: '300–500 ml/小时',
      electrolyteBadge: '电解质按需补充',
      uvLabel: '低',
      sunNote: '无需防晒。',
      tipKeyword: '有降水，路面湿滑，建议选择防滑跑鞋并避开积水路段。',
    },
  ];

  it.each(wearCases)(
    '$name：展示与真实 engine 一致的上装 / 下装 / 配件 / 补水 / 电解质 / 防晒',
    async (testCase) => {
      const bundle = makeWeatherScenario(testCase.weather);
      const gear = recommendGear(bundle.current);
      const hydration = recommendHydration(bundle.current);
      expect(gear.tops).toContain(testCase.tops);
      expect(gear.bottoms).toContain(testCase.bottoms);

      await renderLoaded(bundle);

      const advice = within(screen.getByTestId('decision-advice'));
      expect(advice.getByText(gear.headline)).toBeInTheDocument();
      expect(advice.getByText('上装')).toBeInTheDocument();
      expect(advice.getByText('下装')).toBeInTheDocument();
      expect(advice.getByText('配件')).toBeInTheDocument();
      expect(advice.getByText(testCase.tops)).toBeInTheDocument();
      if (testCase.topsExtra) {
        expect(advice.getByText(testCase.topsExtra)).toBeInTheDocument();
      }
      expect(advice.getByText(testCase.bottoms)).toBeInTheDocument();
      expect(advice.getByText(testCase.accessory)).toBeInTheDocument();
      if (testCase.accessoryExtra) {
        expect(advice.getByText(testCase.accessoryExtra)).toBeInTheDocument();
      }

      expect(advice.getByText(hydration.waterPerHourMl)).toBeInTheDocument();
      expect(advice.getByText(testCase.water)).toBeInTheDocument();
      expect(advice.getByText(testCase.electrolyteBadge)).toBeInTheDocument();
      expect(advice.getByText(hydration.electrolyteNote)).toBeInTheDocument();
      expect(advice.getByText(testCase.uvLabel)).toBeInTheDocument();
      expect(advice.getByText(testCase.sunNote)).toBeInTheDocument();
      expect(advice.getByText(hydration.sunProtectionNote)).toBeInTheDocument();

      // gear.tip is shown inside the "开跑提醒" block.
      const adviceRoot = screen.getByTestId('decision-advice');
      expect(adviceRoot).toHaveTextContent(gear.tip);
      expect(adviceRoot).toHaveTextContent(testCase.tipKeyword);
    },
  );
});

/* -------------------------------------------------------------------------- */
/* AC-05 — 高温高湿配速折损与交互式换算                                         */
/* -------------------------------------------------------------------------- */

describe('AC-05 配速折损与参考配速切换', () => {
  it('shows the temp + dew-point heat load and updates the adjusted pace range for each tier', async () => {
    const bundle = makeWeatherScenario({
      temperatureC: 30,
      apparentTemperatureC: 30,
      dewPointC: 22,
      uvIndex: 8,
      isDay: true,
    });
    const impact = calculatePaceImpact(bundle.current.temperatureC, bundle.current.dewPointC);
    expect(impact.heatLoadIndex).toBe(52);
    expect(impact.level).toBe('extreme');
    expect(impact.levelLabel).toBe('极高热风险');
    expect(impact.slowdownPctRange).toEqual([10, 15]);

    await renderLoaded(bundle);

    const adviceRoot = screen.getByTestId('decision-advice');
    const advice = within(adviceRoot);
    expect(advice.getByText('高温配速折损')).toBeInTheDocument();
    expect(advice.getByText('热负荷指数（气温 + 露点）')).toBeInTheDocument();
    expect(advice.getByText('52')).toBeInTheDocument();
    expect(advice.getByText('极高热风险')).toBeInTheDocument();
    expect(advice.getByText('掉速 10%–15%')).toBeInTheDocument();
    expect(advice.getByText(impact.advice)).toBeInTheDocument();
    expect(adviceRoot).toHaveTextContent(impact.advice);

    // Selected-hour strip also uses the real calculatePaceImpact for the hour.
    const heatBox = screen.getByTestId('selected-hour-heat');
    expect(heatBox).toHaveTextContent('热负荷指数 52°C · 极高热风险');
    expect(heatBox).toHaveTextContent('预计掉速 10%–15%');
    expect(heatBox).toHaveTextContent(impact.advice);

    const tierGroup = within(advice.getByRole('group', { name: '参考配速档位（分钟/公里）' }));
    const tierButtons = tierGroup.getAllByRole('button');
    expect(tierButtons.map((button) => button.textContent?.trim())).toEqual([
      '4:30',
      '5:00',
      '5:30',
      '6:00',
      '6:30',
    ]);

    const defaultRange = adjustPaceRange(330, impact.slowdownPctRange);
    expect(defaultRange.formattedRange).toBe('6:03–6:19');
    expect(advice.getByRole('button', { name: '5:30' })).toHaveAttribute('aria-pressed', 'true');
    expect(advice.getByRole('button', { name: '4:30' })).toHaveAttribute('aria-pressed', 'false');
    expect(advice.getByText(defaultRange.formattedRange)).toBeInTheDocument();

    fireEvent.click(advice.getByRole('button', { name: '4:30' }));
    expect(advice.getByRole('button', { name: '4:30' })).toHaveAttribute('aria-pressed', 'true');
    expect(advice.getByRole('button', { name: '5:30' })).toHaveAttribute('aria-pressed', 'false');
    const range430 = adjustPaceRange(270, impact.slowdownPctRange);
    expect(range430.formattedRange).toBe('4:57–5:11');
    expect(advice.getByText(range430.formattedRange)).toBeInTheDocument();
    expect(advice.queryByText(defaultRange.formattedRange)).not.toBeInTheDocument();

    fireEvent.click(advice.getByRole('button', { name: '6:30' }));
    expect(advice.getByRole('button', { name: '6:30' })).toHaveAttribute('aria-pressed', 'true');
    expect(advice.getByRole('button', { name: '4:30' })).toHaveAttribute('aria-pressed', 'false');
    const range630 = adjustPaceRange(390, impact.slowdownPctRange);
    expect(range630.formattedRange).toBe('7:09–7:28');
    expect(advice.getByText(range630.formattedRange)).toBeInTheDocument();
    expect(advice.queryByText(range430.formattedRange)).not.toBeInTheDocument();
  });
});

/* -------------------------------------------------------------------------- */
/* AC-06 — AQI 正常与降级                                                       */
/* -------------------------------------------------------------------------- */

describe('AC-06 AQI 展示与降级', () => {
  it('shows US AQI, air quality level, PM2.5 / PM10 / O3 and runner breathing guidance', async () => {
    const bundle = makeWeatherScenario({
      airQuality: makeAirQuality({ usAqi: 42, pm25: 18.2, pm10: 30.5, ozone: 80 }),
    });

    await renderLoaded(bundle);

    expect(screen.queryByTestId('aqi-degraded-banner')).not.toBeInTheDocument();
    const card = within(screen.getByTestId('decision-side')).getByRole('region', { name: '空气质量' });
    expect(within(card).getByText('US AQI')).toBeInTheDocument();
    expect(within(card).getByText('42')).toBeInTheDocument();
    expect(within(card).getByText('优')).toBeInTheDocument();
    expect(within(card).getByRole('progressbar', { name: /US AQI 42/ })).toHaveAttribute(
      'aria-valuenow',
      '42',
    );
    expect(within(card).getByText('PM2.5')).toBeInTheDocument();
    expect(within(card).getByText('PM10')).toBeInTheDocument();
    expect(within(card).getByText('臭氧 O3')).toBeInTheDocument();
    expect(within(card).getByText('18.2')).toBeInTheDocument();
    expect(within(card).getByText('30.5')).toBeInTheDocument();
    expect(within(card).getByText('80')).toBeInTheDocument();
    expect(within(card).getAllByText('µg/m³')).toHaveLength(3);
    expect(card).toHaveTextContent('跑者呼吸提示：');
    expect(card).toHaveTextContent('空气清新，适合有氧拉练，呼吸畅快。');
    expect(within(card).queryByText('空气质量数据暂缺')).not.toBeInTheDocument();
  });

  it('degrades gracefully when the air quality service is unavailable', async () => {
    const bundle = makeWeatherScenario(
      { airQuality: EMPTY_AIR_QUALITY },
      { airQualityAvailable: false },
    );
    const expected = calculateRunScore(bundle.current);
    expect(expected.score).toBe(100);

    await renderLoaded(bundle);

    const banner = screen.getByTestId('aqi-degraded-banner');
    expect(banner).toHaveAttribute('role', 'status');
    expect(banner).toHaveTextContent('空气质量数据暂时不可用');
    expect(banner).toHaveTextContent('天气实况、穿衣与配速建议仍可正常使用');

    const card = within(screen.getByTestId('decision-side')).getByRole('region', { name: '空气质量' });
    expect(within(card).getByText('空气质量数据暂缺')).toBeInTheDocument();
    expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument();

    // Weather, scoring, advice and the hourly timeline keep working.
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('safety-alert-banner')).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId('hero-score')).getByRole('img', {
        name: `跑步适宜度评分 ${expected.score} 分（满分 100 分），等级：${expected.gradeLabel}`,
      }),
    ).toBeInTheDocument();
    expect(within(screen.getByTestId('decision-advice')).getByText('跑者决策建议')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '逐小时跑步评估列表' })).toBeInTheDocument();
    expect(screen.getAllByText('AQI —').length).toBeGreaterThan(0);
    expect(screen.getByTestId('selected-hour-detail')).toBeInTheDocument();
  });

  it('keeps showing the available AQI when only some pollutant fields are null', async () => {
    const bundle = makeWeatherScenario({
      airQuality: makeAirQuality({ usAqi: 80, europeanAqi: null, pm25: null, pm10: 45, ozone: null }),
    });
    const expected = calculateRunScore(bundle.current);
    expect(expected.score).toBe(92);

    await renderLoaded(bundle);

    expect(screen.queryByTestId('aqi-degraded-banner')).not.toBeInTheDocument();
    const card = within(screen.getByTestId('decision-side')).getByRole('region', { name: '空气质量' });
    expect(within(card).getByText('80')).toBeInTheDocument();
    expect(within(card).getByText('良')).toBeInTheDocument();
    expect(within(card).getByText('45')).toBeInTheDocument();
    expect(within(card).getAllByText('—')).toHaveLength(2);
    expect(within(card).queryByText('空气质量数据暂缺')).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId('hero-score')).getByRole('img', {
        name: new RegExp(`^跑步适宜度评分 ${expected.score} 分`),
      }),
    ).toBeInTheDocument();
  });

  it('does not crash when US AQI is null while other pollutants are still present', async () => {
    const bundle = makeWeatherScenario({
      airQuality: makeAirQuality({ usAqi: null, europeanAqi: null, pm25: 12, pm10: 33, ozone: 55 }),
    });
    const expected = calculateRunScore(bundle.current);
    expect(expected.score).toBe(100);

    await renderLoaded(bundle);

    // airQualityAvailable is true, so the app-level banner stays hidden and the card degrades itself.
    expect(screen.queryByTestId('aqi-degraded-banner')).not.toBeInTheDocument();
    const card = within(screen.getByTestId('decision-side')).getByRole('region', { name: '空气质量' });
    expect(within(card).getByText('空气质量数据暂缺')).toBeInTheDocument();
    expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(within(card).getByText('12')).toBeInTheDocument();
    expect(within(card).getByText('33')).toBeInTheDocument();
    expect(within(card).getByText('55')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('hero-score')).getByRole('img', {
        name: new RegExp(`^跑步适宜度评分 ${expected.score} 分`),
      }),
    ).toBeInTheDocument();
  });
});

/* -------------------------------------------------------------------------- */
/* AC-08 — 响应式结构与无障碍                                                   */
/* -------------------------------------------------------------------------- */

describe('AC-08 响应式结构与无障碍基础', () => {
  it('lays out the four DESIGN screens with the 12-column desktop grid and single AdvicePanel', async () => {
    await renderLoaded();

    const hero = screen.getByTestId('hero-section');
    const decision = screen.getByTestId('decision-section');
    const hourly = screen.getByTestId('hourly-section');
    const daily = screen.getByTestId('daily-section');

    // Document order matches DESIGN §3: hero → decision → hourly → daily.
    expect(hero.compareDocumentPosition(decision) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(decision.compareDocumentPosition(hourly) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(hourly.compareDocumentPosition(daily) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // Mobile-first single column, 12-column desktop grid with 7/5 and 8/4 splits.
    expect(hero).toHaveClass('grid', 'grid-cols-1', 'lg:grid-cols-12');
    expect(screen.getByTestId('hero-score')).toHaveClass('min-w-0', 'lg:col-span-7');
    expect(screen.getByTestId('hero-best-window')).toHaveClass('min-w-0', 'lg:col-span-5');

    expect(decision).toHaveClass('grid', 'grid-cols-1', 'lg:grid-cols-12');
    const adviceSlot = screen.getByTestId('decision-advice');
    expect(adviceSlot).toHaveClass('min-w-0', 'lg:col-span-8');
    // AdvicePanel stays one single composite grid item (not split into cards).
    expect(
      within(adviceSlot).getAllByRole('region', { name: '跑者穿衣、补水与配速建议' }),
    ).toHaveLength(1);
    expect(
      within(decision).getAllByRole('region', { name: '跑者穿衣、补水与配速建议' }),
    ).toHaveLength(1);

    const side = screen.getByTestId('decision-side');
    expect(side).toHaveClass('flex', 'min-w-0', 'flex-col', 'lg:col-span-4');
    expect(within(side).getByRole('region', { name: '空气质量' })).toBeInTheDocument();
    expect(within(side).getByRole('region', { name: '核心气象指标' })).toBeInTheDocument();

    // Hourly timeline is the intentional horizontal scroller with shrink-0 cards.
    expect(hourly).toHaveClass('min-w-0');
    const timeline = within(hourly).getByRole('list', { name: '逐小时跑步评估列表' });
    expect(timeline).toHaveClass('overflow-x-auto');
    expect(within(timeline).getAllByRole('listitem')[0]).toHaveClass('shrink-0');

    // Daily forecast switches from stacked mobile rows to a responsive grid on md+.
    expect(daily).toHaveClass('min-w-0');
    const dailyList = within(screen.getByRole('region', { name: '未来 7 日跑步预报' })).getByRole('list');
    const firstDailyRow = within(dailyList).getAllByRole('listitem')[0].firstElementChild;
    expect(firstDailyRow).toHaveClass('flex', 'flex-col', 'md:grid', 'md:items-center', 'md:gap-3');
    expect(firstDailyRow?.getAttribute('class')).toContain('md:grid-cols-[');

    // Outer page shell: fluid width + max-width, no fixed width that could overflow a 375px viewport.
    const root = screen.getByTestId('app-root');
    expect(root).toHaveClass('min-h-screen', 'bg-slate-50', 'text-slate-900');
    const main = screen.getByRole('main');
    expect(main).toHaveClass('mx-auto', 'w-full', 'max-w-6xl', 'px-4', 'py-6');

    const fixedWidths: string[] = [];
    for (const element of Array.from(root.querySelectorAll<HTMLElement>('[class]'))) {
      const tokens = (element.getAttribute('class') ?? '').split(/\s+/);
      for (const token of tokens) {
        const match = /^(?:min-)?w-\[([0-9.]+)(px|rem)\]$/.exec(token);
        if (!match) continue;
        const px = Number(match[1]) * (match[2] === 'rem' ? 16 : 1);
        if (px >= 375) fixedWidths.push(`${element.tagName.toLowerCase()}.${token}`);
      }
    }
    expect(fixedWidths).toEqual([]);
  });

  it('shows the daily max UV and sunrise–sunset in all seven rows of daily-section', async () => {
    const uvMaxima = [0, 2.5, 3, 5.9, 6, 7.9, 9];
    const daily = makeDailySeries().map((day, index) => ({
      ...day,
      uvIndexMax: uvMaxima[index],
      sunrise: `${day.date}T${String(5 + index).padStart(2, '0')}:${String(10 + index * 2).padStart(2, '0')}`,
      sunset: `${day.date}T${String(17 + (index % 2)).padStart(2, '0')}:${String(40 - index).padStart(2, '0')}`,
    }));
    const bundle = makeBundle({ daily });
    const expectedDays = evaluateRunOverview(bundle).dailyAssessments.map((assessment) => assessment.day);
    expect(expectedDays).toHaveLength(7);

    await renderLoaded(bundle);

    const dailySection = screen.getByTestId('daily-section');
    const rows = within(dailySection).getAllByRole('listitem');
    expect(rows).toHaveLength(7);

    // Expectations are computed from the fixture values (through the real engine), not hard-coded per row.
    expectedDays.forEach((day, index) => {
      const row = rows[index];
      const uvValue = String(day.uvIndexMax);
      const expectedLevel =
        day.uvIndexMax < 3 ? '低' : day.uvIndexMax < 6 ? '中等' : day.uvIndexMax < 8 ? '高' : '极高';
      const sunrise = extractHHmm(day.sunrise);
      const sunset = extractHHmm(day.sunset);
      const expectedDaylight = `${sunrise}–${sunset}`;

      expect(within(row).getByText(uvValue), `row ${index} UV value`).toBeInTheDocument();
      expect(within(row).getByText(expectedLevel), `row ${index} UV level`).toBeInTheDocument();
      expect(row).toHaveTextContent(`UV ${uvValue} · ${expectedLevel}`);
      expect(within(row).getByText(expectedDaylight), `row ${index} sunrise–sunset`).toBeInTheDocument();
      expect(row).toHaveTextContent(sunrise);
      expect(row).toHaveTextContent(sunset);
    });

    // The aria-hidden desktop header names the new UV / daylight column.
    const header = within(dailySection).getByText('紫外线 / 日照').closest('[aria-hidden="true"]');
    expect(header).not.toBeNull();
    expect(header).toHaveTextContent('日期');
    expect(header).toHaveTextContent('温度范围');
  });

  it('exposes accessible names for controls, a main landmark and a single h1', async () => {
    await renderLoaded();

    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('heading', { level: 1, name: /RunCast 跑者天气/ })).toBeInTheDocument();

    const header = screen.getByRole('banner');
    const headerButtons = within(header).getAllByRole('button');
    expect(headerButtons.length).toBeGreaterThanOrEqual(4);
    headerButtons.forEach((button) => expect(button).toHaveAccessibleName());

    // Grades and AQI states are communicated by text labels, not color alone.
    const heroScore = screen.getByTestId('hero-score');
    expect(within(heroScore).getByText('极佳')).toBeInTheDocument();
    const airCard = within(screen.getByTestId('decision-side')).getByRole('region', {
      name: '空气质量',
    });
    expect(within(airCard).getByText('优')).toBeInTheDocument();

    const hourButtons = getHourButtons();
    expect(hourButtons).toHaveLength(24);
    hourButtons.forEach((button) => expect(button).toHaveAccessibleName());
    expect(hourButtons[0]).toHaveAttribute('aria-pressed', 'true');
  });
});

/* -------------------------------------------------------------------------- */
/* Boundary scenarios — stale cache, refresh failure, hour selection           */
/* -------------------------------------------------------------------------- */

describe('缓存与刷新边界', () => {
  it('shows stale-cache + AQI-degraded banners in order and clears them after a forced refresh', async () => {
    const stale = makeWeatherScenario(
      { airQuality: EMPTY_AIR_QUALITY },
      {
        fromStaleCache: true,
        airQualityAvailable: false,
        fetchedAt: BASE_FETCHED_AT - 60_000,
      },
    );
    const fresh = makeWeatherScenario();

    await renderLoaded(stale);

    const banners = screen.getByTestId('status-banners');
    expect(Array.from(banners.children).map((child) => child.getAttribute('data-testid'))).toEqual([
      'stale-cache-banner',
      'aqi-degraded-banner',
    ]);
    const staleBanner = screen.getByTestId('stale-cache-banner');
    expect(staleBanner.textContent?.startsWith('当前为缓存数据')).toBe(true);
    expect(staleBanner).toHaveTextContent(
      '当前为缓存数据（可能不是最新天气）；网络恢复后请点击刷新获取最新数据。',
    );
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('app-error')).not.toBeInTheDocument();

    fetchMock.mockResolvedValueOnce(fresh);
    fireEvent.click(screen.getByRole('button', { name: '刷新天气' }));

    await waitFor(() => expect(screen.queryByTestId('stale-cache-banner')).not.toBeInTheDocument());
    expect(screen.queryByTestId('aqi-degraded-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('status-banners')).not.toBeInTheDocument();
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(DEFAULT_CITY, { forceRefresh: true });
  });

  it('keeps the old dashboard + shows refresh-error-banner when a refresh fails, then recovers on retry', async () => {
    const initial = makeBundle();
    const oldScore = calculateRunScore(initial.current).score;
    expect(oldScore).toBe(100);
    fetchMock.mockResolvedValueOnce(initial);

    render(<App />);
    await screen.findByTestId('weather-dashboard');

    const refreshCall = createDeferred<WeatherBundle>();
    fetchMock.mockImplementationOnce(() => refreshCall.promise);
    fireEvent.click(screen.getByRole('button', { name: '刷新天气' }));

    // Refreshing keeps the existing dashboard mounted (no skeleton / error state).
    const refreshButton = screen.getByRole('button', { name: '刷新天气' });
    expect(refreshButton).toBeDisabled();
    expect(refreshButton).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('app-loading')).not.toBeInTheDocument();
    expect(screen.queryByTestId('app-error')).not.toBeInTheDocument();

    await act(async () => {
      refreshCall.reject(new Error('网络连接中断，请稍后重试'));
    });

    const banner = await screen.findByTestId('refresh-error-banner');
    expect(banner).toHaveAttribute('role', 'alert');
    expect(banner).toHaveTextContent('刷新失败：');
    expect(within(banner).getByText('网络连接中断，请稍后重试')).toBeInTheDocument();
    expect(banner).toHaveTextContent('当前仍显示上一次成功获取的数据。');

    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('app-error')).not.toBeInTheDocument();
    expect(screen.queryByTestId('app-loading')).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId('hero-score')).getByRole('img', {
        name: `跑步适宜度评分 ${oldScore} 分（满分 100 分），等级：极佳`,
      }),
    ).toBeInTheDocument();

    // Only the refresh retry button is present in this state.
    const retryButtons = screen.getAllByRole('button', { name: '重试' });
    expect(retryButtons).toHaveLength(1);
    expect(retryButtons[0]).toBe(screen.getByTestId('refresh-retry-button'));
    expect(screen.queryByTestId('app-retry-button')).not.toBeInTheDocument();

    // A successful retry replaces the old data.
    const fresh = makeWeatherScenario({
      temperatureC: 30,
      apparentTemperatureC: 30,
      dewPointC: 20,
      uvIndex: 8,
      isDay: true,
    });
    const freshScore = calculateRunScore(fresh.current);
    expect(freshScore.score).not.toBe(oldScore);
    fetchMock.mockResolvedValueOnce(fresh);

    fireEvent.click(retryButtons[0]);

    await waitFor(() =>
      expect(screen.queryByTestId('refresh-error-banner')).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        within(screen.getByTestId('hero-score')).getByRole('img', {
          name: `跑步适宜度评分 ${freshScore.score} 分（满分 100 分），等级：${freshScore.gradeLabel}`,
        }),
      ).toBeInTheDocument(),
    );
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('status-banners')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenNthCalledWith(2, DEFAULT_CITY, { forceRefresh: true });
    expect(fetchMock).toHaveBeenNthCalledWith(3, DEFAULT_CITY, { forceRefresh: true });
  });
});

describe('逐时选中边界', () => {
  it('updates the selected-hour detail strip, data-* attributes and aria-pressed on click', async () => {
    const bundle = makeVaryingHoursBundle();

    await renderLoaded(bundle);

    let buttons = getHourButtons();
    expect(buttons).toHaveLength(24);
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
    buttons.slice(1).forEach((button) => expect(button).toHaveAttribute('aria-pressed', 'false'));

    let detail = screen.getByTestId('selected-hour-detail');
    expect(detail).toHaveAttribute('data-selected-index', '0');
    expect(detail).toHaveAttribute('data-selected-time', `${BASE_DATE}T00:00`);
    expect(detail.querySelector('[aria-live="polite"]')).not.toBeNull();

    // Hour 03:00 — night, cool: gear / hydration / heat all come from the real engine.
    fireEvent.click(buttons[3]);
    buttons = getHourButtons();
    expect(buttons[3]).toHaveAttribute('aria-pressed', 'true');
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'false');

    detail = screen.getByTestId('selected-hour-detail');
    expect(detail).toHaveAttribute('data-selected-index', '3');
    expect(detail).toHaveAttribute('data-selected-time', `${BASE_DATE}T03:00`);
    expect(within(detail).getByText('03:00')).toBeInTheDocument();

    const hour3 = bundle.hourly[3];
    const gear3 = recommendGear(hour3);
    const hydration3 = recommendHydration(hour3);
    const impact3 = calculatePaceImpact(hour3.temperatureC, hour3.dewPointC);
    expect(impact3.heatLoadIndex).toBe(20);
    expect(impact3.level).toBe('none');

    const metrics3 = within(screen.getByTestId('selected-hour-metrics'));
    expect(metrics3.getByText('体感')).toBeInTheDocument();
    expect(metrics3.getByText('11°C')).toBeInTheDocument();
    expect(metrics3.getByText('7°C')).toBeInTheDocument();
    expect(metrics3.getByText('3')).toBeInTheDocument();
    expect(metrics3.getByText('36')).toBeInTheDocument();
    expect(metrics3.getByText('9%')).toBeInTheDocument();
    expect(metrics3.getByText('8 km/h')).toBeInTheDocument();

    const gearBox3 = screen.getByTestId('selected-hour-gear');
    expect(within(gearBox3).getByText(gear3.headline)).toBeInTheDocument();
    expect(gearBox3).toHaveTextContent(gear3.tops.join(' / '));
    expect(gearBox3).toHaveTextContent(gear3.bottoms.join(' / '));
    expect(gearBox3).toHaveTextContent('速干长袖');
    // SelectedHourDetail shows headline + tops/bottoms (accessories live in AdvicePanel).
    expect(gearBox3).not.toHaveTextContent('防风手套');

    const hydrationBox3 = screen.getByTestId('selected-hour-hydration');
    expect(hydrationBox3).toHaveTextContent(hydration3.waterPerHourMl);
    expect(hydrationBox3).toHaveTextContent('300–500 ml/小时');
    expect(hydrationBox3).toHaveTextContent('一般无需额外电解质');
    expect(hydrationBox3).toHaveTextContent('UV 低');
    expect(hydrationBox3).toHaveTextContent(hydration3.sunProtectionNote);

    const heatBox3 = screen.getByTestId('selected-hour-heat');
    expect(heatBox3).toHaveTextContent('热负荷指数 20°C · 舒适');
    expect(heatBox3).toHaveTextContent('无显著掉速');
    expect(heatBox3).toHaveTextContent(impact3.advice);

    const factors3 = within(screen.getByTestId('selected-hour-factors'));
    expect(factors3.getAllByRole('listitem')).toHaveLength(6);
    expect(factors3.queryByText('暂无因子信息')).not.toBeInTheDocument();

    // Hour 15:00 — daytime, warm: values and advice visibly change.
    fireEvent.click(buttons[15]);
    buttons = getHourButtons();
    expect(buttons[15]).toHaveAttribute('aria-pressed', 'true');
    expect(buttons[3]).toHaveAttribute('aria-pressed', 'false');

    detail = screen.getByTestId('selected-hour-detail');
    expect(detail).toHaveAttribute('data-selected-index', '15');
    expect(detail).toHaveAttribute('data-selected-time', `${BASE_DATE}T15:00`);
    expect(within(detail).getByText('15:00')).toBeInTheDocument();

    const hour15 = bundle.hourly[15];
    const gear15 = recommendGear(hour15);
    const hydration15 = recommendHydration(hour15);
    const impact15 = calculatePaceImpact(hour15.temperatureC, hour15.dewPointC);
    expect(impact15.heatLoadIndex).toBe(44);
    expect(impact15.levelLabel).toBe('高度热负荷');
    expect(impact15.slowdownPctRange).toEqual([6, 10]);

    const metrics15 = within(screen.getByTestId('selected-hour-metrics'));
    expect(metrics15.getByText('23°C')).toBeInTheDocument();
    expect(metrics15.getByText('19°C')).toBeInTheDocument();
    expect(metrics15.getByText('5')).toBeInTheDocument();
    expect(metrics15.getByText('60')).toBeInTheDocument();
    expect(metrics15.getByText('45%')).toBeInTheDocument();
    expect(metrics15.getByText('10 km/h')).toBeInTheDocument();

    const gearBox15 = screen.getByTestId('selected-hour-gear');
    expect(gearBox15).toHaveTextContent(gear15.tops.join(' / '));
    expect(gearBox15).toHaveTextContent('透气速干短袖');
    expect(gearBox15).toHaveTextContent(gear15.bottoms.join(' / '));
    expect(screen.getByTestId('selected-hour-hydration')).toHaveTextContent(hydration15.waterPerHourMl);
    expect(screen.getByTestId('selected-hour-hydration')).toHaveTextContent('450–650 ml/小时');
    expect(screen.getByTestId('selected-hour-hydration')).toHaveTextContent('建议补充电解质');
    expect(screen.getByTestId('selected-hour-hydration')).toHaveTextContent('UV 中等');
    expect(screen.getByTestId('selected-hour-hydration')).toHaveTextContent(hydration15.sunProtectionNote);

    const heatBox15 = screen.getByTestId('selected-hour-heat');
    expect(heatBox15).toHaveTextContent('热负荷指数 44°C · 高度热负荷');
    expect(heatBox15).toHaveTextContent('预计掉速 6%–10%');
    expect(heatBox15).toHaveTextContent(impact15.advice);
    expect(heatBox15).toHaveTextContent(
      '高热高湿易引发心率漂移，强烈建议降速 6%–10% 并缩短间歇时长。',
    );
  });

  it('falls back to index 0 when the selected clock hour is missing after refresh (ADR-014 / P2-2)', async () => {
    const initial = makeBundle();
    fetchMock.mockResolvedValueOnce(initial);
    render(<App />);
    await screen.findByTestId('weather-dashboard');

    fireEvent.click(getHourButtons()[20]);
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '20');
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute(
      'data-selected-time',
      `${BASE_DATE}T20:00`,
    );

    const shortBundle = makeBundle({ hourly: makeHourlySeries(undefined, 3) });
    fetchMock.mockResolvedValueOnce(shortBundle);
    fireEvent.click(screen.getByRole('button', { name: '刷新天气' }));

    await waitFor(() => expect(getHourButtons()).toHaveLength(3));
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '0');
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute(
      'data-selected-time',
      `${BASE_DATE}T00:00`,
    );
    const shortButtons = getHourButtons();
    expect(shortButtons).toHaveLength(3);
    expect(shortButtons[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
  });

  it('keeps tracking the same clock hour when a refresh advances next24Hours by 1 hour (P2-2)', async () => {
    const initial = makeBundle();
    fetchMock.mockResolvedValueOnce(initial);
    render(<App />);
    await screen.findByTestId('weather-dashboard');

    // Click 03:00 (index 3 in 00:00..23:00).
    fireEvent.click(getHourButtons()[3]);
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '3');
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute(
      'data-selected-time',
      `${BASE_DATE}T03:00`,
    );

    // Refresh advances current time to 01:00; 03:00 is now at index 2.
    const shiftedHourly = makeHourlySeries(undefined, 25).slice(1);
    const shiftedBundle = makeBundle({
      current: { ...initial.current, time: `${BASE_DATE}T01:00` },
      hourly: shiftedHourly,
    });
    fetchMock.mockResolvedValueOnce(shiftedBundle);
    fireEvent.click(screen.getByRole('button', { name: '刷新天气' }));

    await waitFor(() =>
      expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '2'),
    );
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute(
      'data-selected-time',
      `${BASE_DATE}T03:00`,
    );
  });

  it('does not rebound to a stale selected hour after switching A → B → A (P2-2)', async () => {
    const beijingBundle = makeBundle();
    const shanghaiBundle = makeBundle({ city: { ...DEFAULT_CITY, id: 'preset:shanghai', name: '上海' } });
    fetchMock
      .mockResolvedValueOnce(beijingBundle)
      .mockResolvedValueOnce(shanghaiBundle)
      .mockResolvedValueOnce(beijingBundle);

    render(<App />);
    await screen.findByTestId('weather-dashboard');

    // Select hour 5 in Beijing.
    fireEvent.click(getHourButtons()[5]);
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '5');

    // Switch to Shanghai via preset city modal.
    fireEvent.click(screen.getByRole('button', { name: /选择城市/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /上海/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    // Switch back to Beijing without clicking any hour in Shanghai.
    fireEvent.click(screen.getByRole('button', { name: /选择城市/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /北京/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));

    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '0');
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute(
      'data-selected-time',
      `${BASE_DATE}T00:00`,
    );
  });
});
