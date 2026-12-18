import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DailyForecast, HourlyTimeline } from '@/components';
import { makeDailyAssessment, makeHourlyAssessment } from './fixtures';

afterEach(() => {
  cleanup();
});

describe('HourlyTimeline', () => {
  const hours = [
    makeHourlyAssessment(
      { time: '2026-12-18T14:00', temperatureC: 13, weatherCode: 1, precipitationProbability: 0 },
      { score: 86, grade: 'excellent', gradeLabel: '极佳' },
    ),
    makeHourlyAssessment(
      {
        time: '2026-12-18T15:00',
        temperatureC: 14,
        weatherCode: 61,
        precipitationProbability: 60,
        windSpeedKmh: 12,
      },
      { score: 58, grade: 'fair', gradeLabel: '一般' },
    ),
    makeHourlyAssessment(
      {
        time: '2026-12-18T16:00',
        temperatureC: 9,
        weatherCode: 95,
        precipitationProbability: 90,
        airQuality: null,
      },
      { score: 12, grade: 'danger', gradeLabel: '不建议' },
    ),
  ];

  function getHourButtons(): HTMLElement[] {
    return screen.getAllByRole('button').filter((button) => button.hasAttribute('aria-pressed'));
  }

  it('renders hourly cards with time, weather, temperature, grade, precipitation, wind and AQI, and selects on click', () => {
    const onSelectIndex = vi.fn();
    const { container } = render(
      <HourlyTimeline hours={hours} selectedIndex={0} onSelectIndex={onSelectIndex} />,
    );

    expect(screen.getByRole('heading', { name: '未来 24 小时逐时趋势' })).toBeInTheDocument();
    const buttons = getHourButtons();
    expect(buttons).toHaveLength(3);

    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
    expect(buttons[0]).toHaveTextContent('现在');
    expect(buttons[0]).toHaveTextContent('大致晴朗');
    expect(buttons[0]).toHaveTextContent('13°');
    expect(buttons[0]).toHaveTextContent('86');
    expect(buttons[0]).toHaveTextContent('极佳');
    expect(buttons[0]).toHaveTextContent('降水 0%');
    expect(buttons[0]).toHaveTextContent('AQI 42');
    expect(buttons[0]).toHaveTextContent('已选中');

    expect(buttons[1]).toHaveAttribute('aria-pressed', 'false');
    expect(buttons[1]).toHaveTextContent('15:00');
    expect(buttons[1]).toHaveTextContent('14°');
    expect(buttons[1]).toHaveTextContent('一般');
    expect(buttons[1]).toHaveTextContent('降水 60%');
    expect(buttons[1]).toHaveTextContent('风速 12 km/h');
    expect(buttons[1]).toHaveTextContent('AQI 42');
    expect(buttons[1]).not.toHaveTextContent('已选中');

    expect(buttons[2]).toHaveTextContent('不建议');
    expect(buttons[2]).toHaveTextContent('AQI —');
    expect(buttons[2]).toHaveTextContent('雷暴');

    // A droplet icon only appears for hours with a precipitation chance > 0.
    expect(container.querySelectorAll('.lucide-droplet')).toHaveLength(2);
    expect(buttons[0].querySelector('.lucide-droplet')).toBeNull();
    expect(buttons[1].querySelector('.lucide-droplet')).not.toBeNull();

    fireEvent.click(buttons[1]);
    expect(onSelectIndex).toHaveBeenCalledTimes(1);
    expect(onSelectIndex).toHaveBeenCalledWith(1);

    // The component must not render the selected-hour detail strip (owned by T-005).
    expect(screen.queryByText(/选中小时详情/)).not.toBeInTheDocument();
  });

  it('moves the highlighted state when selectedIndex changes', () => {
    const { rerender } = render(
      <HourlyTimeline hours={hours} selectedIndex={0} onSelectIndex={() => undefined} />,
    );
    rerender(<HourlyTimeline hours={hours} selectedIndex={2} onSelectIndex={() => undefined} />);
    const buttons = getHourButtons();
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'false');
    expect(buttons[2]).toHaveAttribute('aria-pressed', 'true');
    expect(buttons[2]).toHaveTextContent('已选中');
    expect(buttons[2]).toHaveClass('border-sky-500');
  });

  it('provides scroll buttons and a friendly empty state without throwing', () => {
    const { rerender } = render(
      <HourlyTimeline hours={hours} selectedIndex={0} onSelectIndex={() => undefined} />,
    );
    const scroller = screen.getByRole('list', { name: '逐小时跑步评估列表' });
    expect(scroller).toHaveAttribute('tabindex', '0');
    const rightButton = screen.getByRole('button', { name: '向右滚动逐时列表' });
    const leftButton = screen.getByRole('button', { name: '向左滚动逐时列表' });
    expect(() => fireEvent.click(rightButton)).not.toThrow();
    expect(() => fireEvent.click(leftButton)).not.toThrow();
    expect(scroller).toBeInTheDocument();

    rerender(<HourlyTimeline hours={[]} selectedIndex={0} onSelectIndex={() => undefined} />);
    expect(screen.getByText('暂无逐时预报数据')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '逐小时跑步评估列表' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '向右滚动逐时列表' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '向左滚动逐时列表' })).toBeDisabled();
  });
});

