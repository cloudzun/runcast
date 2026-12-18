import type {
  AirQualityPoint,
  City,
  CurrentWeather,
  DailyWeather,
  HourlyWeather,
  WeatherBundle,
} from '@/types';
import { DEFAULT_CITY, PRESET_CITIES } from '@/constants';

/** Deterministic fixture factories for T-005 hook tests (no network, no real clock). */

export const BEIJING_CITY: City = DEFAULT_CITY;
export const SHANGHAI_CITY: City = PRESET_CITIES[1];

export function makeAirQuality(overrides: Partial<AirQualityPoint> = {}): AirQualityPoint {
  return {
    usAqi: 35,
    europeanAqi: 20,
    pm25: 8,
    pm10: 12,
    ozone: 60,
    ...overrides,
  };
}

export function makeHourly(overrides: Partial<HourlyWeather> = {}): HourlyWeather {
  return {
    time: '2026-12-18T00:00',
    temperatureC: 14,
    apparentTemperatureC: 12,
    relativeHumidity: 55,
    dewPointC: 8,
    windSpeedKmh: 10,
    windGustsKmh: 12,
    windDirectionDeg: 90,
    precipitationMm: 0,
    precipitationProbability: 10,
    uvIndex: 3,
    weatherCode: 1,
    isDay: true,
    airQuality: makeAirQuality(),
    ...overrides,
  };
}

export function makeCurrent(overrides: Partial<CurrentWeather> = {}): CurrentWeather {
  return { ...makeHourly({ time: '2026-12-18T00:15' }), ...overrides };
}

export function makeDaily(overrides: Partial<DailyWeather> = {}): DailyWeather {
  return {
    date: '2026-12-18',
    weatherCode: 1,
    tempMaxC: 18,
    tempMinC: 8,
    apparentTempMaxC: 16,
    apparentTempMinC: 8,
    sunrise: '2026-12-18T07:20',
    sunset: '2026-12-18T17:00',
    uvIndexMax: 3,
    precipitationSumMm: 0,
    precipitationProbabilityMax: 10,
    windSpeedMaxKmh: 10,
    ...overrides,
  };
}

/** 24 hourly points starting at 00:00 so `current.time = 2026-12-18T00:15` aligns at index 0. */
export function makeHourlySeries(count = 24): HourlyWeather[] {
  return Array.from({ length: count }, (_, index) =>
    makeHourly({ time: `2026-12-18T${String(index).padStart(2, '0')}:00` }),
  );
}

export function makeBundle(overrides: Partial<WeatherBundle> = {}): WeatherBundle {
  return {
    city: BEIJING_CITY,
    timezone: 'Asia/Shanghai',
    fetchedAt: 1765000000000,
    fromStaleCache: false,
    airQualityAvailable: true,
    current: makeCurrent(),
    hourly: makeHourlySeries(24),
    daily: [
      makeDaily(),
      makeDaily({ date: '2026-12-19' }),
      makeDaily({ date: '2026-12-20' }),
    ],
    ...overrides,
  };
}
