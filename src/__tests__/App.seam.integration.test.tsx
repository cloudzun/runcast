import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';

/**
 * End-to-end seam test (T-007 P2-7 / ADR-014):
 * Uses the REAL src/services/openMeteo.ts + REAL src/engine/* + full <App />
 * with only `globalThis.fetch` mocked using raw Open-Meteo Forecast & Air Quality JSON,
 * including the real-world 13:15 vs 13:00 timestamp difference.
 */

function buildRawForecastPayload() {
  const hourlyTime: string[] = [];
  const temp: number[] = [];
  const apparent: number[] = [];
  const humidity: number[] = [];
  const dewPoint: number[] = [];
  const precipProb: number[] = [];
  const precip: number[] = [];
  const weatherCode: number[] = [];
  const windSpeed: number[] = [];
  const windDir: number[] = [];
  const windGusts: number[] = [];
  const uvIndex: number[] = [];
  const isDay: number[] = [];

  for (let i = 0; i < 48; i += 1) {
    const dayOffset = Math.floor(i / 24);
    const hour = i % 24;
    const dayNum = 18 + dayOffset;
    hourlyTime.push(`2026-12-${String(dayNum).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00`);
    temp.push(12);
    apparent.push(11);
    humidity.push(45);
    dewPoint.push(4);
    precipProb.push(10);
    precip.push(0);
    weatherCode.push(1);
    windSpeed.push(10);
    windDir.push(315);
    windGusts.push(15);
    uvIndex.push(hour >= 8 && hour <= 16 ? 3.5 : 0);
    isDay.push(hour >= 7 && hour <= 17 ? 1 : 0);
  }

  const dailyDates = Array.from({ length: 7 }, (_, d) => `2026-12-${String(18 + d).padStart(2, '0')}`);

  return {
    timezone: 'Asia/Shanghai',
    current: {
      time: '2026-12-18T13:15', // Real Open-Meteo 15-minute current timestamp
      temperature_2m: 13,
      apparent_temperature: 12,
      relative_humidity_2m: 44,
      precipitation: 0,
      weather_code: 1,
      wind_speed_10m: 11,
      wind_direction_10m: 315,
      wind_gusts_10m: 16,
      is_day: 1,
    },
    hourly: {
      time: hourlyTime,
      temperature_2m: temp,
      apparent_temperature: apparent,
      relative_humidity_2m: humidity,
      dew_point_2m: dewPoint,
      precipitation_probability: precipProb,
      precipitation: precip,
      weather_code: weatherCode,
      wind_speed_10m: windSpeed,
      wind_direction_10m: windDir,
      wind_gusts_10m: windGusts,
      uv_index: uvIndex,
      is_day: isDay,
    },
    daily: {
      time: dailyDates,
      weather_code: dailyDates.map(() => 1),
      temperature_2m_max: dailyDates.map(() => 15),
      temperature_2m_min: dailyDates.map(() => 4),
      apparent_temperature_max: dailyDates.map(() => 14),
      apparent_temperature_min: dailyDates.map(() => 2),
      sunrise: dailyDates.map((d) => `${d}T07:30`),
      sunset: dailyDates.map((d) => `${d}T16:51`),
      uv_index_max: dailyDates.map(() => 4.2),
      precipitation_sum: dailyDates.map(() => 0),
      precipitation_probability_max: dailyDates.map(() => 10),
      wind_speed_10m_max: dailyDates.map(() => 14),
    },
  };
}

function buildRawAirQualityPayload(hourlyTime: string[]) {
  return {
    current: {
      time: '2026-12-18T13:00', // Real Open-Meteo top-of-hour AQ timestamp (13:00 vs forecast 13:15)
      us_aqi: 120,
      european_aqi: 62,
      pm2_5: 42.5,
      pm10: 68.0,
      ozone: 72,
    },
    hourly: {
      time: hourlyTime,
      us_aqi: hourlyTime.map(() => 115),
      european_aqi: hourlyTime.map(() => 58),
      pm2_5: hourlyTime.map(() => 40),
      pm10: hourlyTime.map(() => 64),
      ozone: hourlyTime.map(() => 70),
    },
  };
}

describe('App end-to-end seam (real services + real engine + mocked fetch)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('fetches raw Open-Meteo Forecast (13:15) + Air Quality (13:00) JSON and renders aligned score, windows, AQI, wind degrees and 7-day UV/sunlight', async () => {
    const forecastPayload = buildRawForecastPayload();
    const aqPayload = buildRawAirQualityPayload(forecastPayload.hourly.time);

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const body = url.includes('air-quality-api.open-meteo.com') ? aqPayload : forecastPayload;
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(<App />);
    await screen.findByTestId('weather-dashboard');

    // Both Forecast and Air Quality endpoints were invoked by the real openMeteo service.
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const urls = fetchSpy.mock.calls.map(([arg]) => String(arg));
    expect(urls.some((u) => u.includes('api.open-meteo.com/v1/forecast'))).toBe(true);
    expect(urls.some((u) => u.includes('air-quality-api.open-meteo.com/v1/air-quality'))).toBe(true);

    // Hero aligns 13:15 -> 13:00, applies AQI 120 (-25 -> score 75, 适宜), and shows unified 轻度敏感 detail.
    const hero = screen.getByTestId('hero-score');
    expect(within(hero).getByText('13:00 实况')).toBeInTheDocument();
    expect(within(hero).getByText('75')).toBeInTheDocument();
    expect(within(hero).getByText('适宜')).toBeInTheDocument();
    expect(within(hero).getByTestId('factor-details')).toHaveTextContent('轻度敏感');

    // Best windows start from aligned 13:00.
    const best = screen.getByTestId('hero-best-window');
    expect(within(best).getByText('最推荐')).toBeInTheDocument();

    // Side panel displays real AQ current (120 轻度敏感) and wind direction + degrees (西北风 · 315°).
    const side = screen.getByTestId('decision-side');
    expect(within(side).getByText('120')).toBeInTheDocument();
    expect(within(side).getByText('轻度敏感')).toBeInTheDocument();
    expect(within(side).getByText('西北风')).toBeInTheDocument();
    expect(within(side).getByText(/315°/)).toBeInTheDocument();

    // Daily section displays all 7 rows with UV 4.2 · 中等 and 07:30–16:51.
    const daily = screen.getByTestId('daily-section');
    const rows = within(daily).getAllByRole('listitem');
    expect(rows).toHaveLength(7);
    expect(rows[0]).toHaveTextContent('4.2');
    expect(rows[0]).toHaveTextContent('中等');
    expect(rows[0]).toHaveTextContent('07:30–16:51');
  });
});