describe('DailyForecast', () => {
  const days = [
    makeDailyAssessment(
      { date: '2026-12-18', weatherCode: 1, tempMinC: 3, tempMaxC: 15, precipitationProbabilityMax: 10, windSpeedMaxKmh: 18 },
      'good',
      78,
      '适宜',
    ),
    makeDailyAssessment(
      { date: '2026-12-19', weatherCode: 61, tempMinC: 1, tempMaxC: 9, precipitationProbabilityMax: 80, windSpeedMaxKmh: 24 },
      'poor',
      44,
      '较差',
    ),
    makeDailyAssessment({ date: '2026-12-20', weatherCode: 0, tempMinC: 0, tempMaxC: 10 }, 'excellent', 90, '极佳'),
    makeDailyAssessment({ date: '2026-12-21', weatherCode: 95, tempMinC: -2, tempMaxC: 6 }, 'danger', 20, '不建议'),
  ];

  it('renders weekday/date from the ISO date string plus weather, grade, precipitation, wind and temperature bar', () => {
    render(<DailyForecast days={days} />);

    expect(screen.getByRole('heading', { name: '未来 7 日跑步预报' })).toBeInTheDocument();
    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(rows).toHaveLength(4);

    expect(within(rows[0]).getByText('周五')).toBeInTheDocument();
    expect(within(rows[0]).getByText('12月18日')).toBeInTheDocument();
    expect(within(rows[0]).getByText('大致晴朗')).toBeInTheDocument();
    expect(within(rows[0]).getAllByText('78').length).toBeGreaterThan(0);
    expect(within(rows[0]).getAllByText('适宜').length).toBeGreaterThan(0);
    expect(within(rows[0]).getByText('降水 10%')).toBeInTheDocument();
    expect(within(rows[0]).getByText('风 18 km/h')).toBeInTheDocument();
    expect(within(rows[0]).getByRole('img', { name: '最低 3°C，最高 15°C' })).toBeInTheDocument();

    expect(within(rows[1]).getByText('周六')).toBeInTheDocument();
    expect(within(rows[1]).getByText('12月19日')).toBeInTheDocument();
    expect(within(rows[1]).getByText('小雨')).toBeInTheDocument();
    expect(within(rows[1]).getAllByText('较差').length).toBeGreaterThan(0);
    expect(within(rows[1]).getByText('降水 80%')).toBeInTheDocument();
    expect(within(rows[1]).getByText('风 24 km/h')).toBeInTheDocument();

    expect(within(rows[2]).getByText('周日')).toBeInTheDocument();
    expect(within(rows[2]).getByText('12月20日')).toBeInTheDocument();
    expect(within(rows[2]).getByText('晴朗')).toBeInTheDocument();
    expect(within(rows[2]).getAllByText('极佳').length).toBeGreaterThan(0);

    expect(within(rows[3]).getByText('周一')).toBeInTheDocument();
    expect(within(rows[3]).getByText('雷暴')).toBeInTheDocument();
    expect(within(rows[3]).getAllByText('不建议').length).toBeGreaterThan(0);
    expect(within(rows[3]).getByRole('img', { name: '最低 -2°C，最高 6°C' })).toBeInTheDocument();

    expect(rows[0].querySelector('time')).toHaveAttribute('datetime', '2026-12-18');
  });

  it('caps the list at seven rows, slices overflow, and shows a friendly empty state', () => {
    const many = Array.from({ length: 9 }, (_, index) =>
      makeDailyAssessment(
        { date: `2026-12-${String(10 + index).padStart(2, '0')}` },
        'good',
        78,
        '适宜',
      ),
    );
    const { rerender } = render(<DailyForecast days={many} />);
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(7);
    expect(screen.queryByText('12月18日')).not.toBeInTheDocument();

    rerender(<DailyForecast days={[]} />);
    expect(screen.getByText('暂无未来 7 日预报数据')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('falls back safely for malformed dates and non-finite temperatures', () => {
    render(
      <DailyForecast
        days={[
          makeDailyAssessment(
            { date: 'not-a-date', tempMinC: Number.NaN, tempMaxC: Number.NaN },
            'fair',
            60,
            '一般',
          ),
          makeDailyAssessment(
            { date: '2026-02-31', tempMinC: Number.NaN, tempMaxC: 8 },
            'fair',
            60,
            '一般',
          ),
        ]}
      />,
    );
    expect(screen.getAllByText('星期未知')).toHaveLength(2);
    expect(screen.getByText('not-a-date')).toBeInTheDocument();
    expect(screen.getByText('2026-02-31')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: '温度数据暂缺' })).toHaveLength(2);
    expect(screen.getAllByText('温度暂缺')).toHaveLength(2);
  });

  it('renders the daily max UV value with its level text and the sunrise–sunset range', () => {
    render(
      <DailyForecast
        days={[
          makeDailyAssessment({
            date: '2026-12-18',
            uvIndexMax: 9,
            sunrise: '2026-12-18T07:32',
            sunset: '2026-12-18T16:52',
          }),
        ]}
      />,
    );

    const row = within(screen.getByRole('list')).getByRole('listitem');
    const daylight = within(row).getByText('07:32–16:52');
    expect(daylight).toBeInTheDocument();
    // The separator is the en dash U+2013 with no surrounding spaces.
    expect(daylight.textContent).toBe('07:32\u201316:52');
    expect(within(row).getByText('9')).toBeInTheDocument();
    expect(within(row).getByText('极高')).toBeInTheDocument();
    expect(row).toHaveTextContent('UV 9 · 极高');

    // The new facts are tabular and not gated behind a desktop-only (hidden) breakpoint.
    const uvGroup = within(row).getByText('UV').parentElement;
    expect(uvGroup).toHaveClass('tabular-nums');
    expect(uvGroup).not.toHaveClass('hidden');
    expect(daylight.parentElement).toHaveClass('tabular-nums');
    expect(daylight.parentElement).not.toHaveClass('hidden');
  });

  it('keeps the aria-hidden desktop header in sync with the UV / daylight column', () => {
    render(<DailyForecast days={[makeDailyAssessment()]} />);

    const header = screen.getByText('紫外线 / 日照').closest('[aria-hidden="true"]');
    expect(header).not.toBeNull();
    const labels = Array.from(header?.querySelectorAll('span') ?? []).map((span) => span.textContent);
    expect(labels).toEqual(['日期', '天气', '跑况', '降水', '风速', '紫外线 / 日照', '温度范围']);
  });

  it('falls back to UV -- for non-finite UV and --:-- for missing or invalid sun times', () => {
    render(
      <DailyForecast
        days={[
          makeDailyAssessment({ date: '2026-12-18', uvIndexMax: 0, sunrise: '', sunset: '' }),
          makeDailyAssessment({
            date: '2026-12-19',
            uvIndexMax: Number.NaN,
            sunrise: 'not-a-time',
            sunset: '2026-12-19T25:99',
          }),
          makeDailyAssessment({
            date: '2026-12-20',
            uvIndexMax: 2.5,
            sunrise: '2026-12-20T06:05',
            sunset: '',
          }),
        ]}
      />,
    );

    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(rows).toHaveLength(3);

    // uvIndexMax=0 is a valid reading: value 0 and level 低 (not treated as missing).
    expect(within(rows[0]).getByText('0')).toBeInTheDocument();
    expect(within(rows[0]).getByText('低')).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent('UV 0 · 低');
    expect(within(rows[0]).getByText('--:--–--:--')).toBeInTheDocument();

    // Non-finite UV shows -- without inventing a level; invalid sun times fall back per field.
    expect(rows[1]).toHaveTextContent('UV --');
    for (const level of ['低', '中等', '高', '极高']) {
      expect(within(rows[1]).queryByText(level)).not.toBeInTheDocument();
    }
    expect(within(rows[1]).getByText('--:--–--:--')).toBeInTheDocument();

    // Only the missing endpoint is replaced; the other endpoint keeps its HH:mm.
    expect(within(rows[2]).getByText('2.5')).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent('UV 2.5 · 低');
    expect(within(rows[2]).getByText('06:05–--:--')).toBeInTheDocument();
  });

  const uvCases: Array<[number, string, string]> = [
    [0, '0', '低'],
    [2.9, '2.9', '低'],
    [3, '3', '中等'],
    [5.9, '5.9', '中等'],
    [6, '6', '高'],
    [7.9, '7.9', '高'],
    [8, '8', '极高'],
    [9.46, '9.5', '极高'],
  ];

  it.each(uvCases)('shows daily max UV %s as %s / %s (at most one decimal, SPEC §5.5 thresholds)', (uvIndexMax, valueText, levelText) => {
    render(
      <DailyForecast
        days={[
          makeDailyAssessment({
            date: '2026-12-18',
            uvIndexMax,
            sunrise: '2026-12-18T07:32',
            sunset: '2026-12-18T16:52',
          }),
        ]}
      />,
    );

    const row = within(screen.getByRole('list')).getByRole('listitem');
    expect(within(row).getByText(valueText)).toBeInTheDocument();
    expect(within(row).getByText(levelText)).toBeInTheDocument();
  });
});
